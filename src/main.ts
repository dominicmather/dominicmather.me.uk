/**
 * M3: "The tetrahedron walks".
 *
 * M2 built terrain from a seed. M3 puts a hero on it: a tetrahedron who walks
 * about the land, climbs small steps, is stopped by tall cliffs, and always
 * faces the way he is going.
 *
 * Walking is SCREEN-RELATIVE: W always walks up the screen (away from the
 * camera) and S towards it, whichever way the view is turned. When the view
 * turns, he turns with it, so he keeps facing the same way on the screen.
 *
 *   W A S D or arrow keys   : walk (on a touch screen: the arrow pad)
 *   E (on-screen A button)  : turn the view clockwise
 *   Q (on-screen B button)  : turn the view anticlockwise
 *
 * This file is the "composition root": it creates the pieces and connects
 * them. The real logic lives in the other files:
 *
 *   theme.ts            colours
 *   math/*.ts           angle, smoothing, seed and noise maths (unit tested)
 *   iso/cameraRig.ts    the isometric camera and its snapped turning
 *   input/*.ts          keyboard and touch -> walking directions and A / B / Select / Start
 *   hero/*.ts           the hero's rules (hero.ts), directions, and his mesh
 *   world/*.ts          the terrain data, how it is drawn, the stage, sparkles
 *
 * URL options (handy while learning):
 *   ?seed=volcano  build the world from a different seed (any text)
 *   ?angles=8      allow 8 directions instead of 4 (also 16, or 0 for free);
 *                  the hero and the camera share this setting
 *   ?debug         expose `window.iso` in the browser console for experiments
 */

import './style.css';

import { Vector3, WebGLRenderer } from 'three';

import { Hero } from './hero/hero.ts';
import { buildHeroMesh } from './hero/heroMesh.ts';
import { Input } from './input/input.ts';
import { addTouchButtons } from './input/touchButtons.ts';
import { IsoCameraRig } from './iso/cameraRig.ts';
import { hashSeed } from './math/seed.ts';
import { activeTheme } from './theme.ts';
import { buildSparkles } from './world/sparkles.ts';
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

// Twinkling glints on the water (lowest level) and the snow (highest level).
const sparkles = buildSparkles(terrain, activeTheme, renderer.getPixelRatio());
scene.add(sparkles.root);

// The hero: `hero` holds his state (position, facing), `heroView` draws it.
const hero = new Hero(terrain, angles);
const heroView = buildHeroMesh(activeTheme);
scene.add(heroView.root);

const rig = new IsoCameraRig(angles, FIT_SIZE);
rig.resize(window.innerWidth / window.innerHeight);

const input = new Input();
input.on('A', () => rig.turnClockwise());
input.on('B', () => rig.turnAnticlockwise());
// Walking is not an event but a held state: each frame the loop asks the input
// layer which directions are down (see update() below).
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

// Total game seconds so far: the sparkles' twinkle is a function of this.
let elapsedSeconds = 0;

/**
 * Advance the game by `dt` seconds. The ORDER matters: the camera moves first,
 * because the hero's idea of "up the screen" depends on where it is.
 */
function update(dt: number): void {
  elapsedSeconds += dt;
  sparkles.update(elapsedSeconds);
  rig.update(dt);
  hero.update(dt, input.heldDirections(), rig.currentYawDegrees);
  heroView.sync(hero, rig.currentYawDegrees);
}

renderer.setAnimationLoop((timeMs: number) => {
  // Clamp dt. If the tab was in the background for a minute, the first frame
  // back would otherwise report dt = 60 and make everything jump.
  const dt = Math.min((timeMs - lastTimeMs) / 1000, 0.1);
  lastTimeMs = timeMs;

  update(dt);
  renderer.render(scene, rig.camera);
});

// --- Debug hook ------------------------------------------------------------
// With `?debug` in the address, the browser console can reach the game's
// parts. Try:  iso.rig.turnClockwise()   iso.input.trigger('A')   iso.hero.x
// It is also how the automated browser checks in this project look inside.
if (params.has('debug')) {
  (window as unknown as { iso: unknown }).iso = {
    rig,
    input,
    hero,
    heroView,
    seedText,
    terrain,
    // `renderer.info.render.calls` is how many draw calls the last frame used.
    renderer,
    /**
     * Run the game for `seconds` in fixed 1/60 second steps without drawing,
     * so checks can be exact however slow the real frame rate is.
     */
    advance(seconds: number): void {
      const frames = Math.round(seconds * 60);
      for (let i = 0; i < frames; i++) update(1 / 60);
    },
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
