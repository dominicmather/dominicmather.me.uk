// Drawing the collectibles of one chunk.
//
// Like the terrain, each KIND of shape is one InstancedMesh: "draw this
// octahedron N times, here is where each one is". A chunk holds only a handful
// of collectibles, so the matrices are simply rewritten every frame; that is
// what lets them spin and bob without any extra machinery.

import {
  BoxGeometry,
  Color,
  DodecahedronGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  OctahedronGeometry,
  Quaternion,
  TetrahedronGeometry,
  Vector3,
  type BufferGeometry,
} from 'three';

import type { Progress } from '../progress.ts';
import type { Theme } from '../theme.ts';
import { type Collectible, type CollectibleKind, HOVER_HEIGHT, KINDS } from './collectibles.ts';

/** Radius of each shape (world units): the five are sized to look about equally big. */
const RADIUS = 0.4;

function geometryFor(kind: CollectibleKind): BufferGeometry {
  switch (kind) {
    case 'tetrahedron':
      return new TetrahedronGeometry(RADIUS * 1.15);
    case 'cube':
      return new BoxGeometry(RADIUS * 1.3, RADIUS * 1.3, RADIUS * 1.3);
    case 'octahedron':
      return new OctahedronGeometry(RADIUS * 1.1);
    case 'dodecahedron':
      return new DodecahedronGeometry(RADIUS);
    case 'icosahedron':
      return new IcosahedronGeometry(RADIUS * 1.05);
  }
}

/** Spin speed (radians per second) and bob size. */
const SPIN = 1.6;
const BOB = 0.07;

/** The drawn collectibles of one chunk. */
export interface CollectibleLayer {
  readonly root: Group;
  /**
   * Move everything to its place for game time `seconds`.
   * @param amount  how risen the chunk's terrain is (0..1): the shapes ride up with it and grow
   */
  update(seconds: number, amount: number): void;
}

/**
 * @param items     the chunk's collectibles
 * @param localOf   the item's tile within the chunk (0 .. size - 1)
 * @param topOf     height of the top of the tile (local column, row), in world units
 * @param size      tiles along a side of the chunk
 */
export function buildCollectibleLayer(
  items: readonly Collectible[],
  localOf: (item: Collectible) => { column: number; row: number },
  topOf: (column: number, row: number) => number,
  size: number,
  theme: Theme,
  progress: Progress,
): CollectibleLayer {
  const root = new Group();
  const meshes: Array<{ mesh: InstancedMesh; items: Collectible[] }> = [];

  for (const kind of KINDS) {
    const ofKind = items.filter((item) => item.kind === kind);
    if (ofKind.length === 0) continue;
    const colour = new Color(theme.collectible[kind]);
    const mesh = new InstancedMesh(
      geometryFor(kind),
      new MeshStandardMaterial({
        color: colour,
        emissive: colour,
        emissiveIntensity: theme.collectible.glow,
        roughness: 0.35,
        metalness: 0.1,
        flatShading: true, // flat faces, so you can count them
      }),
      ofKind.length,
    );
    mesh.frustumCulled = false; // matrices change every frame; skip the stale bounding sphere
    root.add(mesh);
    meshes.push({ mesh, items: ofKind });
  }

  const matrix = new Matrix4();
  const rotation = new Quaternion();
  const position = new Vector3();
  const scale = new Vector3();
  const up = new Vector3(0, 1, 0);

  return {
    root,
    update(seconds: number, amount: number): void {
      for (const { mesh, items: list } of meshes) {
        list.forEach((item, i) => {
          const { column, row } = localOf(item);
          // Spin about the vertical axis, each at its own phase (from its id).
          const phase = (item.id % 97) * 0.37;
          rotation.setFromAxisAngle(up, seconds * SPIN + phase);
          let size01 = amount; // grows with the terrain
          let lift = 0;
          const age = progress.popAge(item.id, seconds);
          if (progress.isCollected(item.id)) {
            if (age === null) {
              size01 = 0; // collected: gone
            } else {
              // A quick pop: swell, rise, and shrink away.
              const p = age / 0.35;
              size01 = (1 + 0.8 * p) * (1 - p * p) * amount;
              lift = p * 0.5;
            }
          }
          const y = (topOf(column, row) + HOVER_HEIGHT) * amount + Math.sin(seconds * 2.2 + phase) * BOB + lift;
          position.set(column - size / 2 + 0.5, y, row - size / 2 + 0.5);
          scale.setScalar(Math.max(size01, 0.0001));
          matrix.compose(position, rotation, scale);
          mesh.setMatrixAt(i, matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
