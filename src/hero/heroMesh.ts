// Drawing the hero. His BODY depends on his level (see levels.ts):
//
//   level 1  tetrahedron  4 corners   a pyramid with FOUR triangular faces,
//                                     the simplest solid there is
//   level 2  cube         8 corners
//   level 3  tesseract    16 corners  a cube inside a cube, joined corner to
//                                     corner (how a 4D hypercube looks flattened)
//   level 4  sphere
//
// The corner counts are 2 to the power of the "bits" of direction he has
// earned: 4, 8, 16, then no limit at all.
//
// hero.ts decides WHERE he is and which way he faces; this file only turns
// that state into 3D objects, once per frame (`sync`). Changing level MORPHS:
// the old body shrinks away and the new one grows in with a little overshoot.

import {
  BufferGeometry,
  BoxGeometry,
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
import { Hero, JUMP_SPEED } from './hero.ts';
import { facingRotationY } from './direction.ts';

/** Length of every edge of the tetrahedron, in world units (a tile is 1). */
const EDGE = 0.8;

/** How high he hops (world units) at the top of each step while walking. */
const HOP_HEIGHT = 0.12;

/** Seconds a body change takes: shrink the old form, then grow the new one. */
const MORPH_SECONDS = 0.7;

/** "Ease out back": a growth that overshoots a little then settles, like a springy toy. */
function easeOutBack(t: number): number {
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
}

/** What `buildHeroMesh` gives back. */
export interface HeroView {
  /** Add this to the scene. */
  readonly root: Group;
  /** Move and turn everything to match the hero's state. Call once per frame. */
  sync(hero: Hero, cameraYawDegrees: number, dt?: number): void;
  /** Change body to match a level. With `animate` it morphs; without it, he simply is that shape. */
  setLevel(level: number, animate: boolean): void;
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

  // --- Materials shared by every form --------------------------------------
  const bodyMaterial = new MeshStandardMaterial({ color: theme.hero.body, roughness: 0.55, metalness: 0.05 });
  const edgeMaterial = new LineBasicMaterial({ color: theme.edge });
  const eyeMaterial = new MeshStandardMaterial({ color: theme.hero.eye, roughness: 0.3 });
  const pupilMaterial = new MeshStandardMaterial({ color: theme.hero.pupil, roughness: 0.3 });
  // The tesseract's outer cube is see-through, so the inner one shows.
  const shellMaterial = new MeshStandardMaterial({
    color: theme.hero.body,
    roughness: 0.4,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  });
  const eyeBall = new SphereGeometry(0.085, 16, 12);
  const pupil = new SphereGeometry(0.045, 12, 10);

  /** One eye: a white ball with a dark pupil in front, on a surface at `spot` facing `normal`. */
  const addEye = (form: Group, spot: Vector3, normal: Vector3, size = 1): void => {
    const white = new Mesh(eyeBall, eyeMaterial);
    white.position.copy(spot).addScaledVector(normal, 0.02 * size);
    white.scale.setScalar(size);
    form.add(white);
    // The pupil sits a little further out, so it shows on the front of the eye.
    const dark = new Mesh(pupil, pupilMaterial);
    dark.position.copy(spot).addScaledVector(normal, 0.078 * size);
    dark.scale.setScalar(size);
    form.add(dark);
  };

  // --- Level 1: the tetrahedron ----------------------------------------------
  const tetrahedron = new Group();
  tetrahedron.add(new Mesh(geometry, bodyMaterial));
  tetrahedron.add(new LineSegments(new EdgesGeometry(geometry), edgeMaterial));

  // Eyes on the front face. A point on a triangle can be described by
  // "barycentric coordinates": three weights that add up to 1, saying how much
  // each corner pulls. (1, 0, 0) is the first corner itself, (1/3, 1/3, 1/3) is
  // the middle. These give two spots on the front face, mirrored left and right
  // and nearer the tip.
  const normal = faceNormal(frontLeft, frontRight, tip);
  if (normal.dot(faceCentre(frontLeft, frontRight, tip).sub(centre)) < 0) normal.negate();
  normal.normalize();
  for (const [wLeft, wRight, wTip] of [
    [0.55, 0.17, 0.28],
    [0.17, 0.55, 0.28],
  ] as const) {
    const spot = new Vector3()
      .addScaledVector(frontLeft, wLeft)
      .addScaledVector(frontRight, wRight)
      .addScaledVector(tip, wTip);
    addEye(tetrahedron, spot, normal);
  }

  // --- Level 2: the cube ------------------------------------------------------
  const FRONT = new Vector3(0, 0, 1);
  const cube = new Group();
  const cubeGeometry = new BoxGeometry(0.6, 0.6, 0.6);
  const cubeMesh = new Mesh(cubeGeometry, bodyMaterial);
  cubeMesh.position.y = 0.3;
  const cubeEdges = new LineSegments(new EdgesGeometry(cubeGeometry), edgeMaterial);
  cubeEdges.position.y = 0.3;
  cube.add(cubeMesh, cubeEdges);
  for (const x of [-0.14, 0.14]) addEye(cube, new Vector3(x, 0.38, 0.3), FRONT);

  // --- Level 3: the tesseract (a cube inside a cube) --------------------------
  const tesseract = new Group();
  const OUTER = 0.82;
  const INNER = 0.42;
  const outerGeometry = new BoxGeometry(OUTER, OUTER, OUTER);
  const outerMesh = new Mesh(outerGeometry, shellMaterial);
  outerMesh.position.y = OUTER / 2;
  outerMesh.renderOrder = 1; // draw the see-through shell after the solid core
  const outerEdges = new LineSegments(new EdgesGeometry(outerGeometry), edgeMaterial);
  outerEdges.position.y = OUTER / 2;
  const innerGeometry = new BoxGeometry(INNER, INNER, INNER);
  const innerMesh = new Mesh(innerGeometry, bodyMaterial);
  innerMesh.position.y = OUTER / 2;
  const innerEdges = new LineSegments(new EdgesGeometry(innerGeometry), edgeMaterial);
  innerEdges.position.y = OUTER / 2;
  // Eight struts join each corner of the inner cube to the matching corner of
  // the outer one: this is what a hypercube looks like drawn on paper.
  const struts: number[] = [];
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        struts.push(sx * INNER / 2, OUTER / 2 + sy * INNER / 2, sz * INNER / 2, sx * OUTER / 2, OUTER / 2 + sy * OUTER / 2, sz * OUTER / 2);
      }
    }
  }
  const strutGeometry = new BufferGeometry();
  strutGeometry.setAttribute('position', new Float32BufferAttribute(struts, 3));
  tesseract.add(innerMesh, innerEdges, new LineSegments(strutGeometry, edgeMaterial), outerMesh, outerEdges);
  for (const x of [-0.09, 0.09]) addEye(tesseract, new Vector3(x, OUTER / 2 + 0.05, INNER / 2), FRONT, 0.75);

  // --- Level 4: the sphere ----------------------------------------------------
  const sphere = new Group();
  const RADIUS = 0.42;
  const sphereMesh = new Mesh(new SphereGeometry(RADIUS, 28, 20), bodyMaterial);
  sphereMesh.position.y = RADIUS;
  sphere.add(sphereMesh);
  for (const turn of [-0.42, 0.42]) {
    // A point on the sphere's front, turned sideways by `turn` radians and a little upward.
    const direction = new Vector3(Math.sin(turn), 0.18, Math.cos(turn)).normalize();
    addEye(sphere, direction.clone().multiplyScalar(RADIUS).setY(RADIUS + direction.y * RADIUS), direction);
  }

  // The forms by level (index = level). Only the current one is visible.
  const forms: Array<Group | undefined> = [undefined, tetrahedron, cube, tesseract, sphere];
  const body = new Group();
  for (const form of forms) if (form) body.add(form);

  let current = 1;
  let leaving: Group | null = null;
  let morphTime = MORPH_SECONDS; // MORPH_SECONDS means "not morphing"
  const show = (level: number): void => {
    forms.forEach((form, i) => {
      if (form) {
        form.visible = i === level;
        form.scale.setScalar(1);
      }
    });
  };
  show(1);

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

    setLevel(level, animate) {
      const next = Math.min(4, Math.max(1, Math.round(level)));
      if (next === current) return;
      if (!animate) {
        current = next;
        leaving = null;
        morphTime = MORPH_SECONDS;
        show(next);
        return;
      }
      leaving = forms[current] ?? null;
      current = next;
      const arriving = forms[next] as Group;
      arriving.visible = true;
      arriving.scale.setScalar(0.0001);
      morphTime = 0;
    },

    sync(hero, cameraYawDegrees, dt = 0) {
      // Where he is.
      root.position.set(hero.x, hero.y, hero.z);

      // The morph. First half: the old body shrinks to nothing. Second half:
      // the new one springs up (easeOutBack overshoots, then settles at 1).
      if (morphTime < MORPH_SECONDS) {
        morphTime = Math.min(MORPH_SECONDS, morphTime + dt);
        const half = MORPH_SECONDS * 0.4;
        const arriving = forms[current] as Group;
        if (morphTime < half) {
          leaving?.scale.setScalar(Math.max(0.0001, 1 - morphTime / half));
          arriving.scale.setScalar(0.0001);
        } else {
          if (leaving) leaving.visible = false;
          arriving.scale.setScalar(Math.max(0.0001, easeOutBack((morphTime - half) / (MORPH_SECONDS - half))));
        }
        if (morphTime >= MORPH_SECONDS) show(current);
      }

      // Walking hop: |sin| gives a bounce that touches zero at each footfall,
      // and the blend fades the hop in and out as he starts and stops.
      const hop = Math.abs(Math.sin(hero.walkPhase)) * HOP_HEIGHT * hero.walkBlend;
      body.position.y = hop;

      // Stretch a little going up and squash a little coming down, like a
      // cartoon jump. (Volume stays about the same: wider when shorter.)
      const stretch = 1 + 0.12 * Math.max(-1, Math.min(1, hero.vy / JUMP_SPEED));
      body.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));

      // Which way he faces. Only the BODY turns; the shadow is a plain circle.
      body.rotation.y = MathUtils.degToRad(facingRotationY(hero.facing, cameraYawDegrees));

      // Keep the shadow on the ground (not hopping or easing up a step with
      // him), a sliver above it so it does not flicker against the block top.
      // It shrinks as he hops or jumps, as a real shadow would.
      const height = hero.y - hero.ground;
      shadow.position.y = -height + 0.03;
      shadow.scale.setScalar((1 - (hop / HOP_HEIGHT) * 0.2) / (1 + Math.max(0, height) * 0.8));
    },

    setTheme(next) {
      bodyMaterial.color.set(next.hero.body);
      shellMaterial.color.set(next.hero.body);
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
