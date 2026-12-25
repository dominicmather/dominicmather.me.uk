// CUSTOMISING: the rules of the machine, with no graphics in sight.
//
// From level 9 he can spend bits at a machine in the world to change how his
// body looks (see docs/design-brief.md, "Spending"):
//
//   level 8      the machine appears, but he is too short to work it
//   level 9      colours and gradients, for his head and body
//   level 10     the same for all five parts (head, body, shoulders, hands,
//                legs), and he can change the SHAPE of each part too
//   level 11     free play: everything stays open
//
// THE SPENDING RULES (the kind ones):
//   * one purse: the same bits that make his level, so spending LOWERS his
//     bits, but
//   * he can never spend more than HALF of what he holds, and
//   * never so much that he would fall below his current level's drop line
//     (so buying something can never cost him a level).
//   * things are UNLOCKED, not rented: pay for a colour once and he can put it
//     on any part, any time, for free. Taking a colour off (back to the theme's
//     own colour) is always free.
//   * his look is never taken away, even when a setback drops him to level 8
//     (where he is a plain sphere again); it comes back when he regrows.
//
// Everything here is plain data and small functions, so it is unit tested
// without a browser (customise.test.ts). heroMesh.ts draws the result and
// customiseUi.ts is the panel.

import { LEVEL_DROP_BITS } from './levels.ts';

// --- The parts of the body ---------------------------------------------------

export type PartId = 'head' | 'body' | 'shoulders' | 'hands' | 'legs';

/** All parts, in the order the panel shows them. */
export const PART_IDS: readonly PartId[] = ['head', 'body', 'shoulders', 'hands', 'legs'];

/** The parts that exist at level 9 (the spinning-head figure has only two). */
const LEVEL_9_PARTS: readonly PartId[] = ['head', 'body'];

/** The parts he can customise at a level (none before level 9). */
export function partsForLevel(level: number): readonly PartId[] {
  if (level >= 10) return PART_IDS;
  if (level >= 9) return LEVEL_9_PARTS;
  return [];
}

// --- The things he can buy ---------------------------------------------------

/** A plain colour. */
export interface ColourOption {
  readonly kind: 'colour';
  readonly id: string;
  readonly hex: string;
  readonly cost: number;
}

/** A fade from one colour (at the top of the part) to another (at the bottom). */
export interface GradientOption {
  readonly kind: 'gradient';
  readonly id: string;
  readonly top: string;
  readonly bottom: string;
  readonly cost: number;
}

export type ShapeId = 'cube' | 'sphere' | 'octahedron' | 'dodecahedron' | 'icosahedron';

/** A shape a part can take (level 10 and up). */
export interface ShapeOption {
  readonly kind: 'shape';
  readonly id: ShapeId;
  readonly cost: number;
}

export type FillOption = ColourOption | GradientOption;

/** Prices, in bits. A first guess to tune in play (thresholds are in the hundreds). */
export const COLOUR_COST = 30;
export const GRADIENT_COST = 60;
export const SHAPE_COST = 90;

export const COLOURS: readonly ColourOption[] = [
  { kind: 'colour', id: 'cherry', hex: '#ff4d6d', cost: COLOUR_COST },
  { kind: 'colour', id: 'tangerine', hex: '#ff9f1c', cost: COLOUR_COST },
  { kind: 'colour', id: 'lemon', hex: '#ffd21f', cost: COLOUR_COST },
  { kind: 'colour', id: 'lime', hex: '#7bd44a', cost: COLOUR_COST },
  { kind: 'colour', id: 'aqua', hex: '#19c8c0', cost: COLOUR_COST },
  { kind: 'colour', id: 'sky', hex: '#3d8bff', cost: COLOUR_COST },
  { kind: 'colour', id: 'grape', hex: '#8f5bff', cost: COLOUR_COST },
  { kind: 'colour', id: 'snow', hex: '#f2efe6', cost: COLOUR_COST },
];

export const GRADIENTS: readonly GradientOption[] = [
  { kind: 'gradient', id: 'sunset', top: '#ffd21f', bottom: '#ff4d6d', cost: GRADIENT_COST },
  { kind: 'gradient', id: 'ocean', top: '#19c8c0', bottom: '#3d8bff', cost: GRADIENT_COST },
  { kind: 'gradient', id: 'meadow', top: '#ffd21f', bottom: '#7bd44a', cost: GRADIENT_COST },
  { kind: 'gradient', id: 'candy', top: '#ff4d6d', bottom: '#8f5bff', cost: GRADIENT_COST },
  { kind: 'gradient', id: 'aurora', top: '#19c8c0', bottom: '#8f5bff', cost: GRADIENT_COST },
  { kind: 'gradient', id: 'ember', top: '#ff9f1c', bottom: '#ff4d6d', cost: GRADIENT_COST },
];

export const SHAPES: readonly ShapeOption[] = [
  { kind: 'shape', id: 'cube', cost: SHAPE_COST },
  { kind: 'shape', id: 'sphere', cost: SHAPE_COST },
  { kind: 'shape', id: 'octahedron', cost: SHAPE_COST },
  { kind: 'shape', id: 'dodecahedron', cost: SHAPE_COST },
  { kind: 'shape', id: 'icosahedron', cost: SHAPE_COST },
];

/** Look an option up by id (colour, gradient or shape), or undefined for an unknown id. */
export function optionById(id: string): ColourOption | GradientOption | ShapeOption | undefined {
  return COLOURS.find((o) => o.id === id) ?? GRADIENTS.find((o) => o.id === id) ?? SHAPES.find((o) => o.id === id);
}

