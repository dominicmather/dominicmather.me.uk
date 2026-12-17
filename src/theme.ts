// Colour themes.
//
// A "theme" is just a bundle of colours. Keeping them in one place means that
// the day/night themes planned for M5 only need to supply a second object of
// this same shape; no other code has to change.
//
// Three.js takes colours as hexadecimal numbers written 0xRRGGBB, where each
// pair of digits is red, green and blue from 00 (none) to ff (full).

export interface Theme {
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
  /** Surface colours for blocks, so the scene is not one flat colour. */
  readonly blocks: {
    readonly centre: number;
    readonly pillars: readonly number[];
  };
  /** Colour and strength of the two lights. */
  readonly ambient: { readonly colour: number; readonly intensity: number };
  readonly sun: { readonly colour: number; readonly intensity: number };
}

/** "Grid night": a dark world with glowing cyan lines. */
export const gridNight: Theme = {
  name: 'Grid night',
  background: 0x05070d,
  floor: 0x0a1220,
  gridLine: 0x1b6f86,
  edge: 0x00e5ff,
  blocks: {
    centre: 0x0b3b4a,
    // Four different colours so you can tell the corners apart while turning.
    pillars: [0xb3265a, 0xd98a1f, 0x2e9e5b, 0x6a4fd6],
  },
  ambient: { colour: 0xffffff, intensity: 0.45 },
  sun: { colour: 0xffffff, intensity: 1.2 },
};

/** The theme currently in use. M5 will make this switchable. */
export const activeTheme: Theme = gridNight;
