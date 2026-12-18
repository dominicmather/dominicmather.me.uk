/**
 * M2: "Seeded terrain".
 *
 * M1 gave us an ORTHOGRAPHIC isometric camera that turns in snapped steps
 * round a still world. M2 replaces its test blocks with real terrain made
 * from a SEED: the same seed always builds the same land, and a different
 * seed builds different land.
 *
 * The view still turns in smooth, snapped 90 degree steps:
 *
 *   A (A key / on-screen A) : turn the view clockwise
 *   B (D key / on-screen B) : turn the view anticlockwise
 *
 * This file is the "composition root": it creates the pieces and connects
 * them. The real logic lives in the other files:
 *
 *   theme.ts            colours
 *   math/*.ts           angle, smoothing, seed and noise maths (unit tested)
 *   iso/cameraRig.ts    the isometric camera and its snapped turning
 *   input/*.ts          keyboard and touch buttons -> A / B / Select / Start
 *   world/*.ts          the terrain data, how it is drawn, and the stage
 *
 * URL options (handy while learning):
 *   ?seed=volcano  build the world from a different seed (any text)
 *   ?angles=8      allow 8 directions instead of 4 (also 16, or 0 for free)
 *   ?debug         expose `window.iso` in the browser console for experiments
 */

import './style.css';

import { Vector3, WebGLRenderer } from 'three';

import { Input } from './input/input.ts';
import { addTouchButtons } from './input/touchButtons.ts';
import { IsoCameraRig } from './iso/cameraRig.ts';
import { hashSeed } from './math/seed.ts';
import { activeTheme } from './theme.ts';
import { buildStage } from './world/stage.ts';
import { generateHeightMap } from './world/terrain.ts';

// --- Settings from the URL -------------------------------------------------
// `?angles=8` is read from the address bar. URLSearchParams parses the part
// after the "?". Anything unexpected falls back to 4, the starting level.
const params = new URLSearchParams(window.location.search);
const requestedAngles = Number(params.get('angles') ?? 4);
const ALLOWED_ANGLES = [0, 4, 8, 16];
const angles = ALLOWED_ANGLES.includes(requestedAngles) ? requestedAngles : 4;

// `?seed=volcano` picks the world. With no seed we use a fixed word, so that
// everyone who opens the site sees the same world until they choose another.
const DEFAULT_SEED = 'dominic';
const seedText = params.get('seed') || DEFAULT_SEED;
const seed = hashSeed(seedText);
console.info(`World seed: "${seedText}" (number ${seed})`);

// The side length of the square (in world units) that must always be visible.
// A chunk is 16 units wide, so its diagonal seen from above is about 23 units,
// and the tallest blocks poke up another 3. 26 leaves a comfortable margin.
const FIT_SIZE = 26;

// --- Renderer (as in M0) ---------------------------------------------------
const container = document.getElementById('app');
if (!container) {
  throw new Error('Could not find the #app element in index.html');
}

const renderer = new WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
container.appendChild(renderer.domElement);

// --- The pieces ------------------------------------------------------------
const terrain = generateHeightMap(seed);
const scene = buildStage(activeTheme, terrain);
const rig = new IsoCameraRig(angles, FIT_SIZE);
rig.resize(window.innerWidth / window.innerHeight);

const input = new Input();
input.on('A', () => rig.turnClockwise());
input.on('B', () => rig.turnAnticlockwise());
// Select (themes, M5) and Start (pause, later) have no job yet.

addTouchButtons(container, input);

// --- Resize ----------------------------------------------------------------
window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  rig.resize(window.innerWidth / window.innerHeight);
});

// --- The loop --------------------------------------------------------------
// This time we measure `dt`: the seconds that passed since the previous frame.
// Anything that moves is advanced by dt, so speed does not depend on the
// screen's refresh rate. (M0 achieved the same by reading the clock directly.)
let lastTimeMs = 0;

renderer.setAnimationLoop((timeMs: number) => {
  // Clamp dt. If the tab was in the background for a minute, the first frame
  // back would otherwise report dt = 60 and make everything jump.
  const dt = Math.min((timeMs - lastTimeMs) / 1000, 0.1);
  lastTimeMs = timeMs;

  rig.update(dt);
  renderer.render(scene, rig.camera);
});

// --- Debug hook ------------------------------------------------------------
// With `?debug` in the address, the browser console can reach the game's
// parts. Try:  iso.rig.turnClockwise()   or   iso.input.trigger('A')
// It is also how the automated browser checks in this project look inside.
if (params.has('debug')) {
  (window as unknown as { iso: unknown }).iso = {
    rig,
    input,
    seedText,
    terrain,
    // `renderer.info.render.calls` is how many draw calls the last frame used.
    renderer,
    /**
     * Where does a world point appear on screen? Returns pixel coordinates
     * (x right, y down) measured from the top-left of the window.
     */
    project(x: number, y: number, z: number): { x: number; y: number } {
      // Vector3.project() converts a world point to "normalised device
      // coordinates": -1..1 across and up the screen.
      const v = new Vector3(x, y, z);
      const ndc = v.project(rig.camera); // y is up here, but down in pixels
      return {
        x: ((ndc.x + 1) / 2) * window.innerWidth,
        y: ((1 - ndc.y) / 2) * window.innerHeight,
      };
    },
  };
}
