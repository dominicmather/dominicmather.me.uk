// INFLATION: the world only exists near where you have been collecting.
//
// At the start only a few chunks round the hero are "inflated": solid terrain.
// Everywhere else is bare, flat floor with the glowing grid. Collecting a
// shape inflates the chunks round it (they grow up out of the floor), and to
// keep the number of solid chunks small (a performance budget, so a phone is
// never overloaded) the chunks furthest from the hero are DEFLATED again and
// sink back into the floor. Collecting grows the world; old areas fade back.
//
// `Inflation` wraps a `World` and is itself a `TileSource`: ask it the level
// of a tile and it answers with the real level if that chunk is solid, or
// FLAT_LEVEL (bare floor) if it is not. The hero, who only ever talks to a
// TileSource, therefore walks on whatever is currently there.
//
// TWO NUMBERS PER CHUNK
//   `solid`  what the hero's RULES see. True from the moment inflating starts
//            until the moment deflating starts.
//   `t`      how far the ANIMATION has got, 0 (flat) to 1 (full height).
// They are separate so the picture can take a second to grow while the rules
// switch instantly. We never inflate a chunk the hero is standing in (that
// could drop him into water), and never deflate the chunks next to him.

import { FLAT_LEVEL } from './terrain.ts';
import { wrapIndex, type World } from './world.ts';
import type { TileSource } from './terrain.ts';

/** Seconds for a chunk to grow to full height. */
export const INFLATE_SECONDS = 1.2;

/** Seconds for a chunk to sink back into the floor. */
export const DEFLATE_SECONDS = 1.0;

/** Most chunks kept solid at once (a 64-chunk world is 16 per cent inflated at most). */
export const MAX_INFLATED = 14;

/** Half the hero's footprint plus a little, to stay clear of when deciding it is "in" a chunk. */
const HERO_CLEARANCE = 0.5;

interface ChunkState {
  /** Wanted: true while inflated or inflating. */
  target: boolean;
  /** Animation progress, 0 (flat) to 1 (full). */
  t: number;
  /** Do the rules treat this chunk as real terrain? */
  solid: boolean;
}

/** Smooth start and end, so growth eases in and out (3t^2 - 2t^3). */
function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

export class Inflation implements TileSource {
  readonly origin = 0;
  readonly wraps = true;
  readonly size: number;

  private readonly world: World;
  private readonly n: number;
  private readonly chunk: number;
  private readonly states: ChunkState[];
  /** Chunks waiting to inflate (the hero was in the way). */
  private readonly pending = new Set<number>();

  /** @param inflated  chunk numbers (row * chunksPerSide + column) that start fully inflated */
  constructor(world: World, inflated: Iterable<number>) {
    this.world = world;
    this.size = world.size;
    this.n = world.chunksPerSide;
    this.chunk = world.chunkSize;
    this.states = Array.from({ length: this.n * this.n }, () => ({ target: false, t: 0, solid: false }));
    for (const index of inflated) {
      const state = this.states[index];
      if (state) {
        state.target = true;
        state.t = 1;
        state.solid = true;
      }
    }
  }

  /** The chunk number for chunk coordinates (any whole numbers: they wrap). */
  indexOf(cx: number, cz: number): number {
    return wrapIndex(cz, this.n) * this.n + wrapIndex(cx, this.n);
  }

  levelAtTile(column: number, row: number): number {
    const index = this.indexOf(Math.floor(column / this.chunk), Math.floor(row / this.chunk));
    return (this.states[index] as ChunkState).solid ? this.world.levelAtTile(column, row) : FLAT_LEVEL;
  }

  /** How risen a chunk looks: 0 flat .. 1 full height (eased). */
  amountAt(cx: number, cz: number): number {
    return smoothstep((this.states[this.indexOf(cx, cz)] as ChunkState).t);
  }

