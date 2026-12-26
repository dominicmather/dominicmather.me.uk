// The sound on / off button (M10): a round speaker button in the top right, and
// the M key on a keyboard. It is the same size as every other round control.
// While sound is off a diagonal slash is drawn through the speaker (CSS).

import type { AudioEngine } from './engine.ts';

export function addSoundButton(parent: HTMLElement, audio: AudioEngine): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'sound-button';
  button.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9H3z" fill="currentColor"/>' +
    '<path d="M15 9a4 4 0 0 1 0 6M17.5 6.5a8 8 0 0 1 0 11" fill="none" stroke="currentColor" ' +
    'stroke-width="2" stroke-linecap="round"/></svg>';

  const show = (): void => {
    const muted = audio.isMuted;
    button.classList.toggle('is-muted', muted);
    button.setAttribute('aria-pressed', String(!muted));
    button.setAttribute('aria-label', muted ? 'Sound is off. Turn sound on' : 'Sound is on. Turn sound off');
  };
  const toggle = (): void => {
    audio.setMuted(!audio.isMuted);
    show();
    // A soft pop so turning it ON is answered with a sound (nothing plays when turning off).
    if (!audio.isMuted) audio.play([72, 79], { step: 0.07, length: 0.25, gain: 0.35 });
  };

  // pointerdown, like the pad buttons: instant on a phone, and the audio
  // engine's own first-gesture listener (capture phase) has already woken it.
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    toggle();
  });
  // Keyboard users can also reach it with Tab and Enter / Space.
  button.addEventListener('keydown', (event) => {
    if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      toggle();
    }
  });
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyM' && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) toggle();
  });

  show();
  parent.appendChild(button);
  return button;
}
