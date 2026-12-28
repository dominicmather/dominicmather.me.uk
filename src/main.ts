/**
 * M6: "Collect" (on top of M4's wrapping world and M5's themes).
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
 *   X                       : use the machine when standing next to it (level 9 and up)
 *   M (speaker button)      : sound on / off
 *   Shift (half-moon button): switch night / day (and, from level 5, follow / oppose the clock)
 *
 * M6 adds spinning Platonic-solid collectibles (worth their face count in
 * bits), a bit counter, a purse that keeps them,
 * and saving in the browser.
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
 *   ?theme=day   start in "day" (or night, follow, oppose), instead of the remembered choice
 *   ?hour=22     pretend the clock says 22:xx (to try follow and oppose)
 *   ?reset         forget the saved game for this world and start again
 *   ?fps           show a frames-per-second readout in the corner
 *   ?debug         expose `window.iso` in the browser console for experiments
 */

import './style.css';

import { Vector3, WebGLRenderer } from 'three';

import { AudioEngine } from './audio/engine.ts';
import { buyTune, collectChime, levelDownTune, levelUpTune } from './audio/notes.ts';
import { addSoundButton } from './audio/soundButton.ts';
import { Hero, HERO_HALF_SIZE, JUMPABLE_RISE } from './hero/hero.ts';
import { buildHeroMesh } from './hero/heroMesh.ts';
import { canJump, canTurnView, hasCompass, hasMachineChevron, hasXButton } from './features.ts';
import { worldDirectionToHeading } from './hero/direction.ts';
import { addCompass } from './compass.ts';
import { addHud } from './hud.ts';
import { findSpawn, labelRegions } from './hero/spawn.ts';
import { Input } from './input/input.ts';
import { addTouchButtons } from './input/touchButtons.ts';
import { IsoCameraRig } from './iso/cameraRig.ts';
import { hashSeed } from './math/seed.ts';
import { buildCelebration } from './fx/celebration.ts';
import { anglesForLevel, meterFraction } from './levels.ts';
import { addCustomiseUi } from './customiseUi.ts';
import { Wardrobe, machineAppears, machineWorks, type PartId } from './customise.ts';
import { Progress } from './progress.ts';
import { clearGame, loadGame, saveGame } from './save.ts';
import type { Theme } from './theme.ts';
import { CLOCK_MODES_LEVEL, nextMode, themeForMode, type ThemeMode } from './themeMode.ts';
import { browserStore, chooseInitialMode, rememberMode } from './themeStore.ts';
import { MACHINE_REACH, MachineBlockedMap, beaconPeriod, findMachineSite } from './world/machine.ts';
import { buildMachineMesh } from './world/machineMesh.ts';
import { ChunkManager } from './world/chunkManager.ts';
import { CollectibleField } from './world/collectibles.ts';
import { GLITCH_HOVER, GlitchField } from './world/glitches.ts';
import { buildStage } from './world/stage.ts';
import { PEAK_LEVEL, footprintTouchesForbidden, tileHeight } from './world/terrain.ts';
import { DEFAULT_WORLD_CHUNKS, MIN_WORLD_CHUNKS, wrapIndex, World } from './world/world.ts';

// --- Settings from the URL -------------------------------------------------
// `?angles=8` is read from the address bar. URLSearchParams parses the part
// after the "?". Anything unexpected falls back to 4, the starting level.
const params = new URLSearchParams(window.location.search);
const requestedAngles = Number(params.get('angles') ?? 4);
const ALLOWED_ANGLES = [0, 4, 8, 16];
const forcedAngles = params.has('angles') && ALLOWED_ANGLES.includes(requestedAngles) ? requestedAngles : null;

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
const FIT_SIZE = 12;

// ...but never let one world unit get bigger than this many CSS pixels. A
// phone is about 390 pixels across, so 12 units is 32 pixels per unit. A
// desktop window 900 pixels tall would make it 75, which feels zoomed in (and,
// because the hero walks a fixed number of units a second, sluggish relative
// to the screen). So on big windows we show more units instead.
// (M6 playtest: 16 and 32 made the hero and the collectibles too small.)
const MAX_PIXELS_PER_UNIT = 44;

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
// --- Saved game (M6) ---------------------------------------------------------
// Loaded early because which theme modes are unlocked depends on how high he has been.
const store = browserStore();
const shape = { seed, size: world.size, chunksPerSide: world.chunksPerSide };
if (params.has('reset')) clearGame(store, shape);
const saved = loadGame(store, shape);

