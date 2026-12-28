// THE COMPASS (levels 7 and 8): three little chevrons (^) that orbit the round
// theme button in the top right corner, red nearest the button, then blue,
// then green outermost:
//   red   "north", the world diagonal that is straight up the screen at the
//         starting view: always the same way in the world, so it swings
//         round the button as the view turns
//   blue  the way he faces on the screen
//   green the way to the machine (level 8 and up); it blinks like a metal
//         detector, slowly when far and faster when near
//
// It is a fixed-position overlay that sits exactly where the Select button is
// (the round day / night button, now shown on computers as well as phones), so
// the chevrons ring it.
// They may stick out past the screen edge a little; that is accepted.
//
// Every chevron is drawn pointing UP from the centre and then turned by a
// SCREEN HEADING (degrees clockwise from up the screen, the same numbers the
// walking code uses). SVG's rotate() also runs clockwise, so it is one line.

/** What the chevrons show. Headings are screen degrees clockwise from up. */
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

export interface Compass {
  /** Update the chevrons (cheap: only moves three little shapes). */
  set(state: CompassState): void;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * One chevron: a "V" turned upside down (^) whose tip is `tip` units from the
 * centre (the drawing is 100 units across, so the button's edge is 50 out) and
 * whose arms sweep back `depth` units. Drawn twice: a wide dark copy underneath
 * so it stays readable over any terrain, and the coloured line on top.
 */
function makeChevron(
  className: string,
  tip: number,
  depth: number,
): { group: SVGGElement; turn(headingDegrees: number): void } {
  const group = document.createElementNS(SVG_NS, 'g');
  group.setAttribute('class', `compass-chevron ${className}`);
  group.setAttribute('visibility', 'hidden');
  const d = `M${-depth} ${-(tip - depth)} L0 ${-tip} L${depth} ${-(tip - depth)}`;
  for (const part of ['casing', 'line']) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('class', `compass-chevron-${part}`);
    path.setAttribute('d', d);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    group.append(path);
  }
  return {
    group,
    turn(heading): void {
      group.setAttribute('transform', `translate(50 50) rotate(${heading.toFixed(1)})`);
    },
  };
}

export function addCompass(parent: HTMLElement): Compass {
  const box = document.createElement('div');
  box.className = 'compass';
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('aria-hidden', 'true');
  // The button's own edge is 50 units out. Orbits sit just outside it, 12 units apart.
  // The legs are 1px (about 1.7 units on a 60px button) longer and the lines 1px
  // thinner than the first version; --edge in style.css is sized so the outermost
  // chevron (tip 85 units out) stays on screen.
  const north = makeChevron('compass-north', 61, 7.2);
  const facing = makeChevron('compass-facing', 73, 7.2);
  const machine = makeChevron('compass-machine', 85, 7.2);
  svg.append(north.group, facing.group, machine.group);
  box.append(svg);
  parent.appendChild(box);

  return {
    set(state): void {
      const show = state.compass ? 'visible' : 'hidden';
      north.group.setAttribute('visibility', show);
      facing.group.setAttribute('visibility', show);
      north.turn(state.north);
      facing.turn(state.facing);
      machine.group.setAttribute('visibility', state.machine === null ? 'hidden' : 'visible');
      if (state.machine !== null) machine.turn(state.machine);
      machine.group.setAttribute('opacity', state.machineLit ? '1' : '0.2');
    },
  };
}
