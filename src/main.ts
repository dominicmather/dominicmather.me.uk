/**
 * M0: "Hello cube".
 *
 * The smallest complete Three.js program: a spinning cube. Everything a 3D
 * scene needs is here, in the order you would meet it:
 *
 *   1. Renderer : draws the picture onto a <canvas> using the GPU.
 *   2. Scene    : the "world" that holds everything we want to draw.
 *   3. Camera   : the eye that looks at the scene.
 *   4. Mesh     : a visible object (a shape plus a surface look).
 *   5. Lights   : without light, shaded surfaces render black.
 *   6. Resize   : keep the picture correct when the window changes.
 *   7. Loop     : redraw about 60 times a second, moving things a little.
 *
 * Later milestones replace the pieces one by one: M1 swaps this perspective
 * camera for the orthographic (isometric) one, and the cube becomes terrain.
 */

// Vite bundles this CSS file for us. The import has no name because we only
// want its side effect (the page styles being applied).
import './style.css';

// We import only the Three.js classes we use, rather than `import * as THREE`.
// It documents what the scene is made of, and lets the bundler leave out the
// parts of Three.js we never touch, which keeps the download smaller.
import {
  AmbientLight,
  BoxGeometry,
  Color,
  DirectionalLight,
  EdgesGeometry,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three';

// --- Palette ---------------------------------------------------------------
// Colours live in one place so the later light/dark themes (M5) only need to
// swap this object. Three.js takes colours as hexadecimal numbers: 0xRRGGBB.
const PALETTE = {
  background: 0x05070d, // near-black, like the page background in style.css
  cubeFace: 0x0b3b4a, // dark teal
  cubeEdge: 0x00e5ff, // glowing cyan: the "Tron" edge look
};

// --- 1. Renderer -----------------------------------------------------------
// The renderer owns the <canvas> and turns the scene into pixels using WebGL,
// the browser's built-in 3D graphics API, which runs on the GPU.
const container = document.getElementById('app');
if (!container) {
  // Fail loudly if index.html and this file ever disagree about the id.
  throw new Error('Could not find the #app element in index.html');
}

// antialias: smooth the jagged "staircase" look on slanted edges.
const renderer = new WebGLRenderer({ antialias: true });

// Phones and some laptop screens pack 2 to 3 physical pixels into one CSS
// pixel. Drawing at full density looks sharp but costs a lot of GPU time, so
// we cap it at 2. A small, deliberate performance choice.
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);

// renderer.domElement is the <canvas>. Put it on the page.
container.appendChild(renderer.domElement);

// --- 2. Scene --------------------------------------------------------------
// The scene is a tree of objects. Anything we want drawn gets added to it.
const scene = new Scene();
scene.background = new Color(PALETTE.background);

// --- 3. Camera -------------------------------------------------------------
// A PerspectiveCamera works like your eye: things further away look smaller.
// (Isometric games do the opposite, with no shrinking. That is the
// orthographic camera we adopt in M1, and the contrast is the lesson there.)
//
// Arguments: vertical field of view in degrees, aspect ratio (width divided
// by height), and the nearest and furthest distances the camera can see.
const camera = new PerspectiveCamera(
  50,
  window.innerWidth / window.innerHeight,
  0.1,
  100,
);

// Three.js uses a right-handed coordinate system where Y points UP.
// x = right, y = up, z = towards the viewer. The cube sits at (0, 0, 0).
camera.position.set(3, 2.5, 4);
camera.lookAt(0, 0, 0);

// --- 4. The cube (a "mesh") -----------------------------------------------
// A mesh is two things combined:
//   geometry : the SHAPE (where the corners and faces are)
//   material : the LOOK of the surface (colour, shininess, and so on)
const cubeGeometry = new BoxGeometry(1, 1, 1); // width, height, depth
const cubeMaterial = new MeshStandardMaterial({
  color: PALETTE.cubeFace,
  roughness: 0.6, // 0 = mirror-like, 1 = completely matt
  metalness: 0.1, // 0 = plastic or stone, 1 = metal
});
const cube = new Mesh(cubeGeometry, cubeMaterial);
scene.add(cube);

// Glowing outline. EdgesGeometry extracts just the sharp edges of a shape
// (a cube has 12), and LineSegments draws them as lines.
const cubeEdges = new LineSegments(
  new EdgesGeometry(cubeGeometry),
  new LineBasicMaterial({ color: PALETTE.cubeEdge }),
);

// Make the lines a hair bigger than the cube. Otherwise the lines and the
// faces sit in exactly the same place and flicker as the GPU decides which
// is in front (this is called "z-fighting").
cubeEdges.scale.setScalar(1.002);

// Add the edges as a CHILD of the cube. Children move, rotate and scale with
// their parent, so the outline spins with the cube without extra code.
// This parent-and-child structure is called the scene graph.
cube.add(cubeEdges);

// --- 5. Lights -------------------------------------------------------------
// MeshStandardMaterial reacts to light. With no lights the cube would be
// black. Two kinds are used here:
//   ambient     : soft light from everywhere, so shadows are never pure black
//   directional : parallel rays, like the sun, which give the faces
//                 different brightness depending on the way they face
scene.add(new AmbientLight(0xffffff, 0.4));

const sun = new DirectionalLight(0xffffff, 1.2);
sun.position.set(3, 5, 2); // the rays come FROM here, travelling towards (0,0,0)
scene.add(sun);

// --- 6. Keep the picture correct when the window changes -------------------
// Without this, resizing the window (or rotating a phone) would stretch the
// image. The camera needs the new aspect ratio and the canvas the new size.
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;

  // The camera pre-computes a matrix from its settings. Whenever we change a
  // setting such as `aspect`, we must ask it to recompute.
  camera.updateProjectionMatrix();

  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- 7. The animation loop -------------------------------------------------
// A game is a loop: update the world a little, draw it, repeat. The browser
// calls this function once per screen refresh (usually 60 times a second).
//
// `timeMs` is the number of milliseconds since the page loaded. We set the
// rotation from that clock rather than adding a fixed amount each frame, so
// the cube spins at the same speed on a 60 Hz screen and a 144 Hz one.
// Basing movement on time, not on frames, is called being "frame-rate
// independent". It matters again when we move the hero around in M3.
renderer.setAnimationLoop((timeMs: number) => {
  const seconds = timeMs / 1000;

  // Rotations are in radians (a full turn is 2 * Math.PI, about 6.28).
  // These values give roughly 46 degrees per second round Y (the vertical
  // axis) and 17 degrees per second round X.
  cube.rotation.y = seconds * 0.8;
  cube.rotation.x = seconds * 0.3;

  // Draw the scene as seen by the camera.
  renderer.render(scene, camera);
});