// --- Theme (M5, with the clock modes of M8) -----------------------------------
// The MODE is what the player picked (night, day, follow, oppose); the THEME is
// the look it gives right now. ?theme=day (or night, follow, oppose) starts in a
// mode, else what was chosen last time, else night. `?hour=22` pretends the
// clock says 22:xx, to try follow and oppose by day.
let highestLevel = saved?.highest ?? saved?.level ?? 1;
const fakeHour = Number(params.get('hour'));
const clock = (): Date => {
  const now = new Date();
  if (params.has('hour') && Number.isFinite(fakeHour)) now.setHours(fakeHour);
  return now;
};
let mode: ThemeMode = chooseInitialMode(params.get('theme'), store, highestLevel >= CLOCK_MODES_LEVEL);
let theme = themeForMode(mode, clock());
document.documentElement.dataset.theme = theme.id; // the on-screen buttons' CSS follows
document.documentElement.dataset.mode = mode;

const { scene, floor, setTheme: setStageTheme } = buildStage(theme);

// --- Sound (M10) -----------------------------------------------------------------
// Browsers only allow sound after a tap or key press, so the engine wakes on the
// first one. The music's mood follows the look: night is slow and low, day brighter.
const audio = new AudioEngine(store, seed, theme.id === 'day' ? 'day' : 'night');
for (const kind of ['pointerdown', 'keydown'] as const) {
  window.addEventListener(kind, () => audio.unlock(), { capture: true });
}
document.addEventListener('visibilitychange', () => audio.setHidden(document.visibilityState === 'hidden'));

// --- Collectibles and the purse (M6) ---------------------------------------
// Collectibles appear only in the biggest walkable region of the FULL world, so
// every one can be reached on foot. (Computed once: a flood fill of the map.)
const regions = labelRegions(world, JUMPABLE_RISE);
const field = new CollectibleField(world, regions ?? { region: new Int32Array(world.size * world.size).fill(-1), best: 0 });
const progress = new Progress();
if (saved) progress.restore(saved.bits, saved.collected, saved.glitches, saved.level, saved.highest);

// How many directions he and the camera allow follows his level (levels.ts);
// `?angles=` overrides that for experiments.
const angles = forcedAngles ?? anglesForLevel(progress.level);

// Where he starts: where he was last time, or else the walkable tile nearest the middle.
const middle = world.size / 2 + 0.5;
const spawn = findSpawn(world, JUMPABLE_RISE, middle, middle) ?? { x: middle, z: middle };
let startX = saved?.hero.x ?? spawn.x;
let startZ = saved?.hero.z ?? spawn.z;

// Friendly glitches (harmless setbacks), never near the start.
const glitches = new GlitchField(
  world,
  regions ?? { region: new Int32Array(world.size * world.size).fill(-1), best: 0 },
  spawn,
);

// A save is only trusted if he is not standing somewhere forbidden now.
if (footprintTouchesForbidden(world, startX, startZ, HERO_HALF_SIZE)) {
  startX = spawn.x;
  startZ = spawn.z;
}

// The 3D meshes are built only for the chunks near the hero (chunkManager.ts).
const chunks = new ChunkManager(world, theme, renderer.getPixelRatio(), {
  collectibles: { field, progress },
  glitches,
});
scene.add(chunks.root);

// The hero: `hero` holds his state (position, facing), `heroView` draws it.
// (M9) The machine stands on one tile near the start. The hero walks on a copy of
// the map where that tile counts as a peak once the machine is there, so he
// cannot walk through it. Everything else still uses the real `world`.
const machineSite = findMachineSite(
  world,
  spawn,
  regions,
  (column, row) => !field.at(column, row) && !glitches.at(column, row),
);
const heroMap = new MachineBlockedMap(world, machineSite, PEAK_LEVEL);
const hero = new Hero(heroMap, angles, startX, startZ);
const wardrobe = new Wardrobe();
wardrobe.restore(saved?.look, saved?.owned);
const heroView = buildHeroMesh(theme);
heroView.setLevel(progress.level, false);
heroView.setLook(wardrobe.look);

const machine = buildMachineMesh(theme);
machine.root.visible = false;
scene.add(machine.root);
if (machineAppears(highestLevel)) machine.appear(false);
scene.add(heroView.root);

