// Sparkles: little twinkling glints on the lowest level (water) and the
// highest level (snow).
//
// HOW IT WORKS
// ------------
// Each sparkle is one POINT: a single position that the graphics card draws
// as a small square facing the screen. Thousands of points cost almost
// nothing, and we draw ALL the water glints in one draw call and ALL the snow
// glints in another.
//
// A point on its own is a flat square, so we also write a tiny GPU program (a
// "shader") that:
//   - paints a soft four-pointed star inside the square,
//   - makes each glint flash on and off on its own rhythm (every point has a
//     random "phase", so they do not all flash together),
//   - for snow, drifts the flake slowly down and wraps it back to the top.
// The shader runs on the GPU, so the CPU only has to say what time it is.
//
// The random positions come from the hash function in noise.ts, not from
// Math.random, so the same world always has its sparkles in the same places.

import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Points,
  ShaderMaterial,
} from 'three';

import { hashToUnit } from '../math/noise.ts';
import type { Theme } from '../theme.ts';
import { type HeightMap, levelAt, PEAK_LEVEL, tileHeight, WATER_LEVEL } from './terrain.ts';

/** Glints per tile. */
const WATER_PER_TILE = 3;
const SNOW_PER_TILE = 4;

/** How high above the top of the tile glints hover, at most (world units). */
const WATER_HOVER = 0.12;
const SNOW_HOVER = 0.35;

/** Size of a glint in CSS pixels at full flash. */
const GLINT_SIZE = 9;

export interface Sparkles {
  /** Add this to the scene. */
  readonly root: Group;
  /** Call every frame with the total seconds since the game began. */
  update(seconds: number): void;
}

// The shader's two halves. GLSL is a small C-like language that runs on the GPU.
const VERTEX_SHADER = /* glsl */ `
  attribute float phase;     // random 0..1, one per glint
  uniform float uTime;       // seconds
  uniform float uSize;       // pixel size at full flash
  uniform float uHover;      // how far glints range above the tile
  uniform float uDrift;      // 1 for snow (falls), 0 for water (stays put)
  varying float vFlash;

  void main() {
    // A sharp, rare flash: sin goes -1..1; keeping only the top of each wave
    // and raising it to a power gives a brief bright peak with long darkness.
    float wave = sin(uTime * (1.2 + phase * 1.6) + phase * 40.0);
    vFlash = pow(max(wave, 0.0), 6.0);

    vec3 p = position;
    // Snow drifts down through its hover band, then reappears at the top.
    p.y += uDrift * (uHover - mod(uTime * 0.05 + phase, 1.0) * uHover);

    vec4 view = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = uSize * (0.35 + 0.65 * vFlash);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColour;
  varying float vFlash;

  void main() {
    // gl_PointCoord runs 0..1 across the square; recentre to -1..1.
    vec2 uv = gl_PointCoord * 2.0 - 1.0;
    float d = length(uv);
    // A soft round core plus four thin rays (along x and y): a star.
    float core = exp(-d * 5.0);
    float rays = exp(-abs(uv.x) * 14.0) * exp(-abs(uv.y) * 2.5)
               + exp(-abs(uv.y) * 14.0) * exp(-abs(uv.x) * 2.5);
    float brightness = (core + 0.8 * rays) * vFlash;
    if (brightness < 0.01) discard;
    // Additive blending adds this to what is behind, so it glows.
    gl_FragColor = vec4(uColour * brightness, 1.0);
  }
`;

/** Build one layer of glints over every tile at `level`. */
function buildLayer(
  map: HeightMap,
  level: number,
  perTile: number,
  hover: number,
  drift: number,
  colour: number,
  pixelRatio: number,
  seedOffset: number,
): { points: Points; material: ShaderMaterial } | null {
  const positions: number[] = [];
  const phases: number[] = [];

  for (let row = 0; row < map.size; row++) {
    for (let column = 0; column < map.size; column++) {
      if (levelAt(map, column, row) !== level) continue;
      const top = tileHeight(level);
      for (let i = 0; i < perTile; i++) {
        const key = (row * map.size + column) * perTile + i;
        // hashToUnit(seed, x, y) gives a repeatable number from 0 to 1.
        positions.push(
          column + 0.1 + 0.8 * hashToUnit(seedOffset + 1, key, 0) - map.size / 2,
          // Water glints hover at a random height; snow starts at the bottom of
          // its band and the shader drifts it down (see VERTEX_SHADER).
          top + 0.03 + (drift > 0 ? 0 : hover * hashToUnit(seedOffset + 2, key, 0)),
          row + 0.1 + 0.8 * hashToUnit(seedOffset + 3, key, 0) - map.size / 2,
        );
        phases.push(hashToUnit(seedOffset + 4, key, 0));
      }
    }
  }
  if (positions.length === 0) return null;

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('phase', new Float32BufferAttribute(phases, 1));

  const material = new ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uSize: { value: GLINT_SIZE * pixelRatio },
      uHover: { value: hover },
      uDrift: { value: drift },
      uColour: { value: new Color(colour) },
    },
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false, // glints never hide anything...
    depthTest: true, // ...but blocks in front of them still hide the glints
  });

  const points = new Points(geometry, material);
  // The points sit inside the terrain's bounds, so culling would only risk
  // them vanishing at the edge of the screen for no gain.
  points.frustumCulled = false;
  return { points, material };
}

/**
 * Build the sparkles for a map.
 *
 * @param pixelRatio  the renderer's pixel ratio, so glints look the same size
 *                    on a sharp phone screen as on an ordinary one
 */
export function buildSparkles(map: HeightMap, theme: Theme, pixelRatio = 1): Sparkles {
  const root = new Group();
  const materials: ShaderMaterial[] = [];

  const water = buildLayer(map, WATER_LEVEL, WATER_PER_TILE, WATER_HOVER, 0, theme.sparkle.water, pixelRatio, 100);
  const snow = buildLayer(map, PEAK_LEVEL, SNOW_PER_TILE, SNOW_HOVER, 1, theme.sparkle.snow, pixelRatio, 200);
  for (const layer of [water, snow]) {
    if (!layer) continue;
    root.add(layer.points);
    materials.push(layer.material);
  }

  return {
    root,
    update(seconds: number): void {
      for (const material of materials) material.uniforms.uTime!.value = seconds;
    },
  };
}
