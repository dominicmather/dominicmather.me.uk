# M10: Sound

**Goal:** gentle, low-volume music and sound effects, on by default, that never
startle, with a mute button.

**Done when:** (checked in a headless browser) nothing sounds before the first tap
or key press; afterwards the music scheduler runs and oscillators are created;
jumping makes a sound; M and the speaker button mute and unmute, a muted game
makes no effect sounds, and the choice is remembered after a reload; no console
errors.

## No sound files

Every sound is made with the browser's **Web Audio API**: oscillators (tone
generators) shaped by a loudness envelope. Nothing to download, nothing to host,
and the music is composed as you play.

    oscillator -> note envelope -> music or effects bus -> master volume -> speakers

The master volume is deliberately small (`MASTER_VOLUME` in `src/audio/engine.ts`).

## Two files, one rule: decide, then make

- `src/audio/notes.ts` decides **which notes**: MIDI numbers, the pentatonic scale,
  chimes for collecting, tunes for levels, and a seeded `MusicComposer`. It makes
  no sound, so it is unit tested (a test cannot listen, but it can check numbers).
- `src/audio/engine.ts` makes the sound. It is the only file that touches
  `AudioContext`.

### A little music theory (enough to follow the code)

- A note is a **MIDI number**; 60 is middle C, +1 is one semitone.
- Frequency doubles every 12 semitones: `hz = 440 * 2 ^ ((midi - 69) / 12)`.
- A **pentatonic scale** has five notes per octave (a piano's black keys). Any
  mix of them sounds fine together, so a tune made up by a random walk
  never hits a wrong note.

## The music

`MusicComposer` takes a seeded random walk up and down the scale (mostly one
step at a time, so it drifts like a melody), with occasional rests and a low,
slow drone every eighth note. **Night** is lower and slower with soft sine bells;
**day** is higher and brighter with triangle plucks. Same seed, same tune.

The scheduler runs every 250 ms and books every note due in the next 1.2
seconds on the **audio clock** (`context.currentTime`), which is far more
accurate than JavaScript timers. If the tab sleeps and falls behind, it skips
forward instead of playing a burst of old notes.

## Sound effects

| Event | Sound |
| ----- | ----- |
| Collect a solid | rising chime, longer for bigger solids (2 notes for 4 faces, 6 for 20) |
| Level up | rising pentatonic fanfare, longer and higher at higher levels |
| Level down or a glitch | a soft falling sigh, never a buzz |
| Jump | a small rising bloop |
| Machine appears | a long rising swell |
| Machine at level 8 | a polite low "not yet" |
| Buy at the machine | an upward sparkle |
| Panel opens and closes | a two-note tick up or down |
| Switch theme | two soft notes |

## Rules it follows

- **Autoplay policy:** browsers refuse sound until the player has interacted.
  `unlock()` creates the `AudioContext` on the first `pointerdown` or `keydown`.
- **No clicks:** every note starts and ends near silence (an exponential
  envelope), and muting fades the master gain rather than cutting it.
- **Polite:** audio pauses while the tab is hidden.
- **Mute:** the speaker button (top row, level with the theme button and in the
  same column as the X button) or **M**. The choice is saved in `localStorage` (with the usual
  try / catch).

## Left for M11 (tidying up)

Whether the speaker button should be a pad button, tuning the volume and
tunes on real devices, and a review of keyboard mappings.
