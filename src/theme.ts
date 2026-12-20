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
  ambient: { colour: 0xffffff, intensity: 0.45 },
  sun: { colour: 0xffffff, intensity: 1.2 },
};

/** The theme currently in use. M5 will make this switchable. */
export const activeTheme: Theme = gridNight;
