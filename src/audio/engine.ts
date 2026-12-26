// THE SOUND ENGINE (M10): makes the sounds that notes.ts decides on.
//
// No sound files at all. Every sound is SYNTHESISED with the browser's Web Audio
// API: we create little oscillators (tone generators), shape their loudness
// over time (an "envelope"), and send them to the speakers. That keeps the site
// tiny and free to host, and the music can be made up as it goes.
//
// The graph (Web Audio is a chain of connected nodes, like a patch cable setup):
//
//   oscillator -> note gain (envelope) -> sfx or music gain -> master gain -> speakers
//
// Three rules from the design brief:
//   * LOW VOLUME. The master gain is small; nothing is loud, sharp or scary.
//   * Browsers refuse to make sound until the player has tapped or pressed a
//     key. `unlock()` is called from the first such event and creates the
//     AudioContext then.
//   * Sound can always be switched off, and the choice is remembered.

import { MusicComposer, midiToHz, type MusicMood } from './notes.ts';
import type { TextStore } from '../themeStore.ts';

const MUTE_KEY = 'iso-world-muted';

/** Overall loudness. Small on purpose: a child may have the volume up. */
const MASTER_VOLUME = 0.22;
const MUSIC_VOLUME = 0.45;
const SFX_VOLUME = 0.9;

/** How far ahead (seconds) music notes are scheduled, and how often we top that up. */
const LOOKAHEAD_SECONDS = 1.2;
const SCHEDULER_MS = 250;

export interface PlayOptions {
  readonly type?: OscillatorType;
  /** Seconds between the notes of a tune. */
  readonly step?: number;
  /** Seconds each note rings. */
  readonly length?: number;
  /** 0..1 loudness of this sound. */
  readonly gain?: number;
}

