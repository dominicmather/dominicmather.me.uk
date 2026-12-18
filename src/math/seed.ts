// Seeds: turning a word into a number the generator can use.
//
// "Procedural generation" means the world is computed by rules, not stored.
// To get the SAME world every time, the rules must be fed the same starting
// number, the "seed". People like seeds to be words ("dominic", "volcano"),
// but maths needs numbers, so `hashSeed` converts one into the other.
//
// A "hash function" scrambles its input into a number that looks random but
// is completely repeatable: the same word always gives the same number, and
// similar words ("cat" and "cut") give unrelated numbers.

/**
 * Turn any text into an unsigned 32-bit integer (0 to 4,294,967,295).
 *
 * This is the well-known "FNV-1a" hash: start from a fixed number, then for
 * each character mix it in with XOR and multiply by a large prime. The
 * `Math.imul` call does a 32-bit multiply (a plain `*` on big numbers would
 * lose precision, because JavaScript numbers are 64-bit floating point), and
 * `>>> 0` turns the result into an unsigned number.
 */
export function hashSeed(text: string): number {
  let hash = 0x811c9dc5; // FNV offset basis: the fixed starting number
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193); // FNV prime
  }
  return hash >>> 0;
}
