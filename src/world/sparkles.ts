// Effects on the two special levels: RIPPLES drifting across the lowest level
// (water) and twinkling GLINTS on the highest level (snow).
//
// SNOW GLINTS: HOW THEY WORK
// --------------------------
// Each glint is one POINT: a single position that the graphics card draws
// as a small square facing the screen. Thousands of points cost almost
// nothing, and we draw ALL the snow glints in one draw call.
//
// A point on its own is a flat square, so we also write a tiny GPU program (a
// "shader") that:
//   - paints a soft four-pointed star inside the square,
//   - makes each glint flash on and off on its own rhythm (every point has a
//     random "phase", so they do not all flash together),
//   - drifts the flake slowly down and wraps it back to the top.
// The shader runs on the GPU, so the CPU only has to say what time it is.
//
// WATER RIPPLES: HOW THEY WORK
// ----------------------------
// A glint is a screen-facing dot, but a ripple lies FLAT on the water, so each
// ripple is a small flat square (a "quad", two triangles) lying on the tile.
// The shader paints a thin pointed chevron (a "^" shape) in it, pointing the
// way the ripples travel, and every ripple:
//   - starts small and faint, drifts along the SAME direction as all the
//     others (one random direction for the whole world, chosen from the seed),
//     grows a little, and fades out, then starts again;
//   - has its own random timing so they are never all at the same stage.
// The quads are tilted away from the screen by the camera, so the chevrons look
// squashed and flat on the water, exactly as a ripple should.
//
// The random positions come from the hash function in noise.ts, not from
// Math.random, so the same world always has its sparkles in the same places.

import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  Points,
  ShaderMaterial,
  Vector2,
} from 'three';

import { hashToUnit } from '../math/noise.ts';
import type { Theme } from '../theme.ts';
import { type HeightMap, levelAt, PEAK_LEVEL, tileHeight, WATER_LEVEL } from './terrain.ts';

/** Snow glints per tile, and how high above the tile they range (world units). */
const SNOW_PER_TILE = 4;
const SNOW_HOVER = 0.35;

/** Ripples per water tile. */
const RIPPLES_PER_TILE = 2;

/** How long one ripple lives, in seconds, from appearing to fading away. */
const RIPPLE_SECONDS = 7;

/** How far a ripple drifts in its lifetime, in world units (about one tile). */
const RIPPLE_TRAVEL = 1.0;

/** Half the width of a ripple at birth, in world units; the size varies per ripple. */
const RIPPLE_SIZE = 0.26;

/** Where ripples travel when no direction is given: this many radians (0 = along +x). */
const DEFAULT_RIPPLE_DIRECTION = 0.6;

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

const RIPPLE_VERTEX_SHADER = /* glsl */ `
  attribute vec2 corner;   // which corner of the square this vertex is: each of x, y is -1 or +1
  attribute vec3 centre;   // where this ripple is born (on the water surface)
  attribute vec2 random;   // x: timing offset 0..1, y: size variation 0..1
  uniform float uTime;     // seconds
  uniform vec2 uDirection; // unit vector (x, z) all ripples travel along
  uniform float uSeconds;  // lifetime of a ripple
  uniform float uTravel;   // distance drifted in a lifetime
  uniform float uSize;     // half-width at birth
  varying vec2 vShape;     // position inside the ripple's square, -1..1
  varying float vLife;     // brightness over its life, 0..1

  void main() {
    // age: 0 when born, rising to 1, then starts again. fract() keeps just the
    // part after the decimal point, so it loops forever.
    float age = fract(uTime / uSeconds + random.x);

    // Fade in quickly and out slowly: sin gives a smooth hump over 0..1.
    vLife = sin(3.14159 * age);
    vLife *= vLife;

    // Grow a little as it spreads and drift along the shared direction.
    float radius = uSize * (0.75 + 0.5 * random.y) * (0.7 + 0.6 * age);
    vec2 sideways = vec2(-uDirection.y, uDirection.x);
    vec2 offset = uDirection * (corner.x * radius + age * uTravel) + sideways * (corner.y * radius);

    vShape = corner;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(centre + vec3(offset.x, 0.0, offset.y), 1.0);
  }
`;

const RIPPLE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColour;
  varying vec2 vShape;
  varying float vLife;

  void main() {
    // vShape.x runs along the direction of travel, vShape.y across it.
    // A chevron: the line x = 0.5 - 0.9 * |y|. It points forwards at y = 0
    // (the tip, at x = 0.5) and its arms sweep back and out to either side.
    float across = abs(vShape.y);
    float distanceToLine = abs(vShape.x - (0.5 - 0.9 * across));

    // Thin and crisp near the line, nothing beyond.
    float line = smoothstep(0.13, 0.03, distanceToLine);

    // The arms fade out towards their ends, which makes the tip look pointed.
    float arms = smoothstep(1.0, 0.45, across);

    float brightness = line * arms * vLife;
    if (brightness < 0.02) discard;
    gl_FragColor = vec4(uColour * brightness, 1.0);
  }
