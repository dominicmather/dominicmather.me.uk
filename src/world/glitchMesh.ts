// Drawing the glitches of one chunk: each is four small blocks that jitter and
// flicker a few times a second, like a picture breaking up. One InstancedMesh
// per chunk, matrices rewritten every frame (as in collectibleMesh.ts).

import { BoxGeometry, Group, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';

import type { Progress } from '../progress.ts';
import type { Theme } from '../theme.ts';
import type { CollectibleLayer } from './collectibleMesh.ts';
import { type Glitch, GLITCH_HOVER } from './glitches.ts';

/** Blocks per glitch. */
const BLOCKS = 4;

/** How many times a second the pattern jumps to a new arrangement. */
const FLICKER_RATE = 7;

/** A small repeatable pseudo-random number (0..1) from two whole numbers. */
function scramble(a: number, b: number): number {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function buildGlitchLayer(
  glitches: readonly Glitch[],
  localOf: (glitch: Glitch) => { column: number; row: number },
  topOf: (column: number, row: number) => number,
  size: number,
  theme: Theme,
  progress: Progress,
): CollectibleLayer {
  const root = new Group();
  const mesh = new InstancedMesh(
    new BoxGeometry(0.22, 0.22, 0.22),
    new MeshBasicMaterial({ color: theme.glitch }),
    glitches.length * BLOCKS,
  );
  mesh.frustumCulled = false;
  root.add(mesh);

  const matrix = new Matrix4();
  const rotation = new Quaternion();
  const position = new Vector3();
  const scale = new Vector3();

  return {
    root,
    update(seconds: number): void {
      const step = Math.floor(seconds * FLICKER_RATE); // changes a few times a second
      glitches.forEach((glitch, g) => {
        const { column, row } = localOf(glitch);
        const baseY = topOf(column, row) + GLITCH_HOVER;
        // Used up: gone. Just used: shrink away over the pop time.
        let life = 1;
        if (progress.isGlitchHit(glitch.id)) {
          const age = progress.glitchAge(glitch.id, seconds);
          life = age === null ? 0 : 1 - age / 0.35;
        }
        for (let b = 0; b < BLOCKS; b++) {
          const seed = glitch.id * 7 + b;
          // Each block jumps about within a small cube, and sometimes blinks off.
          const jitter = (k: number): number => (scramble(seed + k, step) - 0.5) * 0.7;
          const blink = scramble(seed, step + 99) > 0.2 ? 1 : 0.0001;
          position.set(column - size / 2 + 0.5 + jitter(1), baseY + jitter(2) * 0.8, row - size / 2 + 0.5 + jitter(3));
          rotation.set(0, 0, 0, 1);
          scale.setScalar(Math.max(0.0001, life * blink * (0.7 + scramble(seed + 5, step) * 0.8)));
          matrix.compose(position, rotation, scale);
          mesh.setMatrixAt(g * BLOCKS + b, matrix);
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
