// The M1 "stage": a small, fixed set of objects whose only job is to make
// camera turning easy to SEE. There is no terrain yet (that is M2).
//
// What is on it, and why:
//   - a grid floor              : shows the ground plane and its tilt
//   - a cube in the centre      : the focus; it should stay put while the
//                                 world appears to turn round it
//   - four coloured pillars     : different colours AND heights at the four
//                                 corners, so you can always tell which way
//                                 round you are looking, even after 90 degrees
//   - two lights                : fixed in the WORLD, not the camera, so faces
//                                 stay the same brightness as the camera moves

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
import { makeEdgedBox } from './blocks.ts';

/** The floor is a square this many world units wide (one unit per grid cell). */
export const STAGE_SIZE = 12;

/** Pillar heights, in the same order as the theme's pillar colours. */
const PILLAR_HEIGHTS = [4, 2.5, 1.5, 3.5];

export function buildStage(theme: Theme): Scene {
  const scene = new Scene();
  scene.background = new Color(theme.background);

  // --- Floor --------------------------------------------------------------
  // A PlaneGeometry is a flat sheet standing upright by default, so we turn it
  // a quarter turn (-90 degrees, in radians) about x to lie flat on the ground.
  const floor = new Mesh(
    new PlaneGeometry(STAGE_SIZE, STAGE_SIZE),
    new MeshStandardMaterial({ color: theme.floor, roughness: 1 }),
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // GridHelper draws line squares. Arguments: total size, number of cells,
  // colour of the centre lines, colour of the other lines. It is raised a
  // sliver so the lines do not z-fight with the floor.
  const grid = new GridHelper(STAGE_SIZE, STAGE_SIZE, theme.gridLine, theme.gridLine);
  grid.position.y = 0.01;
  scene.add(grid);

  // --- Centre cube --------------------------------------------------------
  const centre = makeEdgedBox(2, 2, 2, theme.blocks.centre, theme.edge);
  scene.add(centre);

  // --- Corner pillars -----------------------------------------------------
  // Placed half a unit in from each corner so they sit inside the grid.
  const offset = STAGE_SIZE / 2 - 0.5;
  const corners: ReadonlyArray<readonly [number, number]> = [
    [offset, offset],
    [-offset, offset],
    [-offset, -offset],
    [offset, -offset],
  ];
  corners.forEach(([x, z], i) => {
    const colour = theme.blocks.pillars[i % theme.blocks.pillars.length] ?? theme.blocks.centre;
    const pillar = makeEdgedBox(1, PILLAR_HEIGHTS[i] ?? 2, 1, colour, theme.edge);
    pillar.position.set(x, 0, z);
    scene.add(pillar);
  });

  // --- Lights -------------------------------------------------------------
  scene.add(new AmbientLight(theme.ambient.colour, theme.ambient.intensity));

  const sun = new DirectionalLight(theme.sun.colour, theme.sun.intensity);
  sun.position.set(3, 8, 5); // rays travel from here towards the origin
  scene.add(sun);

  return scene;
}
