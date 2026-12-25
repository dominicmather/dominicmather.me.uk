// Colour themes.
//
// A "theme" is just a bundle of colours. Keeping them in one place means that
// the day/night themes planned for M5 only need to supply a second object of
// this same shape; no other code has to change.
//
// Three.js takes colours as hexadecimal numbers written 0xRRGGBB, where each
// pair of digits is red, green and blue from 00 (none) to ff (full).

export interface Theme {
  /**
   * Short machine name, used in the address (`?theme=day`), when remembering
   * the choice, and as the page's `data-theme` so the CSS can follow along.
   */
  readonly id: 'night' | 'day';
  /** Name shown to humans (and later, in a theme picker). */
  readonly name: string;
  /** The colour behind everything. */
  readonly background: number;
  /** The flat floor the world stands on. */
  readonly floor: number;
  /** The glowing grid lines drawn over the floor. */
  readonly gridLine: number;
  /** Outline colour for solid blocks: the "Tron" look. */
  readonly edge: number;
  /** Terrain surface colours. */
  readonly terrain: {
    /**
     * One colour per height level, lowest first. The terrain code uses
     * `levels[0]` for the lowest tiles and the last entry for the highest.
     */
    readonly levels: readonly number[];
  };
  /** The hero's colours. */
  readonly hero: {
    /** The body. Bright, so he stands out against every terrain colour. */
    readonly body: number;
    /** The whites of his eyes. */
    readonly eye: number;
    /** The pupils. */
    readonly pupil: number;
  };
  /** The glints that twinkle on the two special levels. */
  readonly sparkle: {
    /** Water ripples, on the lowest level: nearly white with a cool tint. */
    readonly water: number;
    /** Snow, the highest level: nearly white with a hint of ice blue. */
    readonly snow: number;
  };
  /** The collectible shapes (M6): one bright colour per kind, and how strongly they glow. */
  readonly collectible: {
    readonly tetrahedron: number;
    readonly cube: number;
    readonly octahedron: number;
    readonly dodecahedron: number;
    readonly icosahedron: number;
    /** 0 to 1: how much of each shape's colour it gives off as its own light. */
    readonly glow: number;
  };
  /** The friendly glitches (harmless setbacks): flickering blocks of this colour. */
  readonly glitch: number;
  /** The machine he spends bits at (M9): its cabinet, its glowing trim, and the floating gem. */
  readonly machine: { readonly body: number; readonly trim: number; readonly gem: number };
  /** Colour and strength of the two lights. */
  readonly ambient: { readonly colour: number; readonly intensity: number };
  readonly sun: { readonly colour: number; readonly intensity: number };
}

/** "Grid night": a dark world with glowing cyan lines. */
export const gridNight: Theme = {
  id: 'night',
  name: 'Grid night',
  background: 0x05070d,
  floor: 0x0a1220,
  gridLine: 0x1b6f86,
  edge: 0x00e5ff,
  terrain: {
    // Cool and dark in the valleys, warming to gold on the peaks, so height
    // reads at a glance even before you notice the shapes. Original values
    //levels: [0x0c3347, 0x0f5a6b, 0x178a79, 0x4fae62, 0xb3c24a, 0xe8b04a],
    levels: [
      0x0b3a63, 0x0d4967, 0x726b40, 0x707644, 0x728448, 0x209175,
      0x2c9a71, 0x3aa26b, 0x49ab64, 0x58b160, 0x66b75c, 0x74bb59,
      0x84be56, 0x94c053, 0xa7c14d, 0xbbc04f, 0xd0ba5e, 0xdfb668,
      0xd6b57d, 0xc7b495, 0xb9b1a4, 0xd2d0cd, 0xeaeae9, 0xffffff,
    ],
  },
  hero: { body: 0xff4d8d, eye: 0xffffff, pupil: 0x10131a },
  sparkle: { water: 0xd8f4ff, snow: 0xf2f8ff },
  collectible: {
    tetrahedron: 0xffd21f,
    cube: 0x39ff9a,
    octahedron: 0x2fd0ff,
    dodecahedron: 0xc77dff,
    icosahedron: 0xffffff,
    glow: 0.55,
  },
  glitch: 0xff4df0,
  machine: { body: 0x2b3a55, trim: 0x39d0ff, gem: 0xffd21f },
  ambient: { colour: 0xffffff, intensity: 0.45 },
  sun: { colour: 0xffffff, intensity: 1.2 },
};

