// Seeded "value noise": smooth, natural-looking randomness for terrain.
//
// WHY NOISE, NOT Math.random()?
// -----------------------------
// `Math.random()` gives unrelated numbers every call: if each tile's height
// came from it, the terrain would be static, like a TV with no signal. And it
// cannot be repeated. Terrain wants numbers that are
//   1. repeatable : same seed, same place, same answer, every time, and
//   2. smooth     : neighbouring places get similar answers, so you get hills
//                   rather than spikes.
// Noise functions give exactly that.
//
// HOW VALUE NOISE WORKS
// ---------------------
// Imagine a grid of whole-number points. Give each grid point a random value
// from a hash of its coordinates and the seed (so it is repeatable). For any
// position BETWEEN grid points, blend the four surrounding corner values,
// easing the blend so it flows smoothly. That is it.
//
// Because each answer depends only on (seed, x, y) and nothing else, any part
// of the world can be generated on its own, in any order. That is what lets
// us build one chunk now and many chunks later (M4) without them disagreeing
// at the edges.

/**
 * A repeatable pseudo-random number in [0, 1) for one grid point.
 *
 * It mixes the two coordinates and the seed into one 32-bit number, then runs
 * it through the final "avalanche" steps of the MurmurHash3 hash so that
 * every input bit affects every output bit. The constants are the standard
 * published ones; nothing about them is special beyond mixing well.
 */
export function hashToUnit(seed: number, x: number, y: number): number {
  let h = (seed ^ Math.imul(x, 0x85ebca6b) ^ Math.imul(y, 0xc2b2ae35)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296; // divide by 2^32 to land in [0, 1)
}

/**
 * "Smoothstep" easing: 0 at t=0, 1 at t=1, with a gentle S-shaped curve
 * between them and zero slope at both ends. Using it instead of a straight
 * line makes hills round rather than creased along the grid lines.
 */
function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Linear interpolation: a at t=0, b at t=1, a mix in between. */
function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * One layer of value noise at a position. Returns a number in [0, 1).
 * The grid is one unit wide, so positions 3.0 and 4.0 are neighbouring grid
 * points; 3.5 is halfway between them.
 */
export function valueNoise2(seed: number, x: number, y: number, period = 0): number {
  // Which grid square are we in? `floor` rounds DOWN, so -0.5 is in square -1
  // (not 0), which keeps negative coordinates working.
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);

  // How far across the square are we? 0 to 1 on each axis, then eased.
  const tx = smoothstep(x - x0);
  const ty = smoothstep(y - y0);

  // PERIODIC NOISE (M4). With a `period`, grid point `period` is treated as
  // the same point as grid point 0, so the pattern repeats every `period`
  // units and the right edge joins the left edge with no seam. Do that to both
  // x and y and the flat map becomes a TORUS (a doughnut): walk off one edge
  // and you arrive, in the same terrain, at the opposite edge. With period 0
  // (the default) the noise never repeats, as in M2.
  const wrap = (n: number): number => (period > 0 ? ((n % period) + period) % period : n);
  const gx0 = wrap(x0);
  const gx1 = wrap(x0 + 1);
  const gy0 = wrap(y0);
  const gy1 = wrap(y0 + 1);

  // The random values at the four corners of the square.
  const c00 = hashToUnit(seed, gx0, gy0);
  const c10 = hashToUnit(seed, gx1, gy0);
  const c01 = hashToUnit(seed, gx0, gy1);
  const c11 = hashToUnit(seed, gx1, gy1);

  // Blend along x on the two edges, then blend those along y.
  return lerp(lerp(c00, c10, tx), lerp(c01, c11, tx), ty);
}

/**
 * Fractal noise ("fBm", fractional Brownian motion): several layers of value
 * noise added together, each layer ("octave") twice as detailed and half as
 * strong as the one before. Big layers make mountains and valleys, small
 * layers add bumps on top, like real terrain. Returns a number in [0, 1).
 *
 * @param octaves  how many layers; more is more detail and more work
 * @param period   0 for noise that never repeats. Otherwise the number of grid
 *                 squares after which the biggest layer repeats (see
 *                 valueNoise2). Each later octave has twice the detail, so it
 *                 repeats after twice as many of ITS squares, which is the same
 *                 distance, so every layer fits the repeat exactly.
 */
export function fractalNoise2(
  seed: number,
  x: number,
  y: number,
  octaves: number,
  period = 0,
): number {
  let total = 0;
  let amplitude = 1; // strength of the current layer
  let frequency = 1; // detail of the current layer
  let amplitudeSum = 0; // so we can scale the answer back into [0, 1)

  for (let octave = 0; octave < octaves; octave++) {
    // Add the octave number to the seed so each layer is a different noise
    // pattern; otherwise the layers would line up and just make a bigger copy.
    total += amplitude * valueNoise2(seed + octave, x * frequency, y * frequency, period * frequency);
    amplitudeSum += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }
  return total / amplitudeSum;
}
