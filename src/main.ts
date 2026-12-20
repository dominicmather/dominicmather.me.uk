/**
 * M6: "Collect and inflate" (on top of M4's wrapping world and M5's themes).
 *
 * M3 put a hero on one chunk of terrain. M4 makes the world much bigger and
 * round: walk off one edge and you arrive at the opposite one, like Pac-Man.
 * The camera follows him, and only the chunks near him are drawn.
 *
 * The hero (from M3) is a tetrahedron who walks about the land, climbs small
 * steps, is stopped by tall cliffs, cannot enter water or climb the highest
 * peaks, and always faces the way he is going.
 *
 * Walking is SCREEN-RELATIVE: W always walks up the screen (away from the
 * camera) and S towards it, whichever way the view is turned. When the view
 * turns, he turns with it, so he keeps facing the same way on the screen.
 *
 *   W A S D or arrow keys   : walk (on a touch screen: the arrow pad)
 *   E (on-screen A button)  : swing the view round to the right
 *   Q (on-screen B button)  : swing the view round to the left
 *   Shift (half-moon button): switch between Grid night and Toy-box day
 *
 * M6 adds spinning Platonic-solid collectibles (worth their face count in
 * bits), a bit counter, chunks that inflate out of the grid round what you
 * collect and deflate when far away, and saving in the browser.
 *
 * This file is the "composition root": it creates the pieces and connects
 * them. The real logic lives in the other files:
 *
 *   theme.ts            colours
 *   math/*.ts           angle, smoothing, seed and noise maths (unit tested)
 *   iso/cameraRig.ts    the isometric camera and its snapped turning
 *   input/*.ts          keyboard and touch -> walking directions and A / B / Select / Start
 *   hero/*.ts           the hero's rules (hero.ts), directions, and his mesh
 *   world/*.ts          the terrain data, the wrapping world, chunk loading,
 *                       how it is drawn, the stage, sparkles
 *
 * URL options (handy while learning):
 *   ?seed=volcano  build the world from a different seed (any text)
 *   ?angles=8      allow 8 directions instead of 4 (also 16, or 0 for free);
 *                  the hero and the camera share this setting
 *   ?world=8       chunks along each side of the world (5 to 64, default 16);
 *                  a small world is quick to walk all the way round
 *   ?theme=day   start in "day" (or "night"), instead of the remembered choice
 *   ?reset         forget the saved game for this world and start again
 *   ?fps           show a frames-per-second readout in the corner
 *   ?debug         expose `window.iso` in the browser console for experiments
 */

import './style.css';

import { Vector3, WebGLRenderer } from 'three';

import { Hero, HERO_HALF_SIZE, MAX_STEP_UP } from './hero/hero.ts';
import { buildHeroMesh } from './hero/heroMesh.ts';
import { addHud } from './hud.ts';
import { findSpawn, labelRegions } from './hero/spawn.ts';
import { Input } from './input/input.ts';
import { addTouchButtons } from './input/touchButtons.ts';
import { IsoCameraRig } from './iso/cameraRig.ts';
import { hashSeed } from './math/seed.ts';
import { Progress } from './progress.ts';
import { clearGame, loadGame, saveGame } from './save.ts';
import { nextTheme, type Theme } from './theme.ts';
import { browserStore, chooseInitialTheme, rememberTheme } from './themeStore.ts';
import { ChunkManager } from './world/chunkManager.ts';
import { CollectibleField } from './world/collectibles.ts';
import { chunksAround, Inflation } from './world/inflation.ts';
import { buildStage } from './world/stage.ts';
import { footprintTouchesForbidden, tileHeight } from './world/terrain.ts';
import { DEFAULT_WORLD_CHUNKS, MIN_WORLD_CHUNKS, wrapIndex, World } from './world/world.ts';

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

// `?world=8` sets how many chunks (of 24 x 24 tiles) wrap round the world.
const requestedChunks = Math.round(Number(params.get('world') ?? DEFAULT_WORLD_CHUNKS));
const worldChunks = Number.isFinite(requestedChunks)
  ? Math.min(Math.max(requestedChunks, MIN_WORLD_CHUNKS), 64)
  : DEFAULT_WORLD_CHUNKS;

// The side length of the square (in world units) that must always be visible
// round the hero. The camera follows him now, so we no longer have to fit a
// whole chunk on screen (M3 used 26) and can zoom in: smaller = bigger hero.
// Whatever the value, the loaded chunks reach at least 48 units from him.
const FIT_SIZE = 16;

// ...but never let one world unit get bigger than this many CSS pixels. A
// phone is about 390 pixels across, so 16 units is 24 pixels per unit: fine.
// A desktop window 900 pixels tall would make it 56, which feels zoomed in
// (and, because the hero walks a fixed number of units a second, sluggish
// relative to the screen). So on big windows we show more units instead.
const MAX_PIXELS_PER_UNIT = 32;

// The loaded chunks reach at least 48 units from the hero, so never show
// more than this many units across or the edge of the loaded world could
// creep into view.
const MAX_FIT_SIZE = 40;