  /** Do the rules treat the chunk as real terrain? */
  isSolid(cx: number, cz: number): boolean {
    return (this.states[this.indexOf(cx, cz)] as ChunkState).solid;
  }

  /** Chunks inflated or waiting to be, for saving. */
  inflatedChunks(): number[] {
    const out: number[] = [];
    this.states.forEach((state, index) => {
      if (state.target || this.pending.has(index)) out.push(index);
    });
    return out;
  }

  /** How many chunks are inflated or inflating. */
  get inflatedCount(): number {
    return this.states.filter((s) => s.target).length;
  }

  /** Ask for the chunk (cx, cz) and its eight neighbours to inflate. */
  inflateAround(cx: number, cz: number): void {
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const index = this.indexOf(cx + dx, cz + dz);
        if (!(this.states[index] as ChunkState).target) this.pending.add(index);
      }
    }
  }

  /** Is any part of the hero's footprint inside this chunk? (Torus-aware.) */
  private heroOverlaps(index: number, heroX: number, heroZ: number): boolean {
    const size = this.size;
    const cx = (index % this.n) * this.chunk;
    const cz = Math.floor(index / this.n) * this.chunk;
    // Shortest signed distance, round the torus, from the chunk's middle to the hero.
    const mid = this.chunk / 2;
    const dx = wrapIndex(heroX - (cx + mid) + size / 2, size) - size / 2;
    const dz = wrapIndex(heroZ - (cz + mid) + size / 2, size) - size / 2;
    return Math.abs(dx) < mid + HERO_CLEARANCE && Math.abs(dz) < mid + HERO_CLEARANCE;
  }

  /** Chebyshev distance in chunks, round the torus, between two chunk numbers. */
  private chunkDistance(a: number, b: number): number {
    const dx = Math.abs(((a % this.n) - (b % this.n) + this.n) % this.n);
    const dz = Math.abs(((Math.floor(a / this.n) - Math.floor(b / this.n)) % this.n + this.n) % this.n);
    return Math.max(Math.min(dx, this.n - dx), Math.min(dz, this.n - dz));
  }

  /**
   * Advance by `dt` seconds: start waiting chunks, trim to the budget, then
   * move every animation along.
   */
  update(dt: number, heroX: number, heroZ: number): void {
    for (const index of this.pending) {
      if (this.heroOverlaps(index, heroX, heroZ)) continue; // wait until he steps out
      const state = this.states[index] as ChunkState;
      state.target = true;
      state.solid = true;
      this.pending.delete(index);
    }

    // Over budget: deflate the chunk furthest from the hero that is not
    // next to him and not still growing.
    const heroChunk = this.indexOf(Math.floor(heroX / this.chunk), Math.floor(heroZ / this.chunk));
    while (this.inflatedCount > MAX_INFLATED) {
      let victim = -1;
      let victimDistance = 1; // must be further than "next to the hero" (distance 1)
      this.states.forEach((state, index) => {
        if (!state.target || state.t < 1) return;
        const distance = this.chunkDistance(index, heroChunk);
        if (distance > victimDistance) {
          victim = index;
          victimDistance = distance;
        }
      });
      if (victim === -1) break; // everything left is close to him or still growing
      const state = this.states[victim] as ChunkState;
      state.target = false;
      state.solid = false;
    }

    for (const state of this.states) {
      if (state.target && state.t < 1) state.t = Math.min(1, state.t + dt / INFLATE_SECONDS);
      else if (!state.target && state.t > 0) state.t = Math.max(0, state.t - dt / DEFLATE_SECONDS);
    }
  }
}

/** The chunk numbers of the 3 x 3 block centred on chunk (cx, cz), for a world's starting state. */
export function chunksAround(world: World, cx: number, cz: number): number[] {
  const n = world.chunksPerSide;
  const out: number[] = [];
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) out.push(wrapIndex(cz + dz, n) * n + wrapIndex(cx + dx, n));
  }
  return out;
}
