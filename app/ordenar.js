// v11.9 — Reordenar arrastando (pedido do Bruno: "clico, seguro e organizo", e depois estender para o resto do app).
// Uso: ligarOrdenar(raiz, { grupo: '.x-grupo', item: '.x-linha', aoMudar: ids => … }). Cada item tem data-ordem (o id) e
// uma alça <button class="alca-ordem">: segurar e arrastar (dedo ou mouse) move o item dentro do próprio grupo; as setas
// ↑/↓ do teclado na alça fazem o mesmo. Ao soltar, aoMudar recebe todos os ids na ordem nova. Não importa nada do app.
// v11.21: o item sobe (escala + sombra, no CSS .arrastando) e segue o dedo; os vizinhos deslizam para o lugar novo (FLIP),
// a lista rola sozinha perto da borda, vibra de leve a cada troca e, ao soltar, o item assenta no lugar.
import { vibrar } from './movimento.js';

export const ALCA = '<button type="button" class="alca-ordem" aria-label="Arraste para mudar a ordem (ou use as setas)"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg></button>';

const calmo = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const MOLA = 'cubic-bezier(.2,.9,.25,1)';

// anima cada elemento de onde estava (rects, medidos antes de mudar o DOM) até onde ficou
function deslizar(els, rects) {
  if (calmo()) return;
  els.forEach((x, i) => {
    const r = x.getBoundingClientRect(), dx = rects[i].left - r.left, dy = rects[i].top - r.top;
    if (dx || dy) x.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 240, easing: MOLA });
  });
}

function rolavel(el) {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight) return p;
  }
  return document.scrollingElement;
}

export function ligarOrdenar(raiz, { grupo, item, aoMudar }) {
  const ids = () => [...raiz.querySelectorAll(`${item}[data-ordem]`)].map(el => el.dataset.ordem);
  const irmaos = (g, el) => [...g.querySelectorAll(`:scope > ${item}`)].filter(x => x !== el);
  // muda o DOM; se a ordem mudou, os vizinhos deslizam e o aparelho vibra de leve
  const trocar = (g, el, fazer) => {
    const outros = irmaos(g, el), rects = outros.map(x => x.getBoundingClientRect()), antes = el.nextElementSibling;
    fazer();
    if (el.nextElementSibling === antes) return;
    deslizar(outros, rects);
    vibrar(8);
  };
  raiz.addEventListener('pointerdown', e => {
    const alca = e.target.closest('.alca-ordem');
    const el = alca?.closest(item), g = el?.closest(grupo);
    if (!el || !g) return;
    e.preventDefault();
    // v11.20: ouvir na janela, não na alça — mover o item no DOM derruba a captura do ponteiro, e com ela o resto do
    // arraste (o item andava uma posição e parava; o Bruno: "clico e tento mudar, não vai")
    const antes = ids().join(), rol = rolavel(g);
    const x0 = e.clientX, y0 = e.clientY, l0 = el.offsetLeft, t0 = el.offsetTop, s0 = rol.scrollTop;
    let px = x0, py = y0, quadro = 0;
    el.classList.add('arrastando');
    vibrar(10);
    // o item fica sob o dedo: o quanto o dedo andou menos o quanto o lugar dele andou (troca no DOM ou rolagem)
    const seguir = () => { el.style.transform = `translate(${px - x0 - (el.offsetLeft - l0)}px, ${py - y0 - (el.offsetTop - t0) + (rol.scrollTop - s0)}px)`; };
    const reordenar = () => {
      const largura = g.getBoundingClientRect().width;
      const depois = irmaos(g, el).find(x => {
        const r = x.getBoundingClientRect(), emGrade = r.width < largura * 0.6, mesmaLinha = py >= r.top && py <= r.bottom;
        return emGrade && mesmaLinha ? px < r.left + r.width / 2 : py < r.top + r.height / 2;
      });
      trocar(g, el, () => (depois ? g.insertBefore(el, depois) : g.appendChild(el)));
      seguir();
    };
    // perto da borda de cima ou de baixo, a lista rola sozinha (mais rápido quanto mais perto)
    const rolar = () => {
      const caixa = rol === document.scrollingElement ? { top: 0, bottom: innerHeight } : rol.getBoundingClientRect();
      const perto = py < caixa.top + 64 ? py - caixa.top - 64 : py > caixa.bottom - 64 ? py - caixa.bottom + 64 : 0;
      if (perto) { rol.scrollTop += perto / 4; reordenar(); }
      quadro = requestAnimationFrame(rolar);
    };
    quadro = requestAnimationFrame(rolar);
    const mover = ev => { if (ev.pointerId !== e.pointerId) return; px = ev.clientX; py = ev.clientY; reordenar(); };
    const soltar = ev => {
      if (ev.pointerId !== e.pointerId) return;
      cancelAnimationFrame(quadro);
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', soltar);
      window.removeEventListener('pointercancel', soltar);
      const de = el.style.transform;
      el.style.transform = '';
      el.classList.remove('arrastando');
      if (de && !calmo()) el.animate([{ transform: de }, { transform: 'none' }], { duration: 260, easing: MOLA });
      if (ids().join() !== antes) aoMudar(ids());
    };
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', soltar);
  });
  raiz.addEventListener('keydown', e => {
    const alca = e.target.closest('.alca-ordem');
    if (!alca || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    const el = alca.closest(item), g = el?.closest(grupo);
    if (!el || !g) return;
    e.preventDefault();
    const lista = [...g.querySelectorAll(`:scope > ${item}`)], i = lista.indexOf(el);
    const alvo = lista[e.key === 'ArrowUp' ? i - 1 : i + 1];
    if (!alvo) return;
    const r = el.getBoundingClientRect();
    trocar(g, el, () => (e.key === 'ArrowUp' ? g.insertBefore(el, alvo) : g.insertBefore(alvo, el)));
    deslizar([el], [r]);
    alca.focus();
    aoMudar(ids());
  });
}
