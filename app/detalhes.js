// v12.4 (18/12/2026) — o Detalhes de volta, melhor (pedido do Bruno: "sinto falta da aba Detalhes, mas tem de ser melhor").
// O de antes (até a v12.2) era a cópia dos blocos do painel do Claude; este é feito pelo app, a partir dos dados, e só
// tem o que não aparece nas abas. Abre numa folha (Mais › Detalhes e "Ver detalhes" no fim do Mês e do Patrimônio).
// Funções puras JSON → objeto (testáveis em Node) e o desenho da folha. Não importa do app.js nem do telas.js.
import { brl, brl0, esc } from './graficos.js';
import { blocoCv, colunasCv, linhaCv, listaCv, secaoCv } from './carvao.js';
import { composicaoFatura } from './extrato.js';
import { dolarMesAMes, rendaPassiva } from './indicadores.js';
import { listaAtivos } from './investimentos.js';
import { prazoResgate } from './liquidez.js';
import { iconeCategoria, nomeCategoria } from './categorias.js';

const centavos = v => Math.round(v * 100) / 100;
const soma = l => l.reduce((s, v) => s + (Number(v) || 0), 0);
const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const mesCurto = ym => { const [a, m] = String(ym).split('-').map(Number); return m ? `${MES3[m - 1]}/${String(a).slice(2)}` : String(ym); };
const pctBr = (f, casas = 0) => `${(f * 100).toFixed(casas).replace('.', ',')}%`;
const sinal = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${brl(Math.abs(v))}`;
const ddmm = iso => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');

// ---------- ganhos e perdas de cada ativo, desde a compra ----------
// custo = cotas × preço médio (custo_medio.ativos, o que a corretora mostra); ganho = valor de hoje − custo.
// Só os ativos com preço médio (cotas da B3): os fundos de renda fixa não têm, e ficam de fora.
export function ganhosPorAtivo(cart) {
  const cm = cart?.custo_medio?.ativos || {};
  const itens = listaAtivos(cart).filter(a => a.valor > 0 && cm[a.chave]?.qtd > 0 && cm[a.chave]?.pm > 0).map(a => {
    const custo = centavos(cm[a.chave].qtd * cm[a.chave].pm);
    return { chave: a.chave, nome: a.nome, rotulo: a.rotulo, valor: a.valor, custo, ganho: centavos(a.valor - custo), pct: (a.valor - custo) / custo };
  }).sort((x, y) => y.ganho - x.ganho);
  if (!itens.length) return null;
  const custo = soma(itens.map(i => i.custo)), total = centavos(soma(itens.map(i => i.ganho)));
  return { itens, total, pct: total / custo, melhor: itens[0], pior: itens[itens.length - 1] };
}

// ---------- quanto dá para sacar e em quanto tempo ----------
// Cada ativo no prazo de resgate dele (liquidez.js); grupos do mais rápido ao mais lento, com o acumulado.
export function liquidezCarteira(cart) {
  const grupos = new Map();
  for (const a of listaAtivos(cart).filter(x => x.valor > 0)) {
    const p = prazoResgate(cart, a.chave, a.classe);
    const k = p.du ?? 999;
    if (!grupos.has(k)) grupos.set(k, { du: p.du, texto: p.du == null ? 'sem prazo informado' : p.du === 0 ? 'na hora ou no mesmo dia' : `em ${p.du} ${p.du === 1 ? 'dia útil' : 'dias úteis'}`, itens: [] });
    grupos.get(k).itens.push({ chave: a.chave, nome: a.nome, valor: a.valor });
  }
  if (!grupos.size) return null;
  let acumulado = 0;
  const lista = [...grupos.entries()].sort((x, y) => x[0] - y[0]).map(([, g]) => {
    const total = centavos(soma(g.itens.map(i => i.valor)));
    acumulado = centavos(acumulado + total);
    return { ...g, itens: g.itens.sort((x, y) => y.valor - x.valor), total, acumulado };
  });
  const ate2 = lista.filter(g => g.du != null && g.du <= 2).reduce((s, g) => s + g.total, 0);
  return { grupos: lista, total: acumulado, ate2: centavos(ate2) };
}

// ---------- as faturas fechadas, mês a mês ----------
// historicoItau: { mes: 'Outubro', valor, status, categorias: [{ cat, valor }] } — as últimas n fechadas.
export function faturasMesAMes(dados, n = 8) {
  const l = (dados?.historicoItau || []).filter(h => Number(h.valor) > 0 && (h.status || 'fechado') === 'fechado').slice(-n);
  if (!l.length) return null;
  const meses = l.map(h => ({
    mes: String(h.mes || ''), valor: centavos(h.valor),
    cats: (Array.isArray(h.categorias) ? h.categorias : []).filter(c => c.valor > 0).sort((a, b) => b.valor - a.valor).slice(0, 3),
  }));
  const media = centavos(soma(meses.map(x => x.valor)) / meses.length);
  const maior = meses.reduce((a, b) => (b.valor > a.valor ? b : a));
  return { meses, media, maior };
}

// ---------- os assuntos, na ordem da folha ----------
// { id, aba, titulo, num, sub, frase, html, busca } — `aba` diz de onde o "Ver detalhes" abre já no assunto.
export function assuntosDetalhes(m, dados, cart, { github = false } = {}) {
  const out = [];
  const tenta = f => { try { const a = f(); if (a) out.push(a); } catch (e) { console.warn('Detalhes:', e); } };

  tenta(() => { // a fatura aberta por dentro, item a item
    const comp = composicaoFatura(dados);
    if (!comp.grupos.length) return null;
    const ABRIR = { compra: 'data-compra', compraFatura: 'data-compra-fatura', parcelamento: 'data-parcelamento', assinatura: 'data-assinatura' };
    const linha = i => {
      const [k, v] = Object.entries(i.abrir || {})[0] || [];
      return linhaCv({
        icone: i.categoria ? iconeCategoria(i.categoria, 'peq') : '', titulo: i.descricao,
        sub: esc([ddmm(i.data), i.categoria ? nomeCategoria(i.categoria) : '', i.detalhe].filter(Boolean).join(' · ')),
        valor: esc(i.valor > 0 ? `+${brl(i.valor)}` : brl(-i.valor)), attr: github && ABRIR[k] ? `${ABRIR[k]}="${esc(v)}"` : '',
      });
    };
    const maior = comp.grupos.reduce((a, b) => (b.total > a.total ? b : a));
    return {
      id: 'det-fatura', aba: 'mes', titulo: 'Fatura por dentro', num: brl(comp.total), sub: `${comp.grupos.length} ${comp.grupos.length === 1 ? 'grupo' : 'grupos'}, item a item`,
      frase: `O maior pedaço é <b>${esc(maior.nome.toLowerCase())}</b>: ${esc(brl(maior.total))} (${pctBr(comp.total ? maior.total / comp.total : 0)}).`,
      html: comp.grupos.map(g => blocoCv(`<p class="cv-resumo"><b>${esc(g.nome)}</b> · ${esc(brl(g.total))} · ${g.itens.length} ${g.itens.length === 1 ? 'item' : 'itens'}</p>${listaCv(g.itens.map(linha))}`)).join(''),
    };
  });

  tenta(() => { // as faturas fechadas, mês a mês
    const f = faturasMesAMes(dados);
    if (!f) return null;
    const cols = f.meses.map(x => ({ rotulo: x.mes.slice(0, 3).toLowerCase(), valor: x.valor, destaque: x === f.maior, dica: `${x.mes}: ${brl(x.valor)}` }));
    return {
      id: 'det-faturas', aba: 'mes', titulo: 'Faturas mês a mês', num: brl(f.media), sub: `média de ${f.meses.length}`,
      frase: `A maior foi a de <b>${esc(f.maior.mes.toLowerCase())}</b>: ${esc(brl(f.maior.valor))}.`,
      html: `${blocoCv(colunasCv(cols, { rotulo: 'Faturas fechadas, mês a mês' }))}${blocoCv(listaCv([...f.meses].reverse().map(x => linhaCv({
        titulo: x.mes, sub: esc(x.cats.map(c => `${nomeCategoria(c.cat)} ${brl(c.valor)}`).join(' · ')), valor: esc(brl(x.valor)),
        valorSub: x.valor > f.media ? `${esc(brl(x.valor - f.media))} acima da média` : `${esc(brl(f.media - x.valor))} abaixo da média`,
      }))))}`,
    };
  });

  if (!cart) return out;

  tenta(() => { // ganhos e perdas de cada ativo
    const g = ganhosPorAtivo(cart);
    if (!g) return null;
    const linha = i => linhaCv({ titulo: i.nome, sub: esc(`${i.rotulo} · custou ${brl(i.custo)}`), valor: `<span class="${i.ganho < 0 ? 'cai' : 'sobe'}">${esc(sinal(i.ganho))}</span>`, valorSub: esc(`${i.pct > 0 ? '+' : i.pct < 0 ? '−' : ''}${pctBr(Math.abs(i.pct))}`), attr: `data-ativo-abrir="${esc(i.chave)}"` });
    const ganhos = g.itens.filter(i => i.ganho >= 0), perdas = g.itens.filter(i => i.ganho < 0);
    return {
      id: 'det-ganhos', aba: 'carteira', titulo: 'Ganhos e perdas por ativo', num: sinal(g.total), sub: 'desde a compra', tom: g.total < 0 ? 'cai' : 'sobe',
      frase: `${g.itens.length} ativos com preço médio. Quem mais ajudou: <b>${esc(g.melhor.nome)}</b>${g.pior.ganho < 0 ? `. Quem mais pesou: <b>${esc(g.pior.nome)}</b>` : ''}.`,
      html: `${ganhos.length ? blocoCv(`<p class="cv-resumo"><b>Ganhando</b> · ${esc(sinal(soma(ganhos.map(i => i.ganho))))}</p>${listaCv(ganhos.map(linha))}`) : ''}${perdas.length ? blocoCv(`<p class="cv-resumo"><b>Perdendo</b> · ${esc(sinal(soma(perdas.map(i => i.ganho))))}</p>${listaCv(perdas.map(linha))}`) : ''}<p class="cv-nota">Fundos de renda fixa não têm preço médio e ficam de fora. Dividendos não entram: aqui é só o preço.</p>`,
    };
  });

  tenta(() => { // renda passiva × contas do mês
    const r = rendaPassiva(dados, cart, (m?.c?.fixas || 0) + (m?.c?.variaveis || 0));
    if (!r) return null;
    const serie = r.serie.slice(-8);
    const fechados = serie.length > 1 ? serie.slice(0, -1) : serie;
    const media = soma(fechados.map(x => x.dividendos)) / (soma(fechados.map(x => x.custo)) || 1);
    return {
      id: 'det-renda', aba: 'carteira', titulo: 'Renda × contas', num: pctBr(media, 1), sub: 'das contas pagas por dividendos',
      frase: `Na média dos meses fechados, os dividendos pagam <b>${pctBr(media, 1)}</b> das contas.`,
      html: blocoCv(listaCv([...serie].reverse().map(x => linhaCv({ titulo: `${mesCurto(x.mes)}${x.mes === dados.periodo ? ' (até agora)' : ''}`, sub: esc(`${brl(x.dividendos)} de dividendos · contas ${brl(x.custo)}`), valor: esc(pctBr(x.pct, 1)) })))),
    };
  });

  tenta(() => { // a parte em dólar, mês a mês
    const d = dolarMesAMes(cart);
    if (!d) return null;
    const ult = d.pontos[d.pontos.length - 1];
    const pts = d.pontos.slice(-8);
    return {
      id: 'det-dolar', aba: 'carteira', titulo: 'Em dólar mês a mês', num: `${ult.pct.toFixed(1).replace('.', ',')}%`, sub: d.alvo != null ? `meta ${d.alvo}%` : 'do patrimônio',
      frase: d.alvo != null ? `Hoje <b>${ult.pct.toFixed(1).replace('.', ',')}%</b> do patrimônio está em dólar. A meta é ${d.alvo}%${d.prazo ? ` até ${esc(mesCurto(d.prazo))}` : ''}.` : `Hoje <b>${ult.pct.toFixed(1).replace('.', ',')}%</b> do patrimônio está em dólar.`,
      html: `${blocoCv(colunasCv(pts.map(p => ({ rotulo: mesCurto(p.mes).slice(0, 3), valor: Math.round(p.pct * 10) / 10, destaque: p === ult, dica: `${mesCurto(p.mes)}: ${p.pct.toFixed(1).replace('.', ',')}% · ${brl(p.valor)}` })), { formato: v => `${String(v).replace('.', ',')}%`, rotulo: 'Parte em dólar, mês a mês' }))}`,
    };
  });

  tenta(() => { // quanto dá para sacar
    const l = liquidezCarteira(cart);
    if (!l) return null;
    return {
      id: 'det-saque', aba: 'carteira', titulo: 'Quanto dá para sacar', num: brl(l.ate2), sub: 'em até 2 dias úteis',
      frase: `Pedindo o resgate hoje, <b>${esc(brl(l.ate2))}</b> caem na conta em até 2 dias úteis${l.ate2 < l.total ? `. O resto (${esc(brl(l.total - l.ate2))}) demora mais` : ', ou seja, a carteira toda'}.`,
      html: l.grupos.map(g => blocoCv(`<p class="cv-resumo"><b>${esc(g.texto.replace(/^./, c => c.toUpperCase()))}</b> · ${esc(brl(g.total))}${g.acumulado !== g.total ? ` · ${esc(brl(g.acumulado))} somando os mais rápidos` : ''}</p>${listaCv(g.itens.map(i => linhaCv({ titulo: i.nome, valor: esc(brl(i.valor)), attr: `data-ativo-abrir="${esc(i.chave)}"` })))}`)).join(''),
    };
  });
  return out;
}

// A folha inteira: busca, os assuntos em quadros (tocar rola até ele) e cada assunto aberto embaixo.
export function htmlDetalhes(assuntos) {
  if (!assuntos.length) return '<h2>Detalhes</h2><p class="cv-nota">Ainda não há dados para os detalhes.</p>';
  const tiles = assuntos.map(a => `<button type="button" class="assunto-det" data-ir-assunto="${a.id}"><span>${esc(a.titulo)}</span><b${a.tom ? ` class="${a.tom}"` : ''}>${esc(a.num)}</b><small>${esc(a.sub)}</small></button>`).join('');
  const partes = assuntos.map(a => `<div class="assunto-aberto" data-assunto="${a.id}">${secaoCv(a.titulo, { id: a.id })}<p class="cv-texto">${a.frase}</p>${a.html}</div>`).join('');
  return `<h2>Detalhes</h2><p class="cv-nota">Tudo por dentro do mês, do cartão e dos investimentos. Toque num assunto.</p>
    <input type="search" class="campo" data-busca-detalhes enterkeyhint="search" placeholder="Buscar: fatura, MXRF11, dólar…" aria-label="Buscar nos detalhes" autocomplete="off">
    <div class="assuntos-det">${tiles}</div><p class="cv-nota" data-det-nada hidden>Nada encontrado nos detalhes.</p>${partes}`;
}

const normal = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// Os toques de dentro da folha: assunto → rola até ele; busca → esconde o que não tem a palavra (linha por linha)
export function ligarDetalhes(folha, { foco = '' } = {}) {
  const ir = id => folha.querySelector(`#${id}`)?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  folha.addEventListener('click', e => { const b = e.target.closest('[data-ir-assunto]'); if (b) ir(b.dataset.irAssunto); });
  const busca = folha.querySelector('[data-busca-detalhes]');
  busca?.addEventListener('input', () => {
    const q = normal(busca.value.trim());
    let algum = false;
    folha.querySelector('.assuntos-det').hidden = !!q;
    for (const a of folha.querySelectorAll('.assunto-aberto')) {
      const titulo = normal(a.querySelector('.secao-cv')?.textContent).includes(q);
      let achou = !q || titulo;
      for (const li of a.querySelectorAll('.linha-cv')) {
        const tem = !q || titulo || normal(li.textContent).includes(q);
        li.hidden = !tem;
        achou ||= tem;
      }
      for (const b of a.querySelectorAll('.bloco-cv')) b.hidden = !!q && !titulo && ![...b.querySelectorAll('.linha-cv')].some(li => !li.hidden);
      a.hidden = !achou;
      algum ||= achou;
    }
    folha.querySelector('[data-det-nada]').hidden = algum;
  });
  if (foco) requestAnimationFrame(() => ir(foco));
}
