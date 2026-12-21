// Celebration: little bursts of dots for happy moments (and gentle ones).
//
//   'up'    he reached a new level: a fountain of coloured confetti
//   'down'  a setback took him down a level: a few soft blue dots that drift
//           down and inward, like a sigh. Never red, never sharp.
//
// A PARTICLE SYSTEM is just many tiny things, each with a position, a
// velocity and a remaining life, all moved a little every frame by plain
// physics. They are drawn with `Points` (one dot each) using a small custom
// shader so each dot can be round and fade out on its own. All dots live in
// one fixed pool, reused round and round, so nothing is created or thrown
// away while playing.

import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Points,
  ShaderMaterial,
} from 'three';

import type { Theme } from '../theme.ts';

export type BurstStyle = 'up' | 'down';

/** How many dots can be alive at once. */
const POOL = 96;

/** Dots a burst makes. */
const UP_COUNT = 40;
const DOWN_COUNT = 16;

/** Pull on the confetti (units a second, every second). */
const GRAVITY = 6;

const VERTEX = /* glsl */ `
  attribute float aLife;
  attribute vec3 aColour;
  uniform float uSize;
  varying vec3 vColour;
  varying float vLife;
  void main() {
    vColour = aColour;
    vLife = aLife;
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * view;
    // A dot shrinks a little as it fades; a dead dot (life 0) has no size.
    gl_PointSize = aLife > 0.0 ? uSize * (0.45 + 0.55 * aLife) : 0.0;
  }
`;

const FRAGMENT = /* glsl */ `
  varying vec3 vColour;
  varying float vLife;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float edge = smoothstep(0.5, 0.35, d);
    gl_FragColor = vec4(vColour, edge * min(1.0, vLife * 2.5));
    #include <colorspace_fragment>
  }
`;

export interface Celebration {
  readonly root: Points;
  /** Start a burst at a world position. */
  burst(x: number, y: number, z: number, style: BurstStyle): void;
  /** Move everything on by `dt` seconds. */
  update(dt: number): void;
  setTheme(theme: Theme): void;
}

export function buildCelebration(theme: Theme, pixelRatio: number): Celebration {
  const position = new Float32Array(POOL * 3);
  const colour = new Float32Array(POOL * 3);
  const life01 = new Float32Array(POOL); // 0 (gone) to 1 (new): what the shader reads
  const velocity = new Float32Array(POOL * 3);
  const remaining = new Float32Array(POOL); // seconds left
  const total = new Float32Array(POOL); // seconds it started with
  const pull = new Float32Array(POOL); // gravity for this dot (the sigh falls slowly)
  let next = 0; // which pool slot the next dot takes

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('aColour', new BufferAttribute(colour, 3));
  geometry.setAttribute('aLife', new BufferAttribute(life01, 1));

  const material = new ShaderMaterial({
    uniforms: { uSize: { value: 9 * pixelRatio } },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    depthTest: false, // always visible, even if a hill is in front
  });

  const points = new Points(geometry, material);
  points.frustumCulled = false; // the bounding sphere would be stale
  points.renderOrder = 10;

  let palette = confettiColours(theme);
  let soft = new Color(theme.collectible.octahedron);

  function confettiColours(t: Theme): Color[] {
    return [t.collectible.tetrahedron, t.collectible.cube, t.collectible.octahedron, t.collectible.dodecahedron, t.collectible.icosahedron].map(
      (hex) => new Color(hex),
    );
  }

  /** Take the next free-ish slot in the pool (oldest dots get reused). */
  function spawn(): number {
    const i = next;
    next = (next + 1) % POOL;
    return i;
  }

  return {
    root: points,

    burst(x, y, z, style) {
      const count = style === 'up' ? UP_COUNT : DOWN_COUNT;
      for (let n = 0; n < count; n++) {
        const i = spawn();
        const angle = Math.random() * Math.PI * 2;
        if (style === 'up') {
          const speed = 1.2 + Math.random() * 2.4;
          position.set([x, y + 0.4, z], i * 3);
          velocity.set([Math.cos(angle) * speed, 2.5 + Math.random() * 2.5, Math.sin(angle) * speed], i * 3);
          const c = palette[n % palette.length] as Color;
          colour.set([c.r, c.g, c.b], i * 3);
          total[i] = remaining[i] = 0.9 + Math.random() * 0.6;
          pull[i] = GRAVITY;
        } else {
          // A ring round him that drifts inward and down.
          const radius = 0.7;
          position.set([x + Math.cos(angle) * radius, y + 0.5 + Math.random() * 0.4, z + Math.sin(angle) * radius], i * 3);
          velocity.set([-Math.cos(angle) * 0.7, -0.3, -Math.sin(angle) * 0.7], i * 3);
          colour.set([soft.r, soft.g, soft.b], i * 3);
          total[i] = remaining[i] = 1.1 + Math.random() * 0.4;
          pull[i] = 0.4;
        }
        life01[i] = 1;
      }
    },

    update(dt) {
      for (let i = 0; i < POOL; i++) {
        if ((remaining[i] as number) <= 0) {
          life01[i] = 0;
          continue;
        }
        remaining[i] = (remaining[i] as number) - dt;
        const k = i * 3;
        velocity[k + 1] = (velocity[k + 1] as number) - (pull[i] as number) * dt;
        position[k] = (position[k] as number) + (velocity[k] as number) * dt;
        position[k + 1] = (position[k + 1] as number) + (velocity[k + 1] as number) * dt;
        position[k + 2] = (position[k + 2] as number) + (velocity[k + 2] as number) * dt;
        life01[i] = Math.max(0, (remaining[i] as number) / (total[i] as number));
      }
      geometry.attributes.position!.needsUpdate = true;
      geometry.attributes.aLife!.needsUpdate = true;
      geometry.attributes.aColour!.needsUpdate = true;
    },

    setTheme(next) {
      palette = confettiColours(next);
      soft = new Color(next.collectible.octahedron);
    },
  };
}
