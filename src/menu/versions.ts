// THE LIST OF VERSIONS shown on the start menu, and the rules for moving
// round it. Pure data and arithmetic, so it can be unit tested.
//
// To add a version: add one entry here. `url` is where "start" sends the
// browser. Each version lives in its own repository and subdomain (see
// docs/11-start-menu.md); this site is only the menu that links to them.

export interface Version {
  /** What the menu shows. */
  readonly label: string;
  /** Where "start" goes, or null if this version is not ready yet. */
  readonly url: string | null;
}

export const VERSIONS: readonly Version[] = [
  { label: 'V1.0', url: 'https://iso-v1.dominicmather.me.uk/' },
  // V2.0 lives in its own repository (dominicmather/iso-v2.dominicmather.me.uk),
  // published by GitHub Pages on its own subdomain.
  { label: 'V2.0', url: 'https://iso-v2.dominicmather.me.uk/' },
];

/**
 * Move the selection up (-1) or down (+1), stopping at the first and last
 * entries rather than wrapping round (so "up" at the top does nothing).
 */
export function moveSelection(index: number, step: -1 | 1, count: number): number {
  return Math.min(count - 1, Math.max(0, index + step));
}
