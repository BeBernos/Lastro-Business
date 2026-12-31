// Ícones de estado e a dica dos gráficos (o valor aparece ao tocar). Os desenhos estão em regua.js.
export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

import { brl, brl0 } from './formato.js'; // v12.3.1: o formatador mora em formato.js
export { brl, brl0 };

// Ícones de estado (bom/atenção/ruim sempre com ícone + texto, nunca só cor)
const ICONES = {
  bom: '<path d="M8 12.5l2.7 2.7L16 9.8"/><circle cx="12" cy="12" r="9"/>',
  atencao: '<path d="M12 4 21 19.5H3z"/><path d="M12 10v4.5M12 17.2v.3"/>',
  ruim: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.2v.3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.8v.3"/>',
  ideia: '<path d="M9 18h6M10 21h4M8 14.5a5.5 5.5 0 1 1 8 0c-.9.9-1.4 1.7-1.4 2.7H9.4c0-1-.5-1.8-1.4-2.7z"/>',
};
export const svgIcone = (nome, cls = '') => `<svg viewBox="0 0 24 24" class="ic ${cls}" aria-hidden="true">${ICONES[nome] || nome}</svg>`;
export const icTom = tom => svgIcone(ICONES[tom] ? tom : 'info', `tom-${tom}`);

// Dica flutuante: tocar/arrastar sobre qualquer [data-dica] mostra o valor.
export function ligarDicas(raiz) {
  // a bolha fica fora do contêiner, que é redesenhado a cada troca de aba
  let bolha = document.querySelector('body > .dica');
  if (!bolha) {
    bolha = document.createElement('div');
    bolha.className = 'dica';
    bolha.hidden = true;
    document.body.append(bolha);
  }
  let timer;
  const mostrar = (alvo, y) => {
    const texto = alvo?.getAttribute('data-dica');
    if (!texto) return;
    clearTimeout(timer);
    bolha.textContent = texto;
    bolha.hidden = false;
    const caixa = bolha.getBoundingClientRect();
    const r = alvo.getBoundingClientRect(), px = r.left + r.width / 2;
    y = Math.min(y, r.bottom);
    bolha.style.left = `${Math.max(8, Math.min(innerWidth - caixa.width - 8, px - caixa.width / 2))}px`;
    bolha.style.top = `${Math.max(8, y - caixa.height - 18)}px`;
    raiz.querySelectorAll('.tocado').forEach(e => e.classList.remove('tocado'));
    alvo.classList.add('tocado');
  };
  const esconder = () => {
    timer = setTimeout(() => {
      bolha.hidden = true;
      raiz.querySelectorAll('.tocado').forEach(e => e.classList.remove('tocado'));
    }, 1800);
  };
  raiz.addEventListener('pointerdown', e => mostrar(e.target.closest('[data-dica]'), e.clientY));
  raiz.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse' || e.buttons) {
      const alvo = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-dica]');
      if (alvo && raiz.contains(alvo)) mostrar(alvo, e.clientY);
    }
  });
  raiz.addEventListener('pointerup', esconder);
  raiz.addEventListener('pointerleave', esconder);
  raiz.addEventListener('scroll', () => { bolha.hidden = true; }, { passive: true, capture: true });
}
