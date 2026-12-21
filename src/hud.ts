// The HUD ("heads-up display"): the bit counter in the top-left corner.
//
// Plain HTML laid over the canvas rather than something drawn in 3D: text is
// crisp at any size, free to style with CSS (so it follows the theme), and
// readable by screen readers. The counter only ever goes up, and gives a
// small friendly pulse when it does.

export interface Hud {
  /** Show a new total. Pulses if `pulse` is true. */
  setBits(bits: number, pulse: boolean): void;
}

export function addHud(parent: HTMLElement): Hud {
  const box = document.createElement('div');
  box.className = 'hud';
  box.setAttribute('role', 'status');
  box.setAttribute('aria-label', 'Bits collected');

  const icon = document.createElement('span');
  icon.className = 'hud-icon';
  icon.textContent = '◆';
  icon.setAttribute('aria-hidden', 'true');

  const value = document.createElement('span');
  value.className = 'hud-value';
  value.textContent = '0';

  box.append(icon, value);
  parent.appendChild(box);

  return {
    setBits(bits: number, pulse: boolean): void {
      value.textContent = String(bits);
      if (!pulse) return;
      // Restart the CSS animation: remove the class, force a reflow, add it back.
      box.classList.remove('hud-pulse');
      void box.offsetWidth;
      box.classList.add('hud-pulse');
    },
  };
}
