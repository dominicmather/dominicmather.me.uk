// A small helper for building the game's basic solid shape: a box with a
// glowing outline. Props and (later) the hero are built from pieces like
// this, which gives the LEGO-brick look.
//
// (The terrain does not use this helper: it draws 256 tiles at once with
// instancing, see terrainMesh.ts. This is for single objects, such as the hero
// arriving in M3.)

import {
  BoxGeometry,
  EdgesGeometry,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
} from 'three';

/**
 * Make a box whose BOTTOM face sits at y = 0 and which is centred on x and z.
 * Standing on the floor is the natural way to think about a block, so we
 * build it that way: place it at (x, floorHeight, z) and it sits on the floor.
 *
 * @param width   size along x
 * @param height  size along y (up)
 * @param depth   size along z
 */
export function makeEdgedBox(
  width: number,
  height: number,
  depth: number,
  faceColour: number,
  edgeColour: number,
): Mesh {
  const geometry = new BoxGeometry(width, height, depth);

  // BoxGeometry is centred on its own origin. Shift it up by half its height
  // so the origin is at the bottom instead.
  geometry.translate(0, height / 2, 0);

  const mesh = new Mesh(
    geometry,
    new MeshStandardMaterial({ color: faceColour, roughness: 0.6, metalness: 0.1 }),
  );

  // Outline, as a child so it moves with the box. Slightly larger than the box
  // to avoid z-fighting (see the note in M0's docs).
  const edges = new LineSegments(
    new EdgesGeometry(geometry),
    new LineBasicMaterial({ color: edgeColour }),
  );
  edges.scale.setScalar(1.002);
  mesh.add(edges);

  return mesh;
}
