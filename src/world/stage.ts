// The stage: everything in the 3D scene.
//
// M1 had a handful of test blocks. M2 replaces them with real terrain built
// from a seed. What is in the scene now:
//   - the terrain      : one chunk of blocks (see terrain.ts / terrainMesh.ts)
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
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Scene,
} from 'three';

import type { Theme } from '../theme.ts';
import type { HeightMap } from './terrain.ts';
import { buildTerrainMesh } from './terrainMesh.ts';

/** The ground sheet and grid are a square this many world units wide. */
export const GROUND_SIZE = 32;

export function buildStage(theme: Theme, terrain: HeightMap): Scene {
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
  scene.add(ground);

  // GridHelper draws line squares: total size, number of cells, colour of the
  // centre lines, colour of the other lines. It is raised a sliver so the
  // lines do not z-fight with the ground sheet.
  const grid = new GridHelper(GROUND_SIZE, GROUND_SIZE, theme.gridLine, theme.gridLine);
  grid.position.y = 0.01;
  scene.add(grid);

  // --- Terrain ------------------------------------------------------------
  scene.add(buildTerrainMesh(terrain, theme));

  // --- Lights -------------------------------------------------------------
  scene.add(new AmbientLight(theme.ambient.colour, theme.ambient.intensity));

  const sun = new DirectionalLight(theme.sun.colour, theme.sun.intensity);
  sun.position.set(3, 8, 5); // rays travel from here towards the origin
  scene.add(sun);

  return scene;
}
