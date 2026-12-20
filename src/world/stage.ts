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
  /** Recolour the sky, floor, grid and lights for another theme. */
  setTheme(theme: Theme): void;
}

export function buildStage(theme: Theme): Stage {
  const scene = new Scene();
  scene.background = new Color(theme.background);

  // --- Ground -------------------------------------------------------------
  // A PlaneGeometry stands upright by default, so turn it a quarter turn
  // (-90 degrees, in radians) about x to lie flat.
  const groundMaterial = new MeshStandardMaterial({ color: theme.floor, roughness: 1 });
  const ground = new Mesh(new PlaneGeometry(GROUND_SIZE, GROUND_SIZE), groundMaterial);
  ground.rotation.x = -Math.PI / 2;

  // The floor follows the hero (moved in whole tiles, so the grid lines never
  // appear to slide), which makes it look endless.
  const floor = new Group();
  floor.add(ground);

  // GridHelper draws line squares: total size, number of cells, colour of the
  // centre lines, colour of the other lines. It is raised a sliver so the
  // lines do not z-fight with the ground sheet.
  const makeGrid = (colour: number): GridHelper => {
    const grid = new GridHelper(GROUND_SIZE, GROUND_SIZE, colour, colour);
    grid.position.y = 0.01;
    return grid;
  };
  let grid = makeGrid(theme.gridLine);
  floor.add(grid);
  scene.add(floor);

  // The terrain is not built here any more: chunkManager.ts adds and removes
  // chunks as the hero walks.

  // --- Lights -------------------------------------------------------------
  const ambient = new AmbientLight(theme.ambient.colour, theme.ambient.intensity);
  scene.add(ambient);

  const sun = new DirectionalLight(theme.sun.colour, theme.sun.intensity);
  sun.position.set(3, 8, 5); // rays travel from here towards the origin
  scene.add(sun);

  return {
    scene,
    floor,
    setTheme(next: Theme): void {
      (scene.background as Color).set(next.background);
      groundMaterial.color.set(next.floor);
      // A GridHelper's colours are baked into its vertices when it is made, so
      // the simplest recolour is to swap it for a new one (freeing the old).
      floor.remove(grid);
      grid.geometry.dispose();
      (grid.material as { dispose(): void }).dispose();
      grid = makeGrid(next.gridLine);
      floor.add(grid);
      ambient.color.set(next.ambient.colour);
      ambient.intensity = next.ambient.intensity;
      sun.color.set(next.sun.colour);
      sun.intensity = next.sun.intensity;
    },
  };
}
