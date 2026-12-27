// WHAT EACH LEVEL UNLOCKS (controls and instruments).
//
// Levels.ts says how finely he walks and turns; customise.ts says what the
// machine sells. This file is the one place that says which BUTTONS and
// INSTRUMENTS exist at which level, so the game, the touch pad and the tests
// all agree. They are decided by his CURRENT level: if a setback drops him
// back down, a control that needs a higher level hides again (he can never
// lose anything for good, it all comes back as he regrows).
//
//   level 1   walking only
//   level 2   Y: jump
//   level 3   A and B: turn the view
//   level 4   8 walking and view directions        (levels.ts)
//   level 5   16 directions, and follow / oppose the clock    (levels.ts, themeMode.ts)
//   level 6   free directions                      (levels.ts)
//   level 7   compass: red chevron points north, blue chevron shows where he faces
//   level 8   machine appears: green chevron points to it and blinks as you near it
//   level 9   machine works: X button appears

export const JUMP_LEVEL = 2;
export const TURN_LEVEL = 3;
export const COMPASS_LEVEL = 7;
export const MACHINE_CHEVRON_LEVEL = 8;
export const X_BUTTON_LEVEL = 9;

export const canJump = (level: number): boolean => level >= JUMP_LEVEL;
export const canTurnView = (level: number): boolean => level >= TURN_LEVEL;
export const hasCompass = (level: number): boolean => level >= COMPASS_LEVEL;
export const hasMachineChevron = (level: number): boolean => level >= MACHINE_CHEVRON_LEVEL;
export const hasXButton = (level: number): boolean => level >= X_BUTTON_LEVEL;
