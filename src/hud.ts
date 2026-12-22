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

export interface Hud {
  /** Show new numbers. `effect` plays a short animation: 'gain' swells, 'loss' dims softly. */
  set(state: HudState, effect?: 'gain' | 'loss' | 'level'): void;
}

/** Ring geometry (SVG units). The SVG is drawn 64 wide (CSS scales it up); the ring sits just outside the disc. */
const RING_RADIUS = 29;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

const SVG_NS = 'http://www.w3.org/2000/svg';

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
  ring.append(svg, disc);

  box.append(ring);
  parent.appendChild(box);

  const effects = ['hud-fx-gain', 'hud-fx-loss', 'hud-fx-level'];

  return {
    set(state, effect): void {
      value.textContent = String(state.bits);
      level.textContent = String(state.level);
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
