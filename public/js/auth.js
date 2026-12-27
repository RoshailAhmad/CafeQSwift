// The bear on the sign-in cards follows your typing and covers its eyes for passwords.
import { bearFace } from './ui.js';
export function peek(box) {
  box.insertAdjacentHTML('afterbegin', bearFace); const svg = box.querySelector('svg'), eyes = svg.querySelector('.eyes');
  const look = (el) => { const n = Math.min(1, el.value.length / 26); eyes.style.transform = `translate(${-4 + n * 8}px, 4px)`; };
  box.addEventListener('focusin', e => { const pw = e.target.type === 'password'; svg.classList.toggle('hide', pw); if (e.target.matches('input') && !pw) look(e.target); else eyes.style.transform = ''; });
  box.addEventListener('input', e => { if (e.target.type !== 'password') look(e.target); });
  box.addEventListener('focusout', () => { svg.classList.remove('hide'); eyes.style.transform = ''; });
}
