// NOTE MATHS AND TUNES (M10). No sound is made here: this file only decides
// WHICH notes to play and WHEN. Keeping the decisions apart from the speakers
// means we can unit test them (a test cannot listen, but it can check numbers).
//
// Background for a backend developer: music is just numbers.
//   * A note is a MIDI number. 60 is middle C, and each +1 is one semitone
//     (the next key on a piano, black or white).
//   * Frequency doubles every 12 semitones (an octave). A4 (MIDI 69) is 440 Hz,
//     so hz = 440 * 2 ^ ((midi - 69) / 12).
//   * A PENTATONIC scale uses only five notes per octave (a piano's black
//     keys are one). Any mix of them sounds pleasant together, which is why it
//     is perfect for music that is made up as it goes, and for a small child:
//     there are no wrong notes.

/** Frequency in hertz of a MIDI note number. */
export function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Semitone offsets of the major pentatonic scale within one octave. */
export const PENTATONIC: readonly number[] = [0, 2, 4, 7, 9];

/**
 * The MIDI note at `degree` steps up the pentatonic scale from `root`.
 * Degree 0 is the root, 5 is the root an octave up, -1 is the top note of the
 * octave below.
 */
export function scaleNote(root: number, degree: number): number {
  const octave = Math.floor(degree / PENTATONIC.length);
  const step = degree - octave * PENTATONIC.length; // always 0..4, even for negatives
  return root + octave * 12 + (PENTATONIC[step] ?? 0);
}

/** MIDI number of middle C. */
export const MIDDLE_C = 60;

/**
 * The chime for picking up a solid: the bigger the solid, the longer the little
 * run of rising notes (a tetrahedron's 4 faces give 2 notes, an icosahedron's
 * 20 faces give 6).
 */
export function collectChime(faces: number): number[] {
  const count = Math.min(6, 1 + Math.ceil(Math.max(faces, 1) / 4));
  return Array.from({ length: count }, (_, i) => scaleNote(MIDDLE_C + 12, i));
}

/** The rising fanfare for reaching a level: longer and higher as the level grows. */
export function levelUpTune(level: number): number[] {
  const count = Math.min(7, 3 + Math.floor(level / 3));
  const root = MIDDLE_C + Math.min(level, 12) - 1;
  return Array.from({ length: count }, (_, i) => scaleNote(root, i));
}

/** A soft falling sigh for a setback: three gentle notes going down. Never harsh. */
export function levelDownTune(): number[] {
  return [scaleNote(MIDDLE_C + 12, 2), scaleNote(MIDDLE_C + 12, 0), scaleNote(MIDDLE_C, 3)];
}

/** The sparkle for buying something at the machine. */
export function buyTune(): number[] {
  return [0, 2, 4, 6, 8].map((d) => scaleNote(MIDDLE_C + 12, d));
}

/** One note of the background music. */
export interface MusicNote {
  readonly midi: number;
  /** How long to wait before the next note, in beats. */
  readonly beats: number;
  /** How long it sounds, in beats (can run past `beats` so notes overlap and ring). */
  readonly length: number;
  /** True for a low, long drone note that anchors the harmony. */
  readonly drone: boolean;
}

export type MusicMood = 'night' | 'day';

/** A tiny seeded random number generator (mulberry32): same seed, same tune. */
export function makeRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Makes up an endless, gentle tune one note at a time: a "random walk" on the
 * pentatonic scale (each note is a step or two from the last, so it drifts
 * like a melody instead of jumping about), with rests, and a low drone note
 * now and then. Night is lower and slower; day is higher and a little busier.
 * Seeded, so the same seed always makes the same tune (and tests can rely on it).
 */
export class MusicComposer {
  private readonly random: () => number;
  private degree = 4;
  private count = 0;
  mood: MusicMood;

  constructor(seed: number, mood: MusicMood) {
    this.random = makeRandom(seed);
    this.mood = mood;
  }

  /** Beats per minute for the current mood. */
  get tempo(): number {
    return this.mood === 'night' ? 62 : 84;
  }

  next(): MusicNote {
    this.count++;
    const root = this.mood === 'night' ? MIDDLE_C - 5 : MIDDLE_C; // G3 at night, C4 by day
    // Every 8th note (so not the very first) is the drone: the root one octave down, long and quiet.
    if (this.count % 8 === 0) {
      return { midi: scaleNote(root, -5), beats: 4, length: 8, drone: true };
    }
    // Random walk: mostly one step, sometimes two, sometimes stay; kept within two octaves.
    const r = this.random();
    const move = r < 0.3 ? -1 : r < 0.6 ? 1 : r < 0.72 ? -2 : r < 0.84 ? 2 : 0;
    this.degree = Math.min(9, Math.max(0, this.degree + move));
    const beats = [1, 1, 2, 2, 3][Math.floor(this.random() * 5)] ?? 1;
    // Sometimes the note is replaced by a rest (a negative midi means "silence").
    const rest = this.random() < 0.15;
    return {
      midi: rest ? -1 : scaleNote(root, this.degree),
      beats,
      length: beats * 1.6,
      drone: false,
    };
  }
}
