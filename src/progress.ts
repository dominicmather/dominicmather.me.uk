// PROGRESS: what the player has achieved so far.
//
// Two things: how many bits they hold, and which collectibles they have
// already picked up (by id, see collectibles.ts). Nothing here knows about
// graphics or storage; the HUD listens to it and save.ts stores it.

import { levelAfterBits } from './levels.ts';
import type { Collectible } from './world/collectibles.ts';

/** How long (seconds) a picked-up shape takes to pop and vanish. */
export const POP_SECONDS = 0.35;

export class Progress {
  /** Bits held: the purse, and also the "health" meter that sets his level. */
  bits = 0;

  /** His level, from the bits (levels.ts). Never below 1: there is no way to lose. */
  level = 1;

  /** The highest level he has ever reached. From level 9 up, the floor rises to level 8 (levels.ts). */
  highest = 1;

  private readonly collected = new Set<number>();
  private readonly popStarted = new Map<number, number>();
  private readonly glitched = new Set<number>();
  private readonly glitchStarted = new Map<number, number>();
  private readonly listeners: Array<(bits: number, gained: number) => void> = [];
  private readonly drainListeners: Array<(bits: number, lost: number) => void> = [];
  private readonly spendListeners: Array<(bits: number, spent: number) => void> = [];
  private readonly levelListeners: Array<(level: number, previous: number) => void> = [];

  /** Start from saved data. `glitches` are the setbacks already used up. */
  restore(
    bits: number,
    ids: Iterable<number>,
    glitches: Iterable<number> = [],
    level = 1,
    highest = level,
  ): void {
    this.bits = bits;
    this.highest = Math.max(1, level, highest);
    this.level = levelAfterBits(bits, level, this.highest);
    this.highest = Math.max(this.highest, this.level);
    this.collected.clear();
    for (const id of ids) this.collected.add(id);
    this.glitched.clear();
    for (const id of glitches) this.glitched.add(id);
    this.popStarted.clear();
    this.glitchStarted.clear();
  }

  /** Re-work the level after the bits changed, telling listeners if it moved. */
  private refreshLevel(): void {
    const previous = this.level;
    this.level = levelAfterBits(this.bits, previous, this.highest);
    this.highest = Math.max(this.highest, this.level);
    if (this.level !== previous) for (const listener of this.levelListeners) listener(this.level, previous);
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
    this.refreshLevel();
    return true;
  }

  isGlitchHit(id: number): boolean {
    return this.glitched.has(id);
  }

  /** The glitches used up so far, for saving. */
  glitchIds(): number[] {
    return [...this.glitched];
  }

  /**
   * He touched a friendly glitch (a harmless setback): it costs some bits, a
   * third of the purse but never less than 6, and never more than he has, and
   * then it is used up. Returns the bits lost, or null if it was already used.
   */
  hitGlitch(id: number, now: number): number | null {
    if (this.glitched.has(id)) return null;
    this.glitched.add(id);
    this.glitchStarted.set(id, now);
    const lost = Math.min(this.bits, Math.max(6, Math.round(this.bits / 3)));
    this.bits -= lost;
    for (const listener of this.drainListeners) listener(this.bits, lost);
    this.refreshLevel();
    return lost;
  }

  /** Seconds since a glitch was touched this session, or null (as popAge does). */
  glitchAge(id: number, now: number): number | null {
    const started = this.glitchStarted.get(id);
    if (started === undefined) return null;
    const age = now - started;
    if (age > POP_SECONDS) {
      this.glitchStarted.delete(id);
      return null;
    }
    return age;
  }

  /**
   * Spend bits at the machine (M9). The CALLER checks the spending rules
   * (customise.ts: half the purse, never below the drop line); this only
   * takes the bits, never more than he has, and tells listeners.
   */
  spend(amount: number): number {
    const spent = Math.min(this.bits, Math.max(0, Math.floor(amount)));
    if (spent === 0) return 0;
    this.bits -= spent;
    for (const listener of this.spendListeners) listener(this.bits, spent);
    this.refreshLevel();
    return spent;
  }

  /** Call `listener(totalBits, bitsSpent)` after a purchase. */
  onSpend(listener: (bits: number, spent: number) => void): void {
    this.spendListeners.push(listener);
  }

  /** Call `listener(totalBits, bitsLost)` after a setback. */
  onDrain(listener: (bits: number, lost: number) => void): void {
    this.drainListeners.push(listener);
  }

  /** Call `listener(newLevel, oldLevel)` whenever his level changes, up or down. */
  onLevel(listener: (level: number, previous: number) => void): void {
    this.levelListeners.push(listener);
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
