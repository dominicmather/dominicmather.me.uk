// The HUD ("heads-up display"): one circle in the top-left corner.
//
// Plain HTML laid over the canvas rather than something drawn in 3D: text is
// crisp at any size, free to style with CSS (so it follows the theme), and
// readable by screen readers.
//
// The circle holds his level number in large type, with the bits in his purse
// below it in smaller type, and a ring round the outside that fills clockwise
// as he nears the next level (a full turn completes the level). Gains give a
// small swell; setbacks a gentle dim (never red).

export interface HudState {
  readonly bits: number;
  readonly level: number;
  /** 0 to 1: progress to the next level. */
  readonly fraction: number;
}

/** What the compass chevrons show (level 7 and up). Headings are screen degrees clockwise from up. */
export interface CompassState {
  /** The compass exists at this level (red north chevron and blue facing chevron). */
  readonly compass: boolean;
  /** Which way world north points on the screen right now. */
  readonly north: number;
  /** Which way he faces on the screen. */
  readonly facing: number;
  /** The green machine chevron (level 8 and up): its heading, or null while it is hidden. */
  readonly machine: number | null;
  /** The green chevron is "lit" (blink on). Steady lit when he is in reach. */
  readonly machineLit: boolean;
}

export interface Hud {
  /** Update the compass chevrons (cheap: only moves three little shapes). */
  setCompass(state: CompassState): void;
  /** Show new numbers. `effect` plays a short animation: 'gain' swells, 'loss' dims softly. */
  set(state: HudState, effect?: 'gain' | 'loss' | 'level'): void;
}

/** Ring geometry (SVG units). The SVG is drawn 64 wide (CSS scales it up); the ring sits just outside the disc. */
const RING_RADIUS = 29;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * One chevron: a "V" turned upside down (^) whose tip is `tip` units from the
 * centre and whose arms sweep back `depth` units. Drawn twice: a wide dark
 * copy underneath so it stays readable over any terrain, and the coloured line on top.
 */
function makeChevron(
  className: string,
  tip: number,
  depth: number,
): { group: SVGGElement; turn(headingDegrees: number): void } {
  const group = document.createElementNS(SVG_NS, 'g');
  group.setAttribute('class', `hud-chevron ${className}`);
  const d = `M${-depth} ${-(tip - depth)} L0 ${-tip} L${depth} ${-(tip - depth)}`;
  for (const part of ['casing', 'line']) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('class', `hud-chevron-${part}`);
    path.setAttribute('d', d);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    group.append(path);
  }
  return {
    group,
    turn(heading): void {
      group.setAttribute('transform', `translate(32 32) rotate(${heading.toFixed(1)})`);
    },
  };
}

export function addHud(parent: HTMLElement): Hud {
  const box = document.createElement('div');
  box.className = 'hud';
  box.setAttribute('role', 'status');
  box.setAttribute('aria-label', 'Bits collected and level');

  // The level: a disc with the number, and an SVG ring round it. A circle's
  // outline can be drawn as a dash pattern: "stroke-dasharray" says how long
  // the visible dash is, and "stroke-dashoffset" slides the pattern along. One
  // dash as long as the whole circle, offset by the part NOT yet filled,
  // draws exactly the filled part of the ring.
  const ring = document.createElement('div');
  ring.className = 'hud-ring';
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 64 64');
  svg.setAttribute('aria-hidden', 'true');
  const makeCircle = (className: string): SVGCircleElement => {
    const circle = document.createElementNS(SVG_NS, 'circle');
    circle.setAttribute('class', className);
    circle.setAttribute('cx', '32');
    circle.setAttribute('cy', '32');
    circle.setAttribute('r', String(RING_RADIUS));
    return circle;
  };
  const track = makeCircle('hud-ring-track');
  const fill = makeCircle('hud-ring-fill');
  fill.setAttribute('stroke-dasharray', String(RING_LENGTH));
  svg.append(track, fill);
  const disc = document.createElement('div');
  disc.className = 'hud-disc';
  const level = document.createElement('div');
  level.className = 'hud-level';
  // The purse: a small diamond and the bits, under the level number.
  const purse = document.createElement('div');
  purse.className = 'hud-purse';
  const icon = document.createElement('span');
  icon.className = 'hud-icon';
  icon.textContent = '◆';
  icon.setAttribute('aria-hidden', 'true');
  const value = document.createElement('span');
  value.className = 'hud-value';
  purse.append(icon, value);
  disc.append(level, purse);

  // The compass chevrons are drawn in their own SVG laid over the ring, in the
  // same 64 unit box, and may stick out past it (overflow: visible in CSS).
  // Each chevron is drawn pointing UP at the centre's top and then rotated by
  // its heading (SVG rotate() runs clockwise, like our headings).
  const compass = document.createElementNS(SVG_NS, 'svg');
  compass.setAttribute('class', 'hud-compass');
  compass.setAttribute('viewBox', '0 0 64 64');
  compass.setAttribute('aria-hidden', 'true');
  // All three orbit OUTSIDE the yellow ring (its outer edge is 31.5 units out):
  // red nearest, then blue, then green outermost, 5 units apart.
  const north = makeChevron('hud-chevron-north', 36, 3.5);
  const facing = makeChevron('hud-chevron-facing', 41, 3.5);
  const machine = makeChevron('hud-chevron-machine', 46, 3.5);
  compass.append(north.group, facing.group, machine.group);
  for (const chevron of [north, facing, machine]) chevron.group.setAttribute('visibility', 'hidden');
  ring.append(svg, disc, compass);

  box.append(ring);
  parent.appendChild(box);

  const effects = ['hud-fx-gain', 'hud-fx-loss', 'hud-fx-level'];

  return {
    setCompass(state): void {
      // Make room for the orbits at the screen edge (see .hud.has-compass in style.css).
      box.classList.toggle('has-compass', state.compass);
      north.group.setAttribute('visibility', state.compass ? 'visible' : 'hidden');
      facing.group.setAttribute('visibility', state.compass ? 'visible' : 'hidden');
      north.turn(state.north);
      facing.turn(state.facing);
      machine.group.setAttribute('visibility', state.machine === null ? 'hidden' : 'visible');
      if (state.machine !== null) machine.turn(state.machine);
      machine.group.setAttribute('opacity', state.machineLit ? '1' : '0.2');
    },
    set(state, effect): void {
      value.textContent = String(state.bits);
      level.textContent = `L${state.level}`;
      ring.setAttribute('aria-label', `Level ${state.level}, ${state.bits} bits`);
      const fraction = Math.min(1, Math.max(0, state.fraction));
      fill.setAttribute('stroke-dashoffset', String(RING_LENGTH * (1 - fraction)));
      if (!effect) return;
      // Restart the CSS animation: remove the classes, force a reflow, add one back.
      box.classList.remove(...effects);
      void box.offsetWidth;
      box.classList.add(`hud-fx-${effect}`);
    },
  };
}