// Bursts of dots for level changes.
const celebration = buildCelebration(theme, renderer.getPixelRatio());
scene.add(celebration.root);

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
  audio.setMood(theme.id === 'day' ? 'day' : 'night');
  setStageTheme(theme);
  heroView.setTheme(theme);
  machine.setTheme(theme);
  celebration.setTheme(theme);
  chunks.setTheme(theme); // rebuilt in the new colours on the next update()
}
input.on('Select', () => {
  audio.play([76, 69], { step: 0.08, length: 0.25, gain: 0.3 });
  mode = nextMode(mode, highestLevel);
  document.documentElement.dataset.mode = mode;
  rememberMode(mode, store);
  switchTheme(themeForMode(mode, clock()));
});

// Follow and oppose change the look by themselves as the clock passes the
// start or end of daytime, so look again every 20 seconds.
setInterval(() => {
  const wanted = themeForMode(mode, clock());
  if (wanted !== theme) switchTheme(wanted);
}, 20_000);

// A (red, right) turns the view anticlockwise and B (green, bottom) clockwise,
// matching the curved arrows drawn on the touch buttons.
// Turning needs level 3 and jumping level 2 (features.ts); below that the
// buttons are hidden and the keys do nothing.
input.on('A', () => {
  if (ui.isOpen) ui.close();
  else if (canTurnView(progress.level)) rig.turnClockwise();
});
input.on('B', () => {
  if (ui.isOpen) ui.close();
  else if (canTurnView(progress.level)) rig.turnAnticlockwise();
});
input.on('Y', () => {
  if (ui.isOpen || !canJump(progress.level)) return;
  if (!hero.airborne) audio.slide(60, 72, 0.16, 0.3); // a small rising bloop
  hero.jump();
});
input.on('X', () => {
  if (ui.isOpen || !machineNear) return;
  if (machineWorks(progress.level)) ui.open();
  else {
    machine.nudge();
    audio.slide(52, 45, 0.25, 0.35, 'sine'); // a polite low "not yet"
  } // level 8: it shows what it wants, but is not ready yet
});
input.on('Start', () => ui.close());
// Walking is not an event but a held state: each frame the loop asks the input
// layer which directions are down (see update() below).
// Select (themes, M5) and Start (pause, later) have no job yet.

addTouchButtons(container, input);
addSoundButton(document.body, audio);

const hud = addHud(document.body);
const compass = addCompass(document.body);
const showHud = (effect?: 'gain' | 'loss' | 'level'): void =>
  hud.set({ bits: progress.bits, level: progress.level, fraction: meterFraction(progress.bits, progress.level) }, effect);
showHud();
progress.onCollect(() => showHud('gain'));
progress.onDrain(() => showHud('loss'));
progress.onSpend(() => showHud('loss'));
progress.onCollect((_bits, gained) => audio.play(collectChime(gained), { step: 0.07, length: 0.4, gain: 0.4 }));
progress.onDrain(() => audio.slide(64, 55, 0.35, 0.3, 'sine')); // a soft sigh, never a buzz
progress.onSpend(() => audio.play(buyTune(), { type: 'triangle', step: 0.06, length: 0.3, gain: 0.35 }));

// --- The customise panel (M9) ---------------------------------------------------
let machineNear = false;
/** Shift the view up while the panel covers the bottom, so he stays visible. */
function setPanelView(open: boolean): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (open) rig.camera.setViewOffset(w, h, 0, h * 0.18, w, h);
  else rig.camera.clearViewOffset();
}
const ui = addCustomiseUi(document.body, {
  wardrobe,
  bits: () => progress.bits,
  level: () => progress.level,
  choose(part: PartId, id: string | null) {
    const result = wardrobe.choose(part, id, progress.bits, progress.level);
    if (result.ok) {
      if (result.cost > 0) progress.spend(result.cost);
      heroView.setLook(wardrobe.look);
      machine.celebrate();
      save();
    }
    return result;
  },
  onToggle(open: boolean) {
    setPanelView(open);
    audio.play(open ? [67, 74] : [74, 67], { step: 0.06, length: 0.2, gain: 0.3 });
  },
});
// Spending changes what he can afford, so redraw an open panel.
progress.onSpend(() => ui.refresh());

