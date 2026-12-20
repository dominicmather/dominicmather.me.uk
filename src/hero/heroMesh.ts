// Drawing the hero: a tetrahedron (a pyramid with FOUR triangular faces, the
// simplest solid there is) with a pair of eyes, so you can always tell which
// way he is facing.
//
// Why a tetrahedron? The design brief ties the hero's shape to how many
// directions he can move in. A tetrahedron has 4 vertices (corners), which is
// 2 to the power of 2 "bits": the first level, with 4 directions.
//
// hero.ts decides WHERE he is and which way he faces; this file only turns
// that state into 3D objects, once per frame (`sync`).

import {
  BufferGeometry,
  CircleGeometry,
  EdgesGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  Vector3,
} from 'three';

import type { Theme } from '../theme.ts';
import { Hero } from './hero.ts';
import { facingRotationY } from './direction.ts';

/** Length of every edge of the tetrahedron, in world units (a tile is 1). */
const EDGE = 0.8;

/** How high he hops (world units) at the top of each step while walking. */
const HOP_HEIGHT = 0.12;

/** What `buildHeroMesh` gives back. */
export interface HeroView {
  /** Add this to the scene. */
  readonly root: Group;
  /** Move and turn everything to match the hero's state. Call once per frame. */
  sync(hero: Hero, cameraYawDegrees: number): void;
  /** Recolour him for another theme. */
  setTheme(theme: Theme): void;
  /** The horizontal direction his front faces, as a unit vector. */
  front(): { readonly x: number; readonly z: number };
}

/**
 * Build the hero. The tetrahedron rests flat on one face, with its tip up,
 * and is built with the FRONT towards local +z (see facingRotationY).
 *
 * The geometry of a regular tetrahedron with edge length `a`:
 *   - three base corners lie on a circle of radius a / sqrt(3), 120 degrees apart
 *   - the tip sits straight above the middle of the base, at height
 *     a * sqrt(2 / 3), which makes all six edges exactly `a` long
 * One base corner points backwards, so the FRONT is the sloping face between
 * the other two corners and the tip.
 */
export function buildHeroMesh(theme: Theme): HeroView {
  const radius = EDGE / Math.sqrt(3);
  const height = EDGE * Math.sqrt(2 / 3);

  const back = new Vector3(0, 0, -radius);
  const frontLeft = new Vector3(-EDGE / 2, 0, radius / 2);
  const frontRight = new Vector3(EDGE / 2, 0, radius / 2);
  const tip = new Vector3(0, height, 0);

  // The middle of the solid; used to check which way each face points.
  const centre = new Vector3(0, height / 4, 0);

  // --- Body: four flat triangles ------------------------------------------
  const positions: number[] = [];
  const addFace = (a: Vector3, b: Vector3, c: Vector3): void => {
    // A triangle is only drawn from the side where its corners go anticlockwise,
    // so check the winding points away from the middle of the solid, and swap
    // two corners if it does not.
    if (faceNormal(a, b, c).dot(faceCentre(a, b, c).sub(centre)) < 0) [b, c] = [c, b];
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };
  addFace(back, frontLeft, frontRight); // the base, resting on the floor
  addFace(frontLeft, frontRight, tip); // the front
  addFace(frontRight, back, tip); // the right-hand back face
  addFace(back, frontLeft, tip); // the left-hand back face

  // Because the 12 corners are listed separately (not shared between faces),
  // each face gets its own normal, which makes each one flat-shaded, with a
  // crisp, solid, toy-brick look.
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();

  const body = new Group();
  const bodyMaterial = new MeshStandardMaterial({ color: theme.hero.body, roughness: 0.55, metalness: 0.05 });
  const edgeMaterial = new LineBasicMaterial({ color: theme.edge });
  body.add(new Mesh(geometry, bodyMaterial));
  body.add(new LineSegments(new EdgesGeometry(geometry), edgeMaterial));

  // --- Eyes, on the front face --------------------------------------------
  // A point on a triangle can be described by "barycentric coordinates": three
  // weights that add up to 1, saying how much each corner pulls. (1, 0, 0) is
  // the first corner itself, (1/3, 1/3, 1/3) is the middle. These give two
  // spots on the front face, mirrored left and right and nearer the tip.
  const normal = faceNormal(frontLeft, frontRight, tip);
  if (normal.dot(faceCentre(frontLeft, frontRight, tip).sub(centre)) < 0) normal.negate();

  const eyeMaterial = new MeshStandardMaterial({ color: theme.hero.eye, roughness: 0.3 });
  const pupilMaterial = new MeshStandardMaterial({ color: theme.hero.pupil, roughness: 0.3 });
  const eyeBall = new SphereGeometry(0.085, 16, 12);
  const pupil = new SphereGeometry(0.045, 12, 10);

  for (const [wLeft, wRight, wTip] of [
    [0.55, 0.17, 0.28],
    [0.17, 0.55, 0.28],
  ] as const) {
    const spot = new Vector3()
      .addScaledVector(frontLeft, wLeft)
      .addScaledVector(frontRight, wRight)
      .addScaledVector(tip, wTip);

    const white = new Mesh(eyeBall, eyeMaterial);
    white.position.copy(spot).addScaledVector(normal, 0.02);
    body.add(white);

    // The pupil sits a little further out, so it shows on the front of the eye.
    const dark = new Mesh(pupil, pupilMaterial);
    dark.position.copy(spot).addScaledVector(normal, 0.078);
    body.add(dark);
  }

  // --- Shadow --------------------------------------------------------------
  // A soft dark disc on the ground. In an isometric view with no real
  // perspective, it is the best clue to how high above the ground he is.
  const shadow = new Mesh(
    new CircleGeometry(0.38, 24),
    new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2; // lie flat

  const root = new Group();
  root.add(shadow);
  root.add(body);

  return {
    root,

    sync(hero, cameraYawDegrees) {
      // Where he is.
      root.position.set(hero.x, hero.y, hero.z);

      // Walking hop: |sin| gives a bounce that touches zero at each footfall,
      // and the blend fades the hop in and out as he starts and stops.
      const hop = Math.abs(Math.sin(hero.walkPhase)) * HOP_HEIGHT * hero.walkBlend;
      body.position.y = hop;

      // Which way he faces. Only the BODY turns; the shadow is a plain circle.
      body.rotation.y = MathUtils.degToRad(facingRotationY(hero.facing, cameraYawDegrees));

      // Keep the shadow on the ground (not hopping or easing up a step with
      // him), a sliver above it so it does not flicker against the block top.
      // It shrinks a little as he hops, as a real shadow would.
      shadow.position.y = hero.ground - hero.y + 0.03;
      shadow.scale.setScalar(1 - (hop / HOP_HEIGHT) * 0.2);
    },

    setTheme(next) {
      bodyMaterial.color.set(next.hero.body);
      edgeMaterial.color.set(next.edge);
      eyeMaterial.color.set(next.hero.eye);
      pupilMaterial.color.set(next.hero.pupil);
    },

    front() {
      const r = body.rotation.y;
      return { x: Math.sin(r), z: Math.cos(r) };
    },
  };
}

/** The direction a triangle faces: the cross product of two of its edges. */
function faceNormal(a: Vector3, b: Vector3, c: Vector3): Vector3 {
  return new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a));
}

/** The middle of a triangle. */
function faceCentre(a: Vector3, b: Vector3, c: Vector3): Vector3 {
  return new Vector3().add(a).add(b).add(c).divideScalar(3);
}
