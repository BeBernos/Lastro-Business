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

// Dica flutuante: o valor do ponto. Com o mouse, passar por cima. Com o dedo (v15.2): deslizar de lado lê o gráfico inteiro, sempre
// no ponto mais perto do dedo, com a bolha parada em cima do gráfico; para cima e para baixo a tela rola e nada aparece. Ponto mais
// estreito que o dedo (um dia do mês) não abre no toque: a bolha traz o botão que abre, porque ninguém acerta 11 px.
const DEDO = 32;
export function ligarDicas(raiz) {
  // a bolha fica fora do contêiner, que é redesenhado a cada troca de aba
  let bolha = document.querySelector('body > .dica');
  if (!bolha) {
    bolha = document.createElement('div');
    bolha.className = 'dica';
    bolha.hidden = true;
    document.body.append(bolha);
  }
  let timer, espera, dedo = null, semClique = 0;
  const soltos = () => raiz.querySelectorAll('.tocado').forEach(e => e.classList.remove('tocado'));
  const sumir = () => { bolha.hidden = true; soltos(); };
  const mostrar = (alvo, y, cima = null) => {
    const texto = alvo?.getAttribute('data-dica');
    if (!texto) return;
    clearTimeout(timer);
    bolha.textContent = texto;
    bolha.classList.toggle('do-dedo', cima != null);
    if (cima != null && alvo.matches('button') && alvo.offsetWidth < DEDO) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = 'Ver o dia';
      b.onclick = () => { semClique = 0; sumir(); if (alvo.isConnected) alvo.click(); };
      bolha.append(b);
    }
    bolha.hidden = false;
    const caixa = bolha.getBoundingClientRect();
    const r = alvo.getBoundingClientRect(), px = r.left + r.width / 2;
    bolha.style.left = `${Math.max(8, Math.min(innerWidth - caixa.width - 8, px - caixa.width / 2))}px`;
    bolha.style.top = `${Math.max(8, cima != null ? cima - caixa.height - 4 : Math.min(y, r.bottom) - caixa.height - 18)}px`;
    soltos();
    alvo.classList.add('tocado');
  };
  const esconder = (ms = 1800) => { clearTimeout(timer); timer = setTimeout(sumir, ms); };
  // o ponto com valor mais perto do dedo, na altura que for
  const perto = x => {
    let melhor = null, dist = Infinity;
    for (const e of dedo.rg.querySelectorAll('[data-dica]:not([data-dica=""])')) { const r = e.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - x); if (d < dist) { dist = d; melhor = e; } }
    return melhor;
  };
  const ler = x => { dedo.lendo = true; mostrar(perto(x), 0, dedo.rg.getBoundingClientRect().top); };
  const largar = () => { clearTimeout(espera); dedo = null; };
  raiz.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return mostrar(e.target.closest('[data-dica]'), e.clientY);
    const rg = e.target.closest('.rg');
    if (!rg) return bolha.hidden || sumir();
    largar();
    dedo = { rg, x: e.clientX, y: e.clientY, lendo: false };
    espera = setTimeout(() => dedo && ler(dedo.x), 260); // segurar parado também lê
  });
  raiz.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') {
      const alvo = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-dica]');
      if (alvo && raiz.contains(alvo)) mostrar(alvo, e.clientY);
    } else if (dedo) {
      if (!dedo.lendo && Math.abs(e.clientX - dedo.x) > 6) clearTimeout(espera);
      if (dedo.lendo || Math.abs(e.clientX - dedo.x) > 6) ler(e.clientX);
    }
  });
  raiz.addEventListener('pointerup', e => {
    if (!dedo) return esconder();
    const { lendo } = dedo, alvo = perto(e.clientX), abre = !lendo && alvo?.matches('button') && alvo.offsetWidth >= DEDO;
    if (!abre) { ler(e.clientX); semClique = Date.now() + 500; esconder(4000); } // a coluna larga abre no toque, como sempre
    largar();
  });
  raiz.addEventListener('pointercancel', () => { if (dedo) { largar(); sumir(); } }); // o navegador pegou o gesto: é rolagem
  raiz.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') esconder(); });
  raiz.addEventListener('click', e => { if (Date.now() < semClique && e.target.closest('.rg')) { e.stopPropagation(); e.preventDefault(); } }, true);
  raiz.addEventListener('scroll', () => { if (!dedo?.lendo) sumir(); }, { passive: true, capture: true });
}