// A level change: the camera and walking directions follow, the body morphs,
// and a burst of dots marks it (confetti going up, a soft sigh going down).
progress.onLevel((level, previous) => {
  highestLevel = Math.max(highestLevel, progress.highest);
  if (forcedAngles === null) {
    rig.setAngles(anglesForLevel(level));
    hero.setAngles(anglesForLevel(level));
  }
  heroView.setLevel(level, true);
  if (level > previous) audio.play(levelUpTune(level), { type: 'triangle', step: 0.11, length: 0.5, gain: 0.5 });
  else audio.play(levelDownTune(), { step: 0.18, length: 0.6, gain: 0.3 });
  if (machineAppears(highestLevel) && !machine.shown) {
    machine.appear(true);
    audio.slide(40, 76, 0.9, 0.35, 'sine'); // a rising swell as it pops up
  }
  if (ui.isOpen) {
    if (machineWorks(level)) ui.refresh();
    else ui.close(); // dropped below level 9 while shopping: just close it
  }
  celebration.burst(hero.x, hero.y, hero.z, level > previous ? 'up' : 'down');
  showHud('level');
});

/** Write the game to localStorage. */
function save(): void {
  saveGame(store, shape, {
    version: 1,
    bits: progress.bits,
    level: progress.level,
    highest: progress.highest,
    collected: progress.collectedIds(),
    glitches: progress.glitchIds(),
    hero: { x: hero.x, z: hero.z },
    owned: wardrobe.ownedIds(),
    look: wardrobe.look,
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
      // Shortest distance across the seam: item tile centre minus hero, wrapped to +-size/2.
      const dx = wrapIndex(item.column + 0.5 - hero.x + size / 2, size) - size / 2;
      const dz = wrapIndex(item.row + 0.5 - hero.z + size / 2, size) - size / 2;
      if (dx * dx + dz * dz > PICKUP_RADIUS * PICKUP_RADIUS) continue;
      // Not through a cliff: he must be about as high as the tile top.
      if (Math.abs(tileHeight(world.levelAtTile(item.column, item.row)) - hero.y) > 0.8) continue;
      if (progress.collect(item, elapsedSeconds)) save();
    }
  }
}

/** Radius within which he touches a glitch (a little smaller than for shapes: they are not "wanted"). */
const GLITCH_RADIUS = 0.7;

/** Has he bumped into a friendly glitch? Costs some bits; never anything worse. */
function touchGlitches(): void {
  const size = world.size;
  const column = Math.floor(hero.x);
  const row = Math.floor(hero.z);
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const glitch = glitches.at(column + dc, row + dr);
      if (!glitch || progress.isGlitchHit(glitch.id)) continue;
      const dx = wrapIndex(glitch.column + 0.5 - hero.x + size / 2, size) - size / 2;
      const dz = wrapIndex(glitch.row + 0.5 - hero.z + size / 2, size) - size / 2;
      if (dx * dx + dz * dz > GLITCH_RADIUS * GLITCH_RADIUS) continue;
      // Floating above the tile top: he must be near that height (jump over it!).
      const top = tileHeight(world.levelAtTile(glitch.column, glitch.row)) + GLITCH_HOVER;
      if (Math.abs(top - (hero.y + 0.3)) > 0.7) continue;
      if (progress.hitGlitch(glitch.id, elapsedSeconds) !== null) save();
    }
  }
}

// --- Which touch buttons exist at this level, and the machine beacon ----------------
// Hidden buttons use `visibility: hidden`, which keeps their place in the pad grid
// so nothing shifts when they appear (see features.ts for the levels).
const padButton = (name: string): HTMLElement | null => document.querySelector<HTMLElement>(`.touch-button-${name}`);
const xButton = padButton('x');
const yButton = padButton('y');
const turnButtons = [padButton('a'), padButton('b')];
function updateControls(level: number): void {
  yButton?.classList.toggle('is-hidden', !canJump(level));
  for (const button of turnButtons) button?.classList.toggle('is-hidden', !canTurnView(level));
  xButton?.classList.toggle('is-hidden', !hasXButton(level));
  // The X button no longer blinks (the green chevron does): it just lights while he is in reach.
  xButton?.classList.toggle('is-lit', machineNear && hasXButton(level) && !ui.isOpen);
}
updateControls(progress.level); // right from the first frame

// The green chevron blinks like a metal detector: slowly far away, faster as he
// nears the machine (beaconPeriod in world/machine.ts), steady once in reach.
// `beaconPhase` counts blinks (a whole number is one blink).
let beaconPhase = 0;
function beaconLit(dt: number, distance: number): boolean {
  if (machineNear) return true;
  beaconPhase += dt / beaconPeriod(distance);
  return beaconPhase % 1 < 0.5;
}

