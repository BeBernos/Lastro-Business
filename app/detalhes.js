// v12.4 (18/12/2026) — o Detalhes de volta, melhor (pedido do Bruno: "sinto falta da aba Detalhes, mas tem de ser melhor").
// O de antes (até a v12.2) era a cópia dos blocos do painel do Claude; este é feito pelo app, a partir dos dados, e só
// tem o que não aparece nas abas. v12.7: nada de folha — cada aba (Mês, Patrimônio, Plano) tem a chave "Resumo ·
// Detalhes" no topo, e o Detalhes mostra só os assuntos daquela aba, nos quadros da própria aba (Bruno: "tem que ser
// exatamente detalhes da aba que eu estou selecionando").
// Funções puras JSON → objeto (testáveis em Node) e o desenho. Não importa do app.js nem do telas.js.
import { brl, brl0, esc } from './graficos.js';
import { blocoCv, colunasCv, linhaCv, linkCv, listaCv, secaoCv } from './carvao.js';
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
const f1 = v => Number(v).toFixed(1).replace('.', ',');
const n1 = v => String(Math.round(v * 10) / 10).replace('.', ',');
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

// ---------- a nota da carteira no fechamento de cada mês (score_historico da carteira) ----------
// { 'AAAA-MM': { total, reserva (até 30), aderencia (até 40), disciplina (até 30), nota } }
export function notaMesAMes(cart) {
  const h = cart?.score_historico || {};
  const pts = Object.keys(h).filter(k => /^\d{4}-\d{2}$/.test(k) && Number.isFinite(h[k]?.total)).sort()
    .map(k => ({ mes: k, total: h[k].total, reserva: h[k].reserva, aderencia: h[k].aderencia, disciplina: h[k].disciplina, nota: String(h[k].nota || '') }));
  return pts.length ? pts : null;
}

// ---------- quanto vai dar para aportar nos próximos meses (capacidadeAporte do caixa) ----------
// sobraSegura = o que dá para investir no mês sem deixar a conta abaixo da reserva no pior dia (o Claude calcula no caixa)
export function aporteMesAMes(dados) {
  const l = (dados?.capacidadeAporte?.meses || []).filter(x => /^\d{4}-\d{2}$/.test(x?.mes) && Number.isFinite(x.sobraSegura));
  if (!l.length) return null;
  const total = centavos(soma(l.map(x => Math.max(0, x.sobraSegura))));
  return { meses: l, total, zerados: l.filter(x => x.sobraSegura <= 0).map(x => x.mes), calculadoEm: String(dados.capacidadeAporte.calculadoEm || '') };
}

