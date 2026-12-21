// PROGRESS: what the player has achieved so far.
//
// Two things: how many bits they hold, and which collectibles they have
// already picked up (by id, see collectibles.ts). Nothing here knows about
// graphics or storage; the HUD listens to it and save.ts stores it.

import type { Collectible } from './world/collectibles.ts';

/** How long (seconds) a picked-up shape takes to pop and vanish. */
export const POP_SECONDS = 0.35;

export class Progress {
  /** Bits held. Never goes down: there is no way to lose (the game's first rule). */
  bits = 0;

  private readonly collected = new Set<number>();
  private readonly popStarted = new Map<number, number>();
  private readonly listeners: Array<(bits: number, gained: number) => void> = [];

  /** Start from saved data. */
  restore(bits: number, ids: Iterable<number>): void {
    this.bits = bits;
    this.collected.clear();
    for (const id of ids) this.collected.add(id);
    this.popStarted.clear();
  }

  isCollected(id: number): boolean {
    return this.collected.has(id);
  }

  /** The ids collected so far, for saving. */
  collectedIds(): number[] {
    return [...this.collected];
  }

  /** Pick one up at game time `now` (seconds). Returns false if it was already taken. */
  collect(item: Collectible, now: number): boolean {
    if (this.collected.has(item.id)) return false;
    this.collected.add(item.id);
    this.popStarted.set(item.id, now);
    this.bits += item.points;
    for (const listener of this.listeners) listener(this.bits, item.points);
    return true;
  }

  /**
   * Seconds since this item was picked up THIS session, or null if it was not
   * (never collected, or collected in an earlier visit and so already gone).
   */
  popAge(id: number, now: number): number | null {
    const started = this.popStarted.get(id);
    if (started === undefined) return null;
    const age = now - started;
    if (age > POP_SECONDS) {
      this.popStarted.delete(id); // finished: no need to remember
      return null;
    }
    return age;
  }

  /** Call `listener(totalBits, bitsJustGained)` whenever something is collected. */
  onCollect(listener: (bits: number, gained: number) => void): void {
    this.listeners.push(listener);
  }
}
