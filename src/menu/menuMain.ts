// THE START MENU (the site's home page).
//
// A short list of versions of the game. Up and down choose, right starts.
// It deliberately has the same starting controls as the game itself: the four
// walking buttons (or W A S D / arrow keys), the level circle, and the day /
// night and sound buttons, so nothing here is new to learn.
//
//   up / down  : move the highlight between versions  (W S, arrow keys, pad)
//   right      : start the highlighted version        (D, arrow key, pad)
//   Enter      : also starts it (tapping the highlighted version does too)
//   day / night: Select (Shift) or the half-moon button
//   M          : sound on / off
//
// V1.0 is the game that lives in the ./v1/ folder. V2.0 is a placeholder: starting
// it just pauses for a moment and does nothing.

import '../style.css';

import { AudioEngine } from '../audio/engine.ts';
import { addSoundButton } from '../audio/soundButton.ts';
import { addHud } from '../hud.ts';
import { Input } from '../input/input.ts';
import { addTouchButtons } from '../input/touchButtons.ts';
import { nextMode, themeForMode, type ThemeMode } from '../themeMode.ts';
import { browserStore, chooseInitialMode, rememberMode } from '../themeStore.ts';
import { VERSIONS, moveSelection } from './versions.ts';

/** How long V2.0 "does nothing" for, in milliseconds. */
const PLACEHOLDER_PAUSE_MS = 1400;

const container = document.querySelector<HTMLElement>('#app');
if (!container) throw new Error('index.html needs a <div id="app">');

// --- Theme: the same night / day choice the game uses (it is remembered in the
// same place, so picking day here means the game opens in day too). -------------
const store = browserStore();
// The menu is separate from any one version, so it shows a fixed, empty meter
// (L0, 0 bits) and offers only the basic day/night choice. Saves belong to each
// version's own site and are not read here.
const MENU_LEVEL = 0;
const MENU_BITS = 0;
const params = new URLSearchParams(window.location.search);
let mode: ThemeMode = chooseInitialMode(params.get('theme'), store, false);
const applyMode = (): void => {
  const theme = themeForMode(mode, new Date());
  document.documentElement.dataset.theme = theme.id;
  document.documentElement.dataset.mode = mode;
  audio.setMood(theme.id === 'day' ? 'day' : 'night');
};

// --- Sound: wakes on the first tap or key press (browser rules), as in the game.
const audio = new AudioEngine(store, 1, 'night');
for (const kind of ['pointerdown', 'keydown'] as const) {
  window.addEventListener(kind, () => audio.unlock(), { capture: true });
}
document.addEventListener('visibilitychange', () => audio.setHidden(document.visibilityState === 'hidden'));
applyMode();

// --- The list ------------------------------------------------------------------
const menu = document.createElement('div');
menu.className = 'menu';
const title = document.createElement('h1');
title.className = 'menu-title';
title.textContent = 'Dominic Mather';
const list = document.createElement('ul');
list.className = 'menu-list';
list.setAttribute('role', 'listbox');
list.setAttribute('aria-label', 'Versions');
menu.append(title, list);
container.append(menu);

let selected = 0;
let waiting = false; // true while V2.0 is "doing nothing", so keys are ignored

const items = VERSIONS.map((version, index) => {
  const item = document.createElement('li');
  item.className = 'menu-item';
  item.setAttribute('role', 'option');
  const marker = document.createElement('span');
  marker.className = 'menu-marker';
  marker.setAttribute('aria-hidden', 'true');
  marker.textContent = '\u25B6';
  const label = document.createElement('span');
  label.className = 'menu-label';
  label.textContent = version.label;
  item.append(marker, label);
  // Tapping or clicking: choose it, and start it if it was already chosen.
  item.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    if (waiting) return;
    if (selected === index) start();
    else choose(index);
  });
  list.append(item);
  return item;
});

function show(): void {
  items.forEach((item, index) => {
    item.classList.toggle('is-selected', index === selected);
    item.setAttribute('aria-selected', String(index === selected));
  });
}

function choose(index: number): void {
  if (index === selected) return;
  selected = index;
  show();
  audio.play([selected === 0 ? 72 : 76], { step: 0.05, length: 0.2, gain: 0.3 });
}

/** Start the highlighted version: go to its page, or (V2.0) just pause for a moment. */
function start(): void {
  const version = VERSIONS[selected];
  const item = items[selected];
  if (!version || !item || waiting) return;
  audio.play([72, 79, 84], { step: 0.06, length: 0.3, gain: 0.35 });
  if (version.url !== null) {
    // A short pause lets the start chime be heard before the page changes.
    window.setTimeout(() => window.location.assign(version.url as string), 180);
    return;
  }
  waiting = true;
  item.classList.add('is-waiting');
  window.setTimeout(() => {
    item.classList.remove('is-waiting');
    waiting = false;
  }, PLACEHOLDER_PAUSE_MS);
}

// --- Controls ------------------------------------------------------------------
const input = new Input();
input.onDirectionPress((direction) => {
  if (waiting) return;
  if (direction === 'up') choose(moveSelection(selected, -1, VERSIONS.length));
  else if (direction === 'down') choose(moveSelection(selected, 1, VERSIONS.length));
  else if (direction === 'right') start();
});
input.on('Start', start);
input.on('Select', () => {
  audio.play([76, 69], { step: 0.08, length: 0.25, gain: 0.3 });
  mode = nextMode(mode, MENU_LEVEL);
  rememberMode(mode, store);
  applyMode();
});
addTouchButtons(document.body, input, { menu: true });
addSoundButton(document.body, audio);
addHud(document.body).set({ bits: MENU_BITS, level: MENU_LEVEL, fraction: 0 });
show();