// ---------- os assuntos de cada aba ----------
// { id, aba, titulo, num, sub, tom, frase, curto, completo, qtd }: `curto` é o que o quadro mostra; `completo`, o que
// aparece no "Ver tudo" (no próprio quadro, sem folha); sem `completo`, o quadro já é tudo.
export const ABAS_DETALHES = ['mes', 'carteira', 'analises'];
export function assuntosDetalhes(m, dados, cart, { github = false } = {}) {
  const out = [];
  const tenta = f => { try { const a = f(); if (a) out.push(a); } catch (e) { console.warn('Detalhes:', e); } };
  const cab = (nome, resto) => `<p class="cv-resumo"><b>${esc(nome)}</b> · ${resto}</p>`;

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
    const qtd = soma(comp.grupos.map(g => g.itens.length));
    const nItens = n => `${n} ${n === 1 ? 'item' : 'itens'}`;
    return {
      id: 'det-fatura', aba: 'mes', titulo: 'Fatura por dentro', num: brl(comp.total), sub: nItens(qtd), qtd,
      frase: `O maior pedaço é <b>${esc(maior.nome.toLowerCase())}</b>: ${esc(brl(maior.total))} (${pctBr(comp.total ? maior.total / comp.total : 0)}).`,
      curto: listaCv(comp.grupos.map(g => linhaCv({ titulo: g.nome, sub: nItens(g.itens.length), valor: esc(brl(g.total)), valorSub: pctBr(comp.total ? g.total / comp.total : 0) }))),
      completo: comp.grupos.map(g => `${cab(g.nome, `${esc(brl(g.total))} · ${nItens(g.itens.length)}`)}${listaCv(g.itens.map(linha))}`).join(''),
    };
  });

  tenta(() => { // as faturas fechadas, mês a mês
    const f = faturasMesAMes(dados);
    if (!f) return null;
    const cols = f.meses.map(x => ({ rotulo: x.mes.slice(0, 3).toLowerCase(), valor: x.valor, destaque: x === f.maior, dica: `${x.mes}: ${brl(x.valor)}` }));
    return {
      id: 'det-faturas', aba: 'mes', titulo: 'Faturas mês a mês', num: brl(f.media), sub: `média de ${f.meses.length}`, qtd: f.meses.length,
      frase: `A maior foi a de <b>${esc(f.maior.mes.toLowerCase())}</b>: ${esc(brl(f.maior.valor))}. Em "Ver tudo", o que mais pesou em cada uma.`,
      curto: colunasCv(cols, { rotulo: 'Faturas fechadas, mês a mês' }),
      completo: colunasCv(cols, { rotulo: 'Faturas fechadas, mês a mês' }) + listaCv([...f.meses].reverse().map(x => linhaCv({
        titulo: x.mes, sub: esc(x.cats.map(c => `${nomeCategoria(c.cat)} ${brl(c.valor)}`).join(' · ')), valor: esc(brl(x.valor)),
        valorSub: x.valor > f.media ? `${esc(brl(x.valor - f.media))} acima da média` : `${esc(brl(f.media - x.valor))} abaixo da média`,
      }))),
    };
  });

  tenta(() => { // quanto vai dar para aportar, mês a mês
    const a = aporteMesAMes(dados);
    if (!a) return null;
    const zer = a.zerados.map(mesCurto);
    const graf = colunasCv(a.meses.map(x => ({ rotulo: mesCurto(x.mes).slice(0, 3), valor: Math.max(0, x.sobraSegura), dica: `${mesCurto(x.mes)}: ${brl(x.sobraSegura)}` })), { rotulo: 'Quanto dá para aportar, mês a mês' });
    return {
      id: 'det-aporte', aba: 'analises', titulo: 'Quanto vai dar para aportar', num: brl0(a.total), sub: `em ${a.meses.length} ${a.meses.length === 1 ? 'mês' : 'meses'}`, qtd: a.meses.length,
      frase: `Somando os próximos ${a.meses.length} meses, dá para investir <b>${esc(brl0(a.total))}</b> sem deixar a conta abaixo da reserva${zer.length ? `. Em <b>${esc(zer.join(', '))}</b> não sobra nada` : ''}.`,
      curto: graf,
      completo: `${graf}${listaCv(a.meses.map(x => linhaCv({ titulo: mesCurto(x.mes), valor: esc(brl(Math.max(0, x.sobraSegura))), valorSub: x.sobraSegura <= 0 ? 'não sobra' : '' })))}${a.calculadoEm ? `<p class="cv-nota">Calculado pelo Claude em ${esc(ddmm(a.calculadoEm))}, no fechamento do caixa.</p>` : ''}`,
    };
  });

  if (!cart) return out;

  tenta(() => { // a nota da carteira, mês a mês
    const pts = notaMesAMes(cart);
    if (!pts) return null;
    const ult = pts[pts.length - 1], pri = pts[0];
    const graf = colunasCv(pts.slice(-8).map(p => ({ rotulo: mesCurto(p.mes).slice(0, 3), valor: p.total, destaque: p === ult, dica: `${mesCurto(p.mes)}: ${n1(p.total)}` })), { formato: v => n1(v), rotulo: 'Nota da carteira, mês a mês' });
    const dir = pts.length < 2 ? '' : ult.total > pri.total ? `Subiu de ${n1(pri.total)} em ${mesCurto(pri.mes)} para <b>${n1(ult.total)}</b> em ${mesCurto(ult.mes)}` : ult.total < pri.total ? `Caiu de ${n1(pri.total)} em ${mesCurto(pri.mes)} para <b>${n1(ult.total)}</b> em ${mesCurto(ult.mes)}` : `Ficou em <b>${n1(ult.total)}</b> desde ${mesCurto(pri.mes)}`;
    return {
      id: 'det-nota', aba: 'analises', titulo: 'Nota da carteira mês a mês', num: n1(ult.total), sub: 'de 100', qtd: pts.length,
      frase: `${dir ? `${dir}. ` : ''}A nota soma reserva (até 30), alvos da estratégia (até 40) e disciplina nos resgates (até 30).`,
      curto: graf,
      completo: graf + listaCv([...pts].reverse().map(p => linhaCv({
        titulo: mesCurto(p.mes), sub: esc([`reserva ${n1(p.reserva ?? 0)}`, `alvos ${n1(p.aderencia ?? 0)}`, `disciplina ${n1(p.disciplina ?? 0)}`].join(' · ') + (p.nota ? ` — ${p.nota}` : '')), valor: esc(n1(p.total)),
      }))),
    };
  });

  tenta(() => { // ganhos e perdas de cada ativo
    const g = ganhosPorAtivo(cart);
    if (!g) return null;
    const linha = i => linhaCv({ titulo: i.nome, sub: esc(`${i.rotulo} · custou ${brl(i.custo)}`), valor: `<span class="${i.ganho < 0 ? 'cai' : 'sobe'}">${esc(sinal(i.ganho))}</span>`, valorSub: esc(`${i.pct > 0 ? '+' : i.pct < 0 ? '−' : ''}${pctBr(Math.abs(i.pct))}`), attr: `data-ativo-abrir="${esc(i.chave)}"` });
    const ganhos = g.itens.filter(i => i.ganho >= 0), perdas = g.itens.filter(i => i.ganho < 0);
    const mexeram = [...g.itens].sort((a, b) => Math.abs(b.ganho) - Math.abs(a.ganho)).slice(0, 4);
    return {
      id: 'det-ganhos', aba: 'carteira', titulo: 'Ganhos e perdas por ativo', num: sinal(g.total), sub: 'desde a compra', tom: g.total < 0 ? 'cai' : 'sobe', qtd: g.itens.length,
      frase: `${g.itens.length} ativos com preço médio. Quem mais ajudou: <b>${esc(g.melhor.nome)}</b>${g.pior.ganho < 0 ? `. Quem mais pesou: <b>${esc(g.pior.nome)}</b>` : ''}.${g.itens.length > 4 ? ' Aqui só os que mais mexeram.' : ''}`,
      curto: g.itens.length > 4 ? listaCv(mexeram.map(linha)) : '',
      completo: `${ganhos.length ? `${cab('Ganhando', esc(sinal(soma(ganhos.map(i => i.ganho)))))}${listaCv(ganhos.map(linha))}` : ''}${perdas.length ? `${cab('Perdendo', esc(sinal(soma(perdas.map(i => i.ganho)))))}${listaCv(perdas.map(linha))}` : ''}<p class="cv-nota">Fundos de renda fixa não têm preço médio e ficam de fora. Dividendos não entram: aqui é só o preço.</p>`,
    };
  });

  tenta(() => { // renda passiva × contas do mês
    const r = rendaPassiva(dados, cart, (m?.c?.fixas || 0) + (m?.c?.variaveis || 0));
    if (!r) return null;
    const serie = r.serie.slice(-8);
    const fechados = serie.length > 1 ? serie.slice(0, -1) : serie;
    const media = soma(fechados.map(x => x.dividendos)) / (soma(fechados.map(x => x.custo)) || 1);
    const linha = x => linhaCv({ titulo: `${mesCurto(x.mes)}${x.mes === dados.periodo ? ' (até agora)' : ''}`, sub: esc(`${brl(x.dividendos)} de dividendos · contas ${brl(x.custo)}`), valor: esc(pctBr(x.pct, 1)) });
    const lista = [...serie].reverse();
    return {
      id: 'det-renda', aba: 'carteira', titulo: 'Renda × contas', num: pctBr(media, 1), sub: 'das contas', qtd: lista.length,
      frase: `Na média dos meses fechados, os dividendos pagam <b>${pctBr(media, 1)}</b> das contas.`,
      curto: listaCv(lista.slice(0, 3).map(linha)),
      completo: lista.length > 3 ? listaCv(lista.map(linha)) : '',
    };
  });

  tenta(() => { // a parte em dólar, mês a mês
    const d = dolarMesAMes(cart);
    if (!d) return null;
    const ult = d.pontos[d.pontos.length - 1];
    const pts = d.pontos.slice(-8);
    return {
      id: 'det-dolar', aba: 'carteira', titulo: 'Em dólar mês a mês', num: `${f1(ult.pct)}%`, sub: d.alvo != null ? `meta ${d.alvo}%` : 'do patrimônio',
      frase: d.alvo != null ? `Hoje <b>${f1(ult.pct)}%</b> do patrimônio está em dólar. A meta é ${d.alvo}%${d.prazo ? ` até ${esc(mesCurto(d.prazo))}` : ''}.` : `Hoje <b>${f1(ult.pct)}%</b> do patrimônio está em dólar.`,
      curto: colunasCv(pts.map(p => ({ rotulo: mesCurto(p.mes).slice(0, 3), valor: Math.round(p.pct * 10) / 10, destaque: p === ult, dica: `${mesCurto(p.mes)}: ${f1(p.pct)}% · ${brl(p.valor)}` })), { formato: v => `${n1(v)}%`, rotulo: 'Parte em dólar, mês a mês' }),
      completo: '',
    };
  });

  tenta(() => { // quanto dá para sacar
    const l = liquidezCarteira(cart);
    if (!l) return null;
    const nome = g => g.texto.replace(/^./, c => c.toUpperCase());
    return {
      id: 'det-saque', aba: 'carteira', titulo: 'Quanto dá para sacar', num: brl(l.ate2), sub: 'em até 2 dias úteis', qtd: soma(l.grupos.map(g => g.itens.length)),
      frase: `Pedindo o resgate hoje, <b>${esc(brl(l.ate2))}</b> caem na conta em até 2 dias úteis${l.ate2 < l.total ? `. O resto (${esc(brl(l.total - l.ate2))}) demora mais` : ', ou seja, a carteira toda'}.`,
      curto: listaCv(l.grupos.map(g => linhaCv({ titulo: nome(g), sub: g.acumulado !== g.total ? esc(`${brl(g.acumulado)} somando os mais rápidos`) : '', valor: esc(brl(g.total)) }))),
      completo: l.grupos.map(g => `${cab(nome(g), esc(brl(g.total)))}${listaCv(g.itens.map(i => linhaCv({ titulo: i.nome, valor: esc(brl(i.valor)), attr: `data-ativo-abrir="${esc(i.chave)}"` })))}`).join(''),
    };
  });
  return out;
}