`;

/**
 * Build the water ripples: one mesh of flat squares over every tile at `level`.
 *
 * @param direction  the angle, in radians, all ripples travel in (0 is +x)
 */
function buildRippleLayer(
  map: HeightMap,
  level: number,
  direction: number,
  colour: number,
  seedOffset: number,
): { mesh: Mesh; material: ShaderMaterial } | null {
  const corners: number[] = [];
  const centres: number[] = [];
  const randoms: number[] = [];
  const indices: number[] = [];
  const quadCorners = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
  let count = 0;

  for (let row = 0; row < map.size; row++) {
    for (let column = 0; column < map.size; column++) {
      if (levelAt(map, column, row) !== level) continue;
      const top = tileHeight(level);
      for (let i = 0; i < RIPPLES_PER_TILE; i++) {
        const key = (row * map.size + column) * RIPPLES_PER_TILE + i;
        const x = column + 0.1 + 0.8 * hashToUnit(seedOffset + 1, key, 0) - map.size / 2;
        const z = row + 0.1 + 0.8 * hashToUnit(seedOffset + 2, key, 0) - map.size / 2;
        const timing = hashToUnit(seedOffset + 3, key, 0);
        const size = hashToUnit(seedOffset + 4, key, 0);
        // Four vertices per ripple, all sharing the same centre and randoms;
        // only `corner` differs. The shader spreads them into a square.
        for (const [cx, cy] of quadCorners) {
          corners.push(cx, cy);
          centres.push(x, top + 0.02, z); // just above the surface, so it never flickers against it
          randoms.push(timing, size);
        }
        const v = count * 4;
        indices.push(v, v + 1, v + 2, v, v + 2, v + 3); // two triangles make the square
        count++;
      }
    }
  }
  if (count === 0) return null;

  const geometry = new BufferGeometry();
  // three.js insists on an attribute called `position` to size the geometry,
  // even though our shader works from `centre` and `corner` instead.
  geometry.setAttribute('position', new Float32BufferAttribute(centres, 3));
  geometry.setAttribute('centre', new Float32BufferAttribute(centres, 3));
  geometry.setAttribute('corner', new Float32BufferAttribute(corners, 2));
  geometry.setAttribute('random', new Float32BufferAttribute(randoms, 2));
  geometry.setIndex(indices);

  const material = new ShaderMaterial({
    vertexShader: RIPPLE_VERTEX_SHADER,
    fragmentShader: RIPPLE_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uDirection: { value: new Vector2(Math.cos(direction), Math.sin(direction)) },
      uSeconds: { value: RIPPLE_SECONDS },
      uTravel: { value: RIPPLE_TRAVEL },
      uSize: { value: RIPPLE_SIZE },
      uColour: { value: new Color(colour) },
    },
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: DoubleSide, // visible whichever way round the corners wind
  });

  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false; // the shader moves the vertices, so the stored bounds would be wrong
  return { mesh, material };
}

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

/** Optional settings for buildSparkles. */
export interface SparkleOptions {
  /** The renderer's pixel ratio, so glints look the same size on a sharp phone screen as on an ordinary one. */
  readonly pixelRatio?: number;
  /** The angle, in radians, that every water ripple travels in. Same for the whole world. */
  readonly rippleDirection?: number;
}

/**
 * A repeatable "random" ripple direction for a world, from its seed: the same
 * seed always sends the ripples the same way, a different seed another way.
 */
export function rippleDirectionForSeed(seed: number): number {
  return hashToUnit(seed, 77, 99) * Math.PI * 2;
}

/** Build the water ripples and snow glints for a map. */
export function buildSparkles(map: HeightMap, theme: Theme, options: SparkleOptions = {}): Sparkles {
  const { pixelRatio = 1, rippleDirection = DEFAULT_RIPPLE_DIRECTION } = options;
  const root = new Group();
  const materials: ShaderMaterial[] = [];

  const water = buildRippleLayer(map, WATER_LEVEL, rippleDirection, theme.sparkle.water, 100);
  if (water) {
    root.add(water.mesh);
    materials.push(water.material);
  }
  const snow = buildLayer(map, PEAK_LEVEL, SNOW_PER_TILE, SNOW_HOVER, 1, theme.sparkle.snow, pixelRatio, 200);
  if (snow) {
    root.add(snow.points);
    materials.push(snow.material);
  }

  return {
    root,
    update(seconds: number): void {
      for (const material of materials) material.uniforms.uTime!.value = seconds;
    },
  };
}
