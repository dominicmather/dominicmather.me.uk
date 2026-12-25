// THE CUSTOMISE PANEL (M9): what appears when he uses the machine.
//
// A card at the bottom of the screen (the world shifts up so he stays in
// view above it) with:
//   * a row of his body parts to pick from,
//   * colours and gradients to put on the chosen part,
//   * from level 10, shapes for it,
//   * a big tick to finish.
// Tap something you own to wear it; tap something you do not own and, if you
// can afford it (customise.ts has the rules), it is bought and worn. What is
// not affordable simply looks faded and gives a little shake. There are no
// error messages, no red, and nothing to lose.
//
// This file only draws and listens. The rules live in customise.ts, and what
// a purchase DOES (take bits, redraw him, save) is decided by `choose`, which
// main.ts passes in. That split keeps the panel dumb and the rules testable.
//
// It also owns the little prompt at the top of the screen ("X" and what it
// will do) that shows when he is standing by the machine.

import {
  COLOURS,
  GRADIENTS,
  PART_IDS,
  SHAPES,
  fillById,
  machineWorks,
  partsForLevel,
  shapesOpen,
  spendLimit,
  type BuyResult,
  type PartId,
  type ShapeId,
  type Wardrobe,
} from './customise.ts';

export interface CustomiseUiDeps {
  readonly wardrobe: Wardrobe;
  readonly bits: () => number;
  readonly level: () => number;
  /** Try to wear `id` on `part` (null = theme colour). Buys it first if needed. */
  readonly choose: (part: PartId, id: string | null) => BuyResult;
  /** Called after the panel opens or closes, so the game can pause and move the camera. */
  readonly onToggle: (open: boolean) => void;
}

export interface CustomiseUi {
  readonly isOpen: boolean;
  open(): void;
  close(): void;
  /** Redraw (his bits or level changed while it is open). */
  refresh(): void;
  /** The top-of-screen hint: nothing, ready to use (level 9+), or "needs level 9". */
  setPrompt(state: 'hidden' | 'ready' | 'short'): void;
}

const PART_LABELS: Readonly<Record<PartId, string>> = {
  head: 'Head',
  body: 'Body',
  shoulders: 'Shoulders',
  hands: 'Hands',
  legs: 'Legs',
};

/** Tiny outline pictures of the five shapes, as SVG point lists on a 100 x 100 square. */
const SHAPE_POINTS: Readonly<Record<ShapeId, string>> = {
  cube: '50,8 90,29 90,71 50,92 10,71 10,29',
  sphere: '', // drawn as a circle
  octahedron: '50,6 92,50 50,94 8,50',
  dodecahedron: '50,6 94,38 77,90 23,90 6,38',
  icosahedron: '50,8 94,88 6,88',
};

function shapeIcon(shape: ShapeId): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('aria-hidden', 'true');
  const outline = document.createElementNS(NS, shape === 'sphere' ? 'circle' : 'polygon');
  if (shape === 'sphere') {
    outline.setAttribute('cx', '50');
    outline.setAttribute('cy', '50');
    outline.setAttribute('r', '40');
  } else {
    outline.setAttribute('points', SHAPE_POINTS[shape]);
  }
  outline.setAttribute('fill', 'currentColor');
  outline.setAttribute('fill-opacity', '0.25');
  outline.setAttribute('stroke', 'currentColor');
  outline.setAttribute('stroke-width', '7');
  outline.setAttribute('stroke-linejoin', 'round');
  svg.append(outline);
  return svg;
}

/** The CSS `background` that shows a colour or gradient id. */
function fillCss(id: string | null): string {
  const fill = id ? fillById(id) : undefined;
  if (!fill) return 'var(--button-fill)';
  return fill.kind === 'colour' ? fill.hex : `linear-gradient(to bottom, ${fill.top}, ${fill.bottom})`;
}