/** How many world units the shorter side of the window should show. */
function fitSizeFor(width: number, height: number): number {
  const wanted = Math.min(width, height) / MAX_PIXELS_PER_UNIT;
  return Math.min(Math.max(FIT_SIZE, wanted), MAX_FIT_SIZE);
}

// --- Renderer (as in M0) ---------------------------------------------------
const container = document.getElementById('app');
if (!container) {
  throw new Error('Could not find the #app element in index.html');
}

// How many real screen pixels to draw per CSS pixel. A sharp (high-DPI) screen
// has a ratio of 2 or 3, which means 4 to 9 times as many pixels to paint for
// the same window, and the graphics card must paint every one, many times
// over (blocks overlap). So we cap the ratio at 2, and also cap the TOTAL
// number of pixels at about a 1080p screen's worth: a big, sharp desktop
// window is then drawn slightly softer rather than slowly.
const MAX_RENDER_PIXELS = 2_200_000;
function pixelRatioFor(width: number, height: number): number {
  const budget = Math.sqrt(MAX_RENDER_PIXELS / (width * height));
  return Math.max(1, Math.min(window.devicePixelRatio, 2, budget));
}

const renderer = new WebGLRenderer({ antialias: true });
renderer.setPixelRatio(pixelRatioFor(window.innerWidth, window.innerHeight));
renderer.setSize(window.innerWidth, window.innerHeight);
container.appendChild(renderer.domElement);

// --- The pieces ------------------------------------------------------------
// The whole world's heights (a wrapping torus), built once from the seed.
const world = new World(seed, worldChunks);
// Which theme to start in: ?theme=day, else what was chosen last time, else night.
const store = browserStore();
let theme = chooseInitialTheme(params.get('theme'), store);
document.documentElement.dataset.theme = theme.id; // the on-screen buttons' CSS follows

const { scene, floor, setTheme: setStageTheme } = buildStage(theme);

// --- Saved game, collectibles and inflation (M6) ---------------------------
const shape = { seed, size: world.size, chunksPerSide: world.chunksPerSide };
if (params.has('reset')) clearGame(store, shape);
const saved = loadGame(store, shape);

// Collectibles appear only in the biggest walkable region of the FULL world, so
// every one can be reached on foot. (Computed once: a flood fill of the map.)
const regions = labelRegions(world, MAX_STEP_UP);
const field = new CollectibleField(world, regions ?? { region: new Int32Array(world.size * world.size).fill(-1), best: 0 });
const progress = new Progress();
if (saved) progress.restore(saved.bits, saved.collected);

// Where he starts: where he was last time, or else the walkable tile nearest the middle.
const middle = world.size / 2 + 0.5;
const spawn = findSpawn(world, MAX_STEP_UP, middle, middle) ?? { x: middle, z: middle };
let startX = saved?.hero.x ?? spawn.x;
let startZ = saved?.hero.z ?? spawn.z;

// Only a few chunks start solid: the saved ones, or the 3 x 3 round the start.
const inflation = new Inflation(
  world,
  saved && saved.inflated.length > 0
    ? saved.inflated
    : chunksAround(world, Math.floor(startX / world.chunkSize), Math.floor(startZ / world.chunkSize)),
);
// A save is only trusted if he is not standing somewhere forbidden now.
if (footprintTouchesForbidden(inflation, startX, startZ, HERO_HALF_SIZE)) {
  startX = spawn.x;
  startZ = spawn.z;
}

// The 3D meshes are built only for the chunks near the hero (chunkManager.ts).
const chunks = new ChunkManager(world, theme, renderer.getPixelRatio(), {
  inflation,
  collectibles: { field, progress },
});
scene.add(chunks.root);

// The hero: `hero` holds his state (position, facing), `heroView` draws it.
const hero = new Hero(inflation, angles, startX, startZ);
const heroView = buildHeroMesh(theme);
scene.add(heroView.root);

const rig = new IsoCameraRig(angles, FIT_SIZE);
rig.snapFocus(hero.x, hero.y, hero.z); // start looking at him; from then on the camera follows
rig.resize(window.innerWidth / window.innerHeight, fitSizeFor(window.innerWidth, window.innerHeight));

const input = new Input();
// A (the E key, the right-hand button) swings the view round to the RIGHT; B
// (the Q key, the left-hand button) swings it to the left. Swinging the camera
// right makes the world appear to rotate anticlockwise on screen, hence the
// seemingly swapped method names.
// Select (Shift, or the half-moon button on a touch screen) switches theme.
function switchTheme(next: Theme): void {
  theme = next;
  document.documentElement.dataset.theme = theme.id;
  setStageTheme(theme);
  heroView.setTheme(theme);
  chunks.setTheme(theme); // rebuilt in the new colours on the next update()
  rememberTheme(theme, store);
}
input.on('Select', () => switchTheme(nextTheme(theme)));

input.on('A', () => rig.turnAnticlockwise());
input.on('B', () => rig.turnClockwise());
// Walking is not an event but a held state: each frame the loop asks the input
// layer which directions are down (see update() below).
// Select (themes, M5) and Start (pause, later) have no job yet.