export class AudioEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private muted: boolean;
  private composer: MusicComposer;
  /** Audio-clock time (seconds) at which the next music note is due. */
  private nextNoteTime = 0;
  private schedulerId: number | null = null;
  private readonly store: TextStore | null;

  constructor(store: TextStore | null, seed: number, mood: MusicMood) {
    this.store = store;
    this.composer = new MusicComposer(seed, mood);
    let remembered: string | null = null;
    try {
      remembered = store?.getItem(MUTE_KEY) ?? null;
    } catch {
      remembered = null;
    }
    this.muted = remembered === '1';
  }

  get isMuted(): boolean {
    return this.muted;
  }

  /** Has the browser let us make sound yet? */
  get isRunning(): boolean {
    return this.context?.state === 'running';
  }

  /**
   * Call from a tap or key press. The first call creates the audio context and
   * starts the music; later calls just wake it if the browser put it to sleep.
   */
  unlock(): void {
    if (typeof AudioContext === 'undefined') return; // a very old browser: stay silent
    if (!this.context) {
      const context = new AudioContext();
      const master = context.createGain();
      master.gain.value = this.muted ? 0 : MASTER_VOLUME;
      master.connect(context.destination);
      const music = context.createGain();
      music.gain.value = MUSIC_VOLUME;
      music.connect(master);
      const sfx = context.createGain();
      sfx.gain.value = SFX_VOLUME;
      sfx.connect(master);
      this.context = context;
      this.master = master;
      this.musicBus = music;
      this.sfxBus = sfx;
      this.nextNoteTime = context.currentTime + 0.3;
      this.schedulerId = window.setInterval(() => this.scheduleMusic(), SCHEDULER_MS);
    }
    if (this.context.state === 'suspended') void this.context.resume();
  }

  /** Mute or unmute, with a short fade so it never clicks. Remembered for next time. */
  setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      this.store?.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {
      // Storage may be unavailable; the choice then lasts until the page closes.
    }
    if (this.context && this.master) {
      const now = this.context.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(muted ? 0 : MASTER_VOLUME, now, 0.05);
    }
  }

  /** The music's mood follows the theme: night is slow and low, day brighter. */
  setMood(mood: MusicMood): void {
    this.composer.mood = mood;
  }

  /** Pause everything while the tab is hidden (saves battery and is polite). */
  setHidden(hidden: boolean): void {
    if (!this.context) return;
    if (hidden) void this.context.suspend();
    else void this.context.resume();
  }

  /** Play a short tune: the given MIDI notes one after another. */
  play(notes: readonly number[], options: PlayOptions = {}): void {
    if (!this.context || this.muted || this.context.state !== 'running') return;
    const { type = 'sine', step = 0.09, length = 0.35, gain = 0.5 } = options;
    const start = this.context.currentTime + 0.01;
    notes.forEach((midi, i) => this.tone(midiToHz(midi), start + i * step, length, type, gain, this.sfxBus));
  }

  /** A quick rising or falling "bloop" between two pitches (jumps, wobbles). */
  slide(fromMidi: number, toMidi: number, length: number, gain = 0.4, type: OscillatorType = 'triangle'): void {
    const context = this.context;
    if (!context || this.muted || context.state !== 'running' || !this.sfxBus) return;
    const now = context.currentTime + 0.005;
    const osc = context.createOscillator();
    const env = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(midiToHz(fromMidi), now);
    osc.frequency.exponentialRampToValueAtTime(midiToHz(toMidi), now + length);
    this.envelope(env, now, length, gain);
    osc.connect(env).connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + length + 0.05);
  }

  /** Top up the music: schedule every note due within the lookahead window. */
  private scheduleMusic(): void {
    const context = this.context;
    if (!context || context.state !== 'running') return;
    // If we fell behind (the tab slept), skip forward rather than play a burst.
    if (this.nextNoteTime < context.currentTime) this.nextNoteTime = context.currentTime + 0.1;
    while (this.nextNoteTime < context.currentTime + LOOKAHEAD_SECONDS) {
      const note = this.composer.next();
      const beat = 60 / this.composer.tempo;
      if (note.midi >= 0) {
        const night = this.composer.mood === 'night';
        // Night: soft sine bells. Day: slightly brighter triangle plucks. The drone is always a slow sine.
        const type: OscillatorType = note.drone || night ? 'sine' : 'triangle';
        const gain = note.drone ? 0.35 : 0.5;
        this.tone(midiToHz(note.midi), this.nextNoteTime, note.length * beat, type, gain, this.musicBus, note.drone);
      }
      this.nextNoteTime += note.beats * beat;
    }
  }

  /** One note: an oscillator through a loudness envelope into a bus. */
  private tone(
    hz: number,
    when: number,
    length: number,
    type: OscillatorType,
    gain: number,
    bus: GainNode | null,
    slowAttack = false,
  ): void {
    const context = this.context;
    if (!context || !bus) return;
    const osc = context.createOscillator();
    const env = context.createGain();
    osc.type = type;
    osc.frequency.value = hz;
    this.envelope(env, when, length, gain, slowAttack ? 0.8 : 0.015);
    osc.connect(env).connect(bus);
    osc.start(when);
    osc.stop(when + length + 0.1);
  }

  /**
   * The loudness shape of a note: silence, a quick rise (attack), then a smooth
   * fade to silence by the end. Never starting or stopping at full volume is
   * what avoids clicks and keeps everything soft.
   */
  private envelope(env: GainNode, when: number, length: number, gain: number, attack = 0.015): void {
    const g = env.gain;
    g.setValueAtTime(0.0001, when);
    g.exponentialRampToValueAtTime(Math.max(gain, 0.0002), when + attack);
    g.exponentialRampToValueAtTime(0.0001, when + Math.max(length, attack + 0.02));
  }

  /** For checks and debugging. */
  get debugState(): { running: boolean; muted: boolean; mood: MusicMood; scheduler: boolean } {
    return {
      running: this.isRunning,
      muted: this.muted,
      mood: this.composer.mood,
      scheduler: this.schedulerId !== null,
    };
  }
}