export function addCustomiseUi(parent: HTMLElement, deps: CustomiseUiDeps): CustomiseUi {
  const panel = document.createElement('div');
  panel.className = 'cust';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Customise');
  parent.appendChild(panel);

  const prompt = document.createElement('div');
  prompt.className = 'machine-prompt';
  prompt.hidden = true;
  parent.appendChild(prompt);

  let open = false;
  let part: PartId = 'body';

  /** Wear `id`; shake the button if it cannot be had, pop it if it can. */
  const pick = (button: HTMLButtonElement, id: string | null): void => {
    const result = deps.choose(part, id);
    if (!result.ok) {
      button.classList.remove('cust-shake');
      void button.offsetWidth; // restart the animation if it is already running
      button.classList.add('cust-shake');
      return;
    }
    render();
    // After the redraw the old button is gone, so find the new one to pop.
    const fresh = panel.querySelector<HTMLButtonElement>(`[data-id="${id ?? 'none'}"]`);
    fresh?.classList.add('cust-pop');
  };

  const swatch = (id: string | null, shape: ShapeId | null): HTMLButtonElement => {
    const level = deps.level();
    const wardrobe = deps.wardrobe;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cust-swatch';
    button.dataset.id = id ?? 'none';
    button.setAttribute('aria-label', id ?? 'Theme colour');
    const look = wardrobe.look;
    const current = shape ? look.shapes[part] === shape : look.fills[part] === id;
    if (current) button.classList.add('is-current');
    if (shape) {
      button.classList.add('cust-shape');
      button.append(shapeIcon(shape));
    } else if (id === null) {
      button.classList.add('cust-default');
      button.textContent = '\u21BA'; // an anticlockwise arrow: "back to normal"
    } else {
      button.style.background = fillCss(id);
    }
    if (id !== null) {
      const unlocked = wardrobe.isUnlocked(id, part);
      if (!unlocked) {
        const option = [...COLOURS, ...GRADIENTS, ...SHAPES].find((o) => o.id === id);
        const cost = option?.cost ?? 0;
        const badge = document.createElement('span');
        badge.className = 'cust-cost';
        badge.textContent = `\u25C6${cost}`;
        button.append(badge);
        if (cost > spendLimit(deps.bits(), level)) button.classList.add('is-faded');
      }
    }
    button.addEventListener('click', () => pick(button, id));
    return button;
  };

  const row = (className: string, items: HTMLElement[]): HTMLElement => {
    const element = document.createElement('div');
    element.className = `cust-row ${className}`;
    element.append(...items);
    return element;
  };

  function render(): void {
    const level = deps.level();
    const parts = partsForLevel(level);
    if (!parts.includes(part)) part = parts[0] ?? 'body';
    panel.replaceChildren();

    const partButtons = PART_IDS.filter((p) => parts.includes(p)).map((p) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'cust-part';
      button.setAttribute('aria-pressed', String(p === part));
      const dot = document.createElement('span');
      dot.className = 'cust-dot';
      dot.style.background = fillCss(deps.wardrobe.look.fills[p]);
      button.append(dot, document.createTextNode(PART_LABELS[p]));
      button.addEventListener('click', () => {
        part = p;
        render();
      });
      return button;
    });
    const done = document.createElement('button');
    done.type = 'button';
    done.className = 'cust-done';
    done.setAttribute('aria-label', 'Done');
    done.textContent = '\u2713';
    done.addEventListener('click', () => api.close());
    // The tick sits at the end of the parts row so it is never pushed off the bottom.
    panel.append(row('cust-parts', [...partButtons, done]));

    panel.append(row('cust-colours', [swatch(null, null), ...COLOURS.map((c) => swatch(c.id, null))]));
    panel.append(row('cust-gradients', GRADIENTS.map((g) => swatch(g.id, null))));
    if (shapesOpen(level)) panel.append(row('cust-shapes', SHAPES.map((s) => swatch(s.id, s.id))));

  }

  const api: CustomiseUi = {
    get isOpen() {
      return open;
    },
    open() {
      if (open || !machineWorks(deps.level())) return;
      open = true;
      render();
      panel.hidden = false;
      prompt.hidden = true;
      deps.onToggle(true);
    },
    close() {
      if (!open) return;
      open = false;
      panel.hidden = true;
      deps.onToggle(false);
    },
    refresh() {
      if (open) render();
    },
    setPrompt(state) {
      if (open || state === 'hidden') {
        prompt.hidden = true;
        return;
      }
      if (prompt.dataset.state !== state || prompt.hidden) {
        prompt.dataset.state = state;
        prompt.replaceChildren();
        const key = document.createElement('span');
        key.className = 'machine-key';
        key.textContent = 'X';
        const label = document.createElement('span');
        label.className = 'machine-label';
        label.textContent = state === 'ready' ? '\u25C6' : 'L9';
        prompt.append(key, label);
      }
      prompt.hidden = false;
    },
  };

  window.addEventListener('keydown', (event) => {
    if (open && event.code === 'Escape') api.close();
  });
  return api;
}