/**
 * Build a smooth list of `count` colours from a few key colours.
 *
 * `stops` are [position, colour] pairs, positions counted from 0 to count - 1,
 * listed in order. Between two stops each of red, green and blue is blended in
 * a straight line (linear interpolation: "lerp"). Writing 24 colours by hand
 * is error-prone; writing 8 key colours and letting this fill in the rest is
 * easy to read and easy to tweak.
 */
export function colourRamp(stops: ReadonlyArray<readonly [number, number]>, count: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    // Find the pair of stops this position falls between.
    let upper = stops.findIndex(([position]) => position >= i);
    if (upper === -1) upper = stops.length - 1;
    const lower = Math.max(0, upper - 1);
    const [p0, c0] = stops[lower] as readonly [number, number];
    const [p1, c1] = stops[upper] as readonly [number, number];
    const t = p1 === p0 ? 0 : Math.min(1, Math.max(0, (i - p0) / (p1 - p0)));
    let colour = 0;
    for (const shift of [16, 8, 0]) {
      const a = (c0 >> shift) & 0xff;
      const b = (c1 >> shift) & 0xff;
      colour |= Math.round(a + (b - a) * t) << shift;
    }
    out.push(colour);
  }
  return out;
}

/**
 * "Toy-box day": a light, bright, friendly world. Pale sky, saturated plastic
 * colours and dark navy outlines (like a toy catalogue), instead of Tron's
 * glowing lines on black.
 */
export const toyBoxDay: Theme = {
  id: 'day',
  name: 'Toy-box day',
  background: 0xbfe8ff,
  floor: 0xe6f6ff,
  gridLine: 0x9fd0ea,
  edge: 0x23406b,
  terrain: {
    // Key colours, level by level (24 levels, 0 to 23): bright water, pale
    // shallows, sandy mud on the shore (levels 2 to 4), then a long run of
    // greens warming to yellow, orange rock, and ice-blue white snow. The top
    // is a touch blue rather than pure white so that white snow glints still
    // show against it.
    levels: colourRamp(
      [
        [0, 0x2a8fe6],
        [1, 0x58b4f0],
        [2, 0xe0c98f],
        [4, 0xcdb27c],
        [5, 0x7fd45a],
        [11, 0x4fc258],
        [15, 0xb6e04a],
        [18, 0xf2c14e],
        [20, 0xe39a5c],
        [21, 0xc8b8b0],
        [22, 0xd6e4f2],
        [23, 0xeaf3fb],
      ],
      24,
    ),
  },
  hero: { body: 0xff3d7f, eye: 0xffffff, pupil: 0x10131a },
  sparkle: { water: 0xffffff, snow: 0xffffff },
  collectible: {
    tetrahedron: 0xff8a00,
    cube: 0x00a86b,
    octahedron: 0x1e6fe0,
    dodecahedron: 0x8e2de2,
    icosahedron: 0xd81b60,
    glow: 0.25,
  },
  glitch: 0xb02cff,
  machine: { body: 0x6b7fd6, trim: 0xff8a00, gem: 0xffb300 },
  ambient: { colour: 0xffffff, intensity: 0.8 },
  sun: { colour: 0xfff1d6, intensity: 1.0 },
};

/** Every theme, in the order Select cycles through them. */
export const THEMES: readonly Theme[] = [gridNight, toyBoxDay];

/** The theme after `current` in the cycle, wrapping round to the first. */
export function nextTheme(current: Theme): Theme {
  const index = THEMES.indexOf(current);
  return THEMES[(index + 1) % THEMES.length] as Theme;
}

/** Look a theme up by its id, or undefined if there is no such theme. */
export function themeById(id: string | null | undefined): Theme | undefined {
  return THEMES.find((theme) => theme.id === id);
}
