// The stage: the unchanging parts of the 3D scene.
//
// M1 had a handful of test blocks, M2 real terrain, and M4 builds the terrain
// chunk by chunk as the hero walks (chunkManager.ts). What is here now:
//   - a ground sheet and faint grid, bigger than the chunk. This is a preview
//                        of the "unexplored" look from the design brief: the
//                        world is a glowing grid, and terrain rises out of it.
//   - two lights       : fixed in the WORLD, not the camera, so faces stay the
//                        same brightness as the camera turns round them

import {
  AmbientLight,
  Color,
  DirectionalLight,
  GridHelper,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Scene,
} from 'three';

import type { Theme } from '../theme.ts';

/**
 * The ground sheet and grid are a square this many world units wide. It must
 * be a whole, even number so the grid lines fall on tile edges, and wider than
 * the loaded chunks (5 x 24 = 120 units, so at least 60 each way from him).
 */
export const GROUND_SIZE = 128;

/** The stage: the scene, and the floor group that main.ts slides along to follow the hero. */
export interface Stage {
  readonly scene: Scene;
  readonly floor: Group;
}

export function buildStage(theme: Theme): Stage {
  const scene = new Scene();
  scene.background = new Color(theme.background);

  // --- Ground -------------------------------------------------------------
  // A PlaneGeometry stands upright by default, so turn it a quarter turn
  // (-90 degrees, in radians) about x to lie flat.
  const ground = new Mesh(
    new PlaneGeometry(GROUND_SIZE, GROUND_SIZE),
    new MeshStandardMaterial({ color: theme.floor, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;

  // The floor follows the hero (moved in whole tiles, so the grid lines never
  // appear to slide), which makes it look endless.
  const floor = new Group();
  floor.add(ground);

  // GridHelper draws line squares: total size, number of cells, colour of the
  // centre lines, colour of the other lines. It is raised a sliver so the
  // lines do not z-fight with the ground sheet.
  const grid = new GridHelper(GROUND_SIZE, GROUND_SIZE, theme.gridLine, theme.gridLine);
  grid.position.y = 0.01;
  floor.add(grid);
  scene.add(floor);

  // The terrain is not built here any more: chunkManager.ts adds and removes
  // chunks as the hero walks.

  // --- Lights -------------------------------------------------------------
  scene.add(new AmbientLight(theme.ambient.colour, theme.ambient.intensity));

  const sun = new DirectionalLight(theme.sun.colour, theme.sun.intensity);
  sun.position.set(3, 8, 5); // rays travel from here towards the origin
  scene.add(sun);

  return { scene, floor };
}