/**
 * "North" for the compass. The terrain squares line up with the world's x and z
 * axes, and the starting camera (yaw 45) looks along their diagonal, so the world
 * axes run diagonally across the screen. Pure -z would therefore point up-right at
 * the start. Using the diagonal (-1, -1) instead makes north "up the screen" in the
 * starting view, which is also the way he walks when you press up.
 */
const NORTH = { x: -1, z: -1 };

/** Place the machine, switch on its solidity, and work out whether he is next to it. */
function updateMachine(dt: number): void {
  const size = world.size;
  const shown = machineAppears(highestLevel);
  // The nearest copy of the machine across the world's seam.
  const dx = wrapIndex(machineSite.column + 0.5 - hero.x + size / 2, size) - size / 2;
  const dz = wrapIndex(machineSite.row + 0.5 - hero.z + size / 2, size) - size / 2;
  const top = tileHeight(world.levelAtTile(machineSite.column, machineSite.row));
  machine.root.visible = shown && dx * dx + dz * dz < 30 * 30;
  machine.root.position.set(hero.x + dx, top, hero.z + dz);
  // Solid only once it is there, and never while he is standing on its tile.
  if (shown && !heroMap.active && Math.abs(dx) > 1 && Math.abs(dz) > 1) heroMap.active = true;
  machineNear =
    shown && machine.shown && dx * dx + dz * dz < MACHINE_REACH * MACHINE_REACH && Math.abs(hero.y - top) < 0.8;
  machine.setNear(machineNear);
  machine.update(dt);
  const level = progress.level;
  // The compass (round the top right button): "north" is the world diagonal (-1, -1), which
  // at the starting view is straight up the screen, i.e. diagonally across the terrain squares.
  // The screen heading of any world direction
  // depends on where the camera is (worldDirectionToHeading).
  const yaw = rig.currentYawDegrees;
  const machineChevron = hasMachineChevron(level) && shown && machine.shown && !ui.isOpen;
  compass.set({
    compass: hasCompass(level),
    north: worldDirectionToHeading(NORTH.x, NORTH.z, yaw),
    facing: hero.facing,
    machine: machineChevron ? worldDirectionToHeading(dx, dz, yaw) : null,
    machineLit: beaconLit(dt, Math.sqrt(dx * dx + dz * dz)),
  });
  updateControls(level);
  ui.setPrompt(machineNear && machineWorks(level) ? 'ready' : 'hidden');
}

function update(dt: number): void {
  elapsedSeconds += dt;
  rig.update(dt);
  hero.update(dt, ui.isOpen ? [] : input.heldDirections(), rig.currentYawDegrees);
  updateMachine(dt);

  // If he walked off one edge of the world and came back in at the other, his
  // coordinates just jumped by a world's width. Everything that remembers a
  // position must jump with him so that, on screen, nothing moves at all.
  if (hero.wrapShift.x !== 0 || hero.wrapShift.z !== 0) {
    rig.shiftFocus(hero.wrapShift.x, hero.wrapShift.z);
    chunks.shift(hero.wrapShift.x, hero.wrapShift.z);
  }

  collectNearby();
  touchGlitches();
  celebration.update(dt);
  secondsSinceSave += dt;
  if (secondsSinceSave > 5) {
    secondsSinceSave = 0;
    save();
  }

  rig.follow(dt, hero.x, hero.y, hero.z);
  chunks.update(hero.x, hero.z, elapsedSeconds); // build what came into range, drop what left
  // Slide the floor under him in whole tiles so the grid lines stay on tile edges.
  floor.position.set(Math.round(hero.x), 0, Math.round(hero.z));
  heroView.sync(hero, rig.currentYawDegrees, dt);
}

// `?fps` shows a small frames-per-second readout, to tell "it feels slow" from
// "it IS slow" when trying the game on a new device.
let showFps: ((dt: number) => void) | null = null;
if (params.has('fps')) {
  const readout = document.createElement('div');
  readout.style.cssText =
    'position:fixed;top:116px;left:14px;padding:2px 6px;font:12px monospace;color:#7fffd4;background:#000a;z-index:9;pointer-events:none';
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
    progress,
    glitches,
    celebration,
    audio,
    field,
    wardrobe,
    machine,
    machineSite,
    heroMap,
    ui,
    save,
    scene,
    switchTheme,
    get mode() {
      return mode;
    },
    clock,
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