addTouchButtons(container, input);

const hud = addHud(document.body);
hud.setBits(progress.bits, false);
progress.onCollect((bits) => hud.setBits(bits, true));

/** Write the game to localStorage. */
function save(): void {
  saveGame(store, shape, {
    version: 1,
    bits: progress.bits,
    collected: progress.collectedIds(),
    inflated: inflation.inflatedChunks(),
    hero: { x: hero.x, z: hero.z },
  });
}
// Save when the page is hidden or closed (the reliable moment on phones), and
// every few seconds while playing in case the tab is simply killed.
window.addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') save();
});
let secondsSinceSave = 0;

// --- Resize ----------------------------------------------------------------
window.addEventListener('resize', () => {
  renderer.setPixelRatio(pixelRatioFor(window.innerWidth, window.innerHeight));
  renderer.setSize(window.innerWidth, window.innerHeight);
  rig.resize(window.innerWidth / window.innerHeight, fitSizeFor(window.innerWidth, window.innerHeight));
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
/** Radius (world units) within which he picks up a shape. */
const PICKUP_RADIUS = 0.8;

/** Has he touched a collectible? Looks at the tiles round him. */
function collectNearby(): void {
  const size = world.size;
  const column = Math.floor(hero.x);
  const row = Math.floor(hero.z);
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const item = field.at(column + dc, row + dr);
      if (!item || progress.isCollected(item.id)) continue;
      const chunkX = Math.floor(item.column / world.chunkSize);
      const chunkZ = Math.floor(item.row / world.chunkSize);
      if (!inflation.isSolid(chunkX, chunkZ)) continue; // it is not there until its chunk is
      // Shortest distance across the seam: item tile centre minus hero, wrapped to +-size/2.
      const dx = wrapIndex(item.column + 0.5 - hero.x + size / 2, size) - size / 2;
      const dz = wrapIndex(item.row + 0.5 - hero.z + size / 2, size) - size / 2;
      if (dx * dx + dz * dz > PICKUP_RADIUS * PICKUP_RADIUS) continue;
      // Not through a cliff: he must be about as high as the tile top.
      if (Math.abs(tileHeight(world.levelAtTile(item.column, item.row)) - hero.y) > 0.8) continue;
      if (progress.collect(item, elapsedSeconds)) {
        inflation.inflateAround(chunkX, chunkZ);
        save();
      }
    }
  }
}

function update(dt: number): void {
  elapsedSeconds += dt;
  rig.update(dt);
  hero.update(dt, input.heldDirections(), rig.currentYawDegrees);

  // If he walked off one edge of the world and came back in at the other, his
  // coordinates just jumped by a world's width. Everything that remembers a
  // position must jump with him so that, on screen, nothing moves at all.
  if (hero.wrapShift.x !== 0 || hero.wrapShift.z !== 0) {
    rig.shiftFocus(hero.wrapShift.x, hero.wrapShift.z);
    chunks.shift(hero.wrapShift.x, hero.wrapShift.z);
  }

  collectNearby();
  inflation.update(dt, hero.x, hero.z);
  secondsSinceSave += dt;
  if (secondsSinceSave > 5) {
    secondsSinceSave = 0;
    save();
  }

  rig.follow(dt, hero.x, hero.y, hero.z);
  chunks.update(hero.x, hero.z, elapsedSeconds); // build what came into range, drop what left
  // Slide the floor under him in whole tiles so the grid lines stay on tile edges.
  floor.position.set(Math.round(hero.x), 0, Math.round(hero.z));
  heroView.sync(hero, rig.currentYawDegrees);
}

// `?fps` shows a small frames-per-second readout, to tell "it feels slow" from
// "it IS slow" when trying the game on a new device.
let showFps: ((dt: number) => void) | null = null;
if (params.has('fps')) {
  const readout = document.createElement('div');
  readout.style.cssText =
    'position:fixed;top:64px;left:14px;padding:2px 6px;font:12px monospace;color:#7fffd4;background:#000a;z-index:9;pointer-events:none';
  document.body.appendChild(readout);
  let frames = 0;
  let seconds = 0;
  showFps = (dt: number): void => {
    frames++;
    seconds += dt;
    if (seconds < 0.5) return;
    readout.textContent = `${Math.round(frames / seconds)} fps, pixel ratio ${renderer.getPixelRatio().toFixed(2)}, ${renderer.info.render.calls} draws`;
    frames = 0;
    seconds = 0;
  };
}

renderer.setAnimationLoop((timeMs: number) => {
  // Clamp dt. If the tab was in the background for a minute, the first frame
  // back would otherwise report dt = 60 and make everything jump.
  const dt = Math.min((timeMs - lastTimeMs) / 1000, 0.1);
  lastTimeMs = timeMs;

  update(dt);
  renderer.render(scene, rig.camera);
  showFps?.(dt);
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
    world,
    chunks,
    inflation,
    progress,
    field,
    save,
    scene,
    switchTheme,
    get theme() {
      return theme;
    },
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
