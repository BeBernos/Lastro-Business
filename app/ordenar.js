// v11.9 — Reordenar arrastando (pedido do Bruno: "clico, seguro e organizo", e depois estender para o resto do app).
// Uso: ligarOrdenar(raiz, { grupo: '.x-grupo', item: '.x-linha', aoMudar: ids => … }). Cada item tem data-ordem (o id) e
// uma alça <button class="alca-ordem">: segurar e arrastar (dedo ou mouse) move o item dentro do próprio grupo; as setas
// ↑/↓ do teclado na alça fazem o mesmo. Ao soltar, aoMudar recebe todos os ids na ordem nova. Não importa nada do app.
export const ALCA = '<button type="button" class="alca-ordem" aria-label="Arraste para mudar a ordem (ou use as setas)"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg></button>';

export function ligarOrdenar(raiz, { grupo, item, aoMudar }) {
  const ids = () => [...raiz.querySelectorAll(`${item}[data-ordem]`)].map(el => el.dataset.ordem);
  const irmaos = (g, el) => [...g.querySelectorAll(`:scope > ${item}`)].filter(x => x !== el);
  raiz.addEventListener('pointerdown', e => {
    const alca = e.target.closest('.alca-ordem');
    const el = alca?.closest(item), g = el?.closest(grupo);
    if (!el || !g) return;
    e.preventDefault();
    // v11.20: ouvir na janela, não na alça — mover o item no DOM derruba a captura do ponteiro, e com ela o resto do
    // arraste (o item andava uma posição e parava; o Bruno: "clico e tento mudar, não vai")
    el.classList.add('arrastando');
    const antes = ids().join();
    const mover = ev => {
      const largura = g.getBoundingClientRect().width;
      const depois = irmaos(g, el).find(x => {
        const r = x.getBoundingClientRect(), emGrade = r.width < largura * 0.6, mesmaLinha = ev.clientY >= r.top && ev.clientY <= r.bottom;
        return emGrade && mesmaLinha ? ev.clientX < r.left + r.width / 2 : ev.clientY < r.top + r.height / 2;
      });
      if (depois) g.insertBefore(el, depois); else g.appendChild(el);
    };
    const soltar = ev => {
      if (ev.pointerId !== e.pointerId) return;
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', soltar);
      window.removeEventListener('pointercancel', soltar);
      el.classList.remove('arrastando');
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
    if (e.key === 'ArrowUp') g.insertBefore(el, alvo); else g.insertBefore(alvo, el);
    alca.focus();
    aoMudar(ids());
  });
}