/** Look up a colour or gradient (not a shape). */
export function fillById(id: string): FillOption | undefined {
  return COLOURS.find((o) => o.id === id) ?? GRADIENTS.find((o) => o.id === id);
}

/** The shape each part has until he changes it (what the level 10 figure is built from). */
export const DEFAULT_SHAPES: Readonly<Record<PartId, ShapeId>> = {
  head: 'sphere',
  body: 'icosahedron',
  shoulders: 'octahedron',
  hands: 'cube',
  legs: 'cube',
};

// --- His look ------------------------------------------------------------------

/**
 * How he looks: for each part, the id of a colour or gradient (or null: the
 * theme's own colour), and its shape.
 */
export interface Look {
  readonly fills: Readonly<Record<PartId, string | null>>;
  readonly shapes: Readonly<Record<PartId, ShapeId>>;
}

export function defaultLook(): Look {
  return {
    fills: { head: null, body: null, shoulders: null, hands: null, legs: null },
    shapes: { ...DEFAULT_SHAPES },
  };
}

/**
 * Clean up a look read from a save. Unknown parts or ids (from a newer or
 * older version of the game, or hand-edited) quietly become the defaults, so
 * a stale save can never break the game or lose the rest of the save.
 */
export function sanitiseLook(raw: unknown): Look {
  const look = defaultLook();
  if (typeof raw !== 'object' || raw === null) return look;
  const { fills, shapes } = raw as { fills?: unknown; shapes?: unknown };
  const cleanFills: Record<PartId, string | null> = { ...look.fills };
  const cleanShapes: Record<PartId, ShapeId> = { ...look.shapes };
  for (const part of PART_IDS) {
    const fill = typeof fills === 'object' && fills !== null ? (fills as Record<string, unknown>)[part] : undefined;
    if (typeof fill === 'string' && fillById(fill)) cleanFills[part] = fill;
    const shape = typeof shapes === 'object' && shapes !== null ? (shapes as Record<string, unknown>)[part] : undefined;
    if (typeof shape === 'string' && SHAPES.some((s) => s.id === shape)) cleanShapes[part] = shape as ShapeId;
  }
  return { fills: cleanFills, shapes: cleanShapes };
}

/** Clean up a list of owned ids from a save: known ids only, no repeats. */
export function sanitiseOwned(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter((id): id is string => typeof id === 'string' && optionById(id) !== undefined))];
}

// --- The rules -------------------------------------------------------------------

/** The machine shows up once he has reached level 8 (and stays, even if he drops). */
export function machineAppears(highestLevel: number): boolean {
  return highestLevel >= 8;
}

/** He is tall enough to operate it from level 9. */
export function machineWorks(level: number): boolean {
  return level >= 9;
}

/** Are shape changes open yet? (Level 10 and up.) */
export function shapesOpen(level: number): boolean {
  return level >= 10;
}

/**
 * The most bits he may spend right now: half of what he holds, and never so
 * much that he would fall below this level's drop line.
 */
export function spendLimit(bits: number, level: number): number {
  const dropLine = LEVEL_DROP_BITS[level] ?? 0;
  return Math.max(0, Math.min(Math.floor(bits / 2), bits - dropLine));
}

/** What the wardrobe says when he tries something. */
export type BuyResult =
  | { readonly ok: true; readonly cost: number }
  | { readonly ok: false; readonly reason: 'too-short' | 'locked' | 'too-dear' | 'unknown-part' };

export class Wardrobe {
  private owned = new Set<string>();
  private current: Look = defaultLook();

  /** Start from saved data (both are cleaned first). */
  restore(look: unknown, owned: unknown): void {
    this.current = sanitiseLook(look);
    this.owned = new Set(sanitiseOwned(owned));
  }

  get look(): Look {
    return this.current;
  }

  ownedIds(): string[] {
    return [...this.owned];
  }

  /** Is it his already (bought), or free (the part's own default shape)? */
  isUnlocked(id: string, part?: PartId): boolean {
    if (this.owned.has(id)) return true;
    const shape = SHAPES.find((s) => s.id === id);
    return shape !== undefined && part !== undefined && DEFAULT_SHAPES[part] === shape.id;
  }

  /** Is this option available at his level at all (before any question of price)? */
  isOpen(id: string, level: number): boolean {
    const option = optionById(id);
    if (!option || !machineWorks(level)) return false;
    return option.kind === 'shape' ? shapesOpen(level) : true;
  }

  /**
   * Choose `id` for `part`. If it is not unlocked yet, it is bought first, if
   * he can afford it under the spending rules. A colour or gradient id of
   * `null` means "the theme's own colour", which is always free.
   * Returns what happened; the caller takes `cost` from the purse.
   */
  choose(part: PartId, id: string | null, bits: number, level: number): BuyResult {
    if (!machineWorks(level)) return { ok: false, reason: 'too-short' };
    if (!partsForLevel(level).includes(part)) return { ok: false, reason: 'unknown-part' };
    if (id === null) {
      this.current = { ...this.current, fills: { ...this.current.fills, [part]: null } };
      return { ok: true, cost: 0 };
    }
    const option = optionById(id);
    if (!option || !this.isOpen(id, level)) return { ok: false, reason: 'locked' };
    let cost = 0;
    if (!this.isUnlocked(id, part)) {
      cost = option.cost;
      if (cost > spendLimit(bits, level)) return { ok: false, reason: 'too-dear' };
      this.owned.add(id);
    }
    this.current =
      option.kind === 'shape'
        ? { ...this.current, shapes: { ...this.current.shapes, [part]: option.id } }
        : { ...this.current, fills: { ...this.current.fills, [part]: option.id } };
    return { ok: true, cost };
  }
}