// A chave do topo da aba: Resumo (a aba de sempre) ou Detalhes. Rádios, como a vista do Mês; o app.js guarda a escolha.
export function chaveDetalhes(aba, detalhes) {
  const op = (v, r) => `<label class="seg11-op"><input type="radio" name="det-${aba}" value="${v}"${(v === 'detalhes') === !!detalhes ? ' checked' : ''}><span>${r}</span></label>`;
  return `<div class="seg11 chave-det" role="radiogroup" aria-label="Ver a aba">${op('resumo', 'Resumo')}${op('detalhes', 'Detalhes')}</div>`;
}

// Os assuntos de uma aba, nos quadros da aba (título + quadro, filhos diretos de .app-aba: o computador encaixa em 2
// colunas). "Ver tudo" abre o resto no próprio quadro (data-abrir, estado.abertos).
export function htmlDetalhesDaAba(aba, assuntos, abertos = new Set()) {
  const meus = assuntos.filter(a => a.aba === aba);
  if (!meus.length) return `${secaoCv('Detalhes')}${blocoCv('<p class="cv-nota">Ainda não há dados para os detalhes desta aba.</p>')}`;
  return meus.map(a => {
    if (!a.curto) a = { ...a, curto: a.completo, completo: '' }; // pouco item: o quadro já mostra tudo
    const aberto = !!a.completo && abertos.has(a.id);
    const link = !a.completo ? '' : aberto ? linkCv('Ver menos', `data-fechar="${a.id}"`) : linkCv(`Ver tudo${a.qtd ? ` (${a.qtd})` : ''}`, `data-abrir="${a.id}"`);
    const num = `<span class="cv-nota num-det"><b${a.tom ? ` class="${a.tom}"` : ''}>${esc(a.num)}</b> ${esc(a.sub)}</span>`;
    return `${secaoCv(a.titulo, { id: `v10-${a.id}`, link: num })}${blocoCv(`<p class="cv-texto">${a.frase}</p>${aberto ? a.completo : a.curto}${link}`, 'det-cv')}`;
  }).join('');
}
