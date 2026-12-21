// The HUD ("heads-up display"): the purse and level in the top-left corner.
//
// Plain HTML laid over the canvas rather than something drawn in 3D: text is
// crisp at any size, free to style with CSS (so it follows the theme), and
// readable by screen readers.
//
// It shows the bits held, his level, and a thin meter of how far he is to the
// next level. Gains give a small swell; setbacks a gentle dim (never red).

export interface HudState {
  readonly bits: number;
  readonly level: number;
  /** 0 to 1: progress to the next level. */
  readonly fraction: number;
}

export interface Hud {
  /** Show new numbers. `effect` plays a short animation: 'gain' swells, 'loss' dims softly. */
  set(state: HudState, effect?: 'gain' | 'loss' | 'level'): void;
}

export function addHud(parent: HTMLElement): Hud {
  const box = document.createElement('div');
  box.className = 'hud';
  box.setAttribute('role', 'status');
  box.setAttribute('aria-label', 'Bits collected and level');

  const row = document.createElement('div');
  row.className = 'hud-row';

  const icon = document.createElement('span');
  icon.className = 'hud-icon';
  icon.textContent = '◆';
  icon.setAttribute('aria-hidden', 'true');

  const value = document.createElement('span');
  value.className = 'hud-value';

  const level = document.createElement('span');
  level.className = 'hud-level';

  row.append(icon, value, level);

  const track = document.createElement('div');
  track.className = 'hud-track';
  const fill = document.createElement('div');
  fill.className = 'hud-fill';
  track.appendChild(fill);

  box.append(row, track);
  parent.appendChild(box);

  const effects = ['hud-fx-gain', 'hud-fx-loss', 'hud-fx-level'];

  return {
    set(state, effect): void {
      value.textContent = String(state.bits);
      level.textContent = `Lv ${state.level}`;
      fill.style.transform = `scaleX(${Math.min(1, Math.max(0, state.fraction))})`;
      if (!effect) return;
      // Restart the CSS animation: remove the classes, force a reflow, add one back.
      box.classList.remove(...effects);
      void box.offsetWidth;
      box.classList.add(`hud-fx-${effect}`);
    },
  };
}
