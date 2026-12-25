// O Hoje. resumoHoje (v10.2) = os dados puros do dia (testável em Node): a leitura, caixa, cartão, carteira, agenda, o que
// fazer e para onde vai; htmlHojeV11 (v11.0) = o desenho da Meia-noite, um briefing. Não importa do app.js nem do telas.js.
import { brl, brl0, esc } from './graficos.js';
import { posicao, reserva } from './carteira.js';
import { resultadoDoMes } from './investimentos.js';
import { alocacaoVsAlvo } from './estrategia.js';
import { metaDoCartao, rendaPassiva, ritmoLivre } from './indicadores.js';
import { contaDoPasso, tickerDividendo } from './lancamentos.js';
import { mesDeHoje, proximasContas } from './resumo.js';
import { saudeCarteira } from './v10.js';
import { ALCA } from './ordenar.js';
import { cobrancasEmDobro, textoDobro } from './extrato.js';
import { linhasDoPadrao } from './padroes.js';
import { paraFazer } from './fazer.js';
import { limiteDoCartao } from './cartao.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const pad = n => String(n).padStart(2, '0');
const maiuscula = s => s.charAt(0).toUpperCase() + s.slice(1);
// curto para frase e cartão: "R$ 18,5 mil" de 10 mil para cima, senão sem centavos
export const curto = v => {
  const a = Math.abs(v);
  return a >= 10000 ? `R$ ${(a / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : brl0(a);
};
const sinal = v => `${v < 0 ? '−' : '+'}${curto(v)}`;
// "Fatura do cartão (ciclo novembro)" → "Fatura do cartão"; "Salário — 2ª parcela" fica
const nome = d => String(d || '').replace(/\s*\([^)]*\)/g, '').trim();
const nomeDoDia = d => nome(d).split(' — ')[0].toLowerCase();

// m: motor (c, tl, p12, plp); ctx: contexto(); linhas: linhasDoHoje; extras: [{tom, texto, attr}] (fechamento etc.)
export function resumoHoje(m, dados, cart, ctx, { linhas = [], extras = [], hoje = '', github = false } = {}) {
  // v13.1: mês virado sem o fechamento: o dia a dia é o do mês de hoje (projeção), não o último dia do mês que acabou
  const novo = mesDeHoje(m, ctx), c = m.c || {}, porDia = novo?.porDia || m.tl?.porDia || [];
  const dia = novo ? novo.dia : ctx.mesPassou ? porDia.length : Math.min(Math.max(1, ctx.diaHoje), porDia.length);
  const limite = limiteDoCartao(dados);

  // Caixa: hoje, fim do mês, o menor saldo daqui em diante e a curva
  const daqui = porDia.slice(dia - 1);
  const caixa = porDia.length ? {
    hoje: porDia[dia - 1]?.saldo ?? 0,
    fecha: porDia[porDia.length - 1].saldo,
    pior: daqui.reduce((a, b) => (b.saldo < a.saldo ? b : a), daqui[0] || porDia[0]),
    pontos: porDia.map(p => p.saldo), diaHoje: ctx.mesPassou && !novo ? null : dia,
  } : null;

  // Cartão: o que já foi, a meta e para onde o ritmo leva
  const vence = dados.calendario?.faturaCartao;
  const cartao = {
    fatura: c.itau || 0, limite, ritmo: c.itauProjetado || 0, acima: c.acimaProj || 0, cabe: c.margemAteLimite ?? Math.max(0, limite - (c.itau || 0)),
    porDia: c.tetoPorDia || 0, vence: vence ? `${pad(vence)}/${pad(ctx.mes === 12 ? 1 : ctx.mes + 1)}` : '',
  };

  // Carteira: total, mercado no mês, os últimos 13 meses e os dividendos do mês (pelo caixa; sem eles, pela carteira)
  let carteira = null, faixa = null;
  if (cart) {
    try {
      const p = posicao(cart);
      const hist = Object.keys(cart.historico_mensal || {}).sort().map(k => { const h = cart.historico_mensal[k]; return { mes: k, v: h.patrimonio_total ?? h.patrimonio_parcial ?? 0 }; }).filter(x => x.v > 0);
      if (hist.length && hist[hist.length - 1].mes === dados.periodo) hist[hist.length - 1].v = p.total; else hist.push({ mes: dados.periodo, v: p.total });
      const divs = (dados.receitas || []).filter(r => tickerDividendo(r.descricao)).reduce((s, r) => s + (r.valor || 0), 0);
      carteira = { total: p.total, mercado: Number(resultadoDoMes(cart)?.mercado) || 0, meses: hist.slice(-13), dividendos: divs || p.h?.dividendos || 0 };
      const aloc = alocacaoVsAlvo(cart);
      const fiel = aloc ? saudeCarteira(aloc, reserva(cart)).fiel : null;
      const dolar = aloc?.linhas.find(l => l.classe === 'dolar');
      let rp = null;
      // o mês aberto ainda não recebeu todos os dividendos: a média dos 3 últimos fechados (como em linhasDoHoje)
      try {
        const sr = rendaPassiva(dados, cart, (c.fixas || 0) + (c.variaveis || 0))?.serie || [];
        const f3 = sr.slice(0, -1).slice(-3), custo = f3.reduce((s, x) => s + x.custo, 0);
        rp = custo ? f3.reduce((s, x) => s + x.dividendos, 0) / custo : sr.length ? sr[sr.length - 1].pct : null;
      } catch { /* sem histórico */ }
      faixa = [
        fiel != null && { rotulo: 'No alvo', valor: `${fiel}%`, pct: fiel },
        dolar && { rotulo: 'Em dólar', valor: `${String(Math.round(dolar.pct * 10) / 10).replace('.', ',')}%`, extra: ` /${dolar.alvo}`, pct: dolar.alvo ? Math.min(100, (dolar.pct / dolar.alvo) * 100) : 0, brasa: true },
        rp != null && { rotulo: 'Renda passiva', valor: `${String(Math.round(rp * 1000) / 10).replace('.', ',')}%`, extra: ' do custo', pct: Math.min(100, rp * 100) },
      ].filter(Boolean);
    } catch { carteira = null; }
  }

  // Agenda: hoje e os próximos dias com movimento (o resto do mês pelo painel, depois o mês seguinte da projeção)
  const dias = [];
  const ponha = (ano, mes, d, evs, saldo) => {
    const itens = evs.filter(e => Math.abs(e.valor) >= 50).sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor));
    if (!itens.length) return;
    const total = itens.reduce((s, e) => s + e.valor, 0), entra = itens.filter(e => e.valor > 0).reduce((s, e) => s + e.valor, 0);
    const saidas = itens.filter(e => e.valor < 0);
    const titulo = entra > -saidas.reduce((s, e) => s + e.valor, 0) ? 'Dia de receber' : maiuscula(saidas.slice(0, 2).map(e => nomeDoDia(e.desc)).join(' e '));
    dias.push({ data: `${ano}-${pad(mes)}-${pad(d)}`, dia: pad(d), sem: SEM[new Date(ano, mes - 1, d).getDay()], quando: `${pad(d)}/${pad(mes)}`, titulo, total,
      itens: itens.slice(0, 5).map(e => ({ nome: nome(e.desc), valor: e.valor })), mais: Math.max(0, itens.length - 5), saldo: Number.isFinite(saldo) ? saldo : null });
  };
  const { ano: anoH, mes: mesH } = novo || ctx;
  if (!ctx.mesPassou || novo) for (const p of daqui) ponha(anoH, mesH, p.dia, (p.eventos || []).filter(e => e.status !== 'confirmado'), p.saldo);
  const prox = novo ? novo.depois : m.p12?.meses?.[0];
  if (prox) for (const p of prox.porDia || []) ponha(prox.ano, prox.mes, p.dia, p.eventos || [], p.saldo);
  const hojeIso = `${anoH}-${pad(mesH)}-${pad(dia)}`;
  const agenda = dias.slice(0, 6);
  if ((!ctx.mesPassou || novo) && agenda[0]?.data !== hojeIso) {
    agenda.unshift({ data: hojeIso, dia: pad(dia), sem: SEM[new Date(anoH, mesH - 1, dia).getDay()], quando: 'hoje', titulo: 'Hoje', total: 0, itens: [], mais: 0,
      vazio: agenda[0] ? `Nada vence hoje. Próximo: ${agenda[0].sem}, ${agenda[0].quando}.` : 'Nada vence hoje.' });
    agenda.splice(6);
  }

  // Para fazer (no máximo 3): fechamento, passos do plano da semana, o cartão e o resto do que pede atenção
  const fazer = extras.filter(e => e.tom !== 'info').map(e => ({ titulo: e.texto, sub: e.sub || '', tom: e.tom, attr: e.attr }));
  const passos = cart?.plano_acao?.passos || [];
  // tocar no passo abre a conta dele (v12.9) ou as Decisões do Plano, onde ele mora
  const ir = p => { const k = contaDoPasso(p, dados); return k && github ? `data-conta="${esc(`${k.lista}|${k.id}`)}"` : 'data-ir-aba="analises/decisoes"'; };
  const lim = hoje && new Date(Date.parse(`${hoje}T12:00:00Z`) + 7 * 864e5).toISOString().slice(0, 10);
  // v12.9: a conta que já venceu vem antes de tudo; a que é um passo do plano aparece uma vez só (pagar conclui os dois)
  let vencidas = [];
  try { vencidas = proximasContas(m, dados, hoje ? new Date(`${hoje}T12:00:00`) : new Date(), { vencidas: true }).filter(x => x.vencida); } catch { /* sem agenda */ }
  // mês virado: quem publica confere tudo de uma vez em "Abrir janeiro" (v14.0); os outros veem uma linha só
  if (ctx.mesPassou && (github || vencidas.length > 1)) {
    if (!github) fazer.push({ titulo: `${vencidas.length} contas de ${MESES[ctx.mes - 1]} ainda abertas`, sub: 'o mês novo abre quando elas forem conferidas', tom: 'atencao', attr: 'data-ir-aba="mes/agenda"' });
    vencidas = [];
  }
  for (const x of vencidas.filter(v => v.valor < 0)) fazer.push({ titulo: `Pagar ${nome(x.desc)}`, sub: `venceu em ${pad(x.dia)}/${pad(ctx.mes)} · ${brl(-x.valor)}`, tom: 'ruim', attr: github ? `data-pagar="${esc(`${x.lista}|${x.item}`)}"` : 'data-ir-aba="mes/agenda"' });
  const aReceber = vencidas.filter(v => v.valor > 0);
  if (aReceber.length) fazer.push({ titulo: aReceber.length === 1 ? `Conferir se entrou: ${nome(aReceber[0].desc)}` : `Conferir ${aReceber.length} entradas que já passaram do dia`, sub: aReceber.map(x => `${brl(x.valor)} no dia ${x.dia}`).join('; '), tom: 'atencao', attr: github && aReceber.length === 1 ? `data-pagar="${esc(`${aReceber[0].lista}|${aReceber[0].item}`)}"` : 'data-ir-aba="mes/agenda"' });
  const jaNaLista = x => { const k = contaDoPasso(x, dados); return !!k && vencidas.some(v => v.lista === k.lista && v.item === k.id); };
  // o passo que já é o aporte do mês não aparece duas vezes: fica o aporte, com a data que o plano marcou
  const doMes = new Set((cart?.plano_aportes || []).filter(a => a.mes === dados.periodo).map(a => a.ativo));
  const temAporte = linhas.some(l => l.acao?.attr === 'data-aporte-plano');
  const passoDoAporte = temAporte ? passos.find(x => !/conclu|decidid|cancel/i.test(x.status || '') && Number(x.valor) > 0 && String(x.quando || '').startsWith(dados.periodo) && !/resgat|vend/i.test(x.titulo || '') && ativosDoPasso(x).some(k => doMes.has(k))) : null;
  passos.filter(x => x !== passoDoAporte && !jaNaLista(x) && !/conclu|decidid|cancel/i.test(x.status || '') && /^\d{4}-\d{2}-\d{2}/.test(x.quando || '') && (!lim || x.quando.slice(0, 10) <= lim))
    .sort((a, b) => a.quando.localeCompare(b.quando)).slice(0, 2).forEach(p => {
      const q = p.quando.slice(0, 10), atrasado = hoje && q < hoje, feito = pareceFeito(p, cart);
      fazer.push(feito
        ? { titulo: p.titulo, sub: `parece feito: ${feito.tipo} de ${brl(feito.valor)} em ${feito.data.slice(8, 10)}/${feito.data.slice(5, 7)}${github ? ' · toque no círculo para marcar' : ''}`, tom: 'info', attr: ir(p), passo: github ? p.n : null }
        : { titulo: p.titulo, sub: `${q === hoje ? 'hoje' : `${atrasado ? 'era ' : ''}${q.slice(8, 10)}/${q.slice(5, 7)}`}${p.valor ? ` · ${brl(p.valor)}` : ''} · do plano`,
          tom: atrasado ? 'ruim' : 'info', attr: ir(p), passo: github ? p.n : null });
    });
  // v14.1: e o que o Claude anotou com data desta semana (a lista inteira, sem repetir, está em Plano › Para fazer)
  const tudo = paraFazer(dados, cart, hoje || hojeIso, { vencidas }).filter(x => !x.feito);
  for (const x of tudo.filter(x => x.tipo === 'pendencia' && x.quando && lim && x.quando <= lim)) fazer.push({ titulo: x.titulo, sub: `${x.quando === hoje ? 'hoje' : `${x.quando < hoje ? 'era' : 'até'} ${x.quando.slice(8, 10)}/${x.quando.slice(5, 7)}`} · do Claude`, tom: x.quando < hoje ? 'ruim' : 'info', attr: 'data-ir-aba="analises/decisoes"' });
  // v11.6 (pedido do Bruno): o aporte do mês (plano_aportes) quando chega o dia seguro — tocar abre o Investir já preenchido
  const aporte = linhas.find(l => l.acao?.attr === 'data-aporte-plano');
  if (aporte) fazer.push({ titulo: `Investir o ${String(aporte.texto).split(' · ')[0].replace(/^Aporte do mês/, 'aporte do mês:')}`, sub: passoDoAporte && hoje && passoDoAporte.quando.slice(0, 10) > hoje ? `o plano marca ${passoDoAporte.quando.slice(8, 10)}/${passoDoAporte.quando.slice(5, 7)} · hoje já caberia na conta` : 'hoje já dá sem apertar a conta', tom: 'info', urgente: !(passoDoAporte && hoje && passoDoAporte.quando.slice(0, 10) > hoje), aporteMes: true, attr: github ? 'data-aporte-plano' : 'data-aba="carteira"' });
  if (!ctx.mesPassou && limite && cartao.ritmo > limite) {
    const mt = metaDoCartao(c, dados);
    fazer.push(mt ? { titulo: `Cartão: até ${brl0(mt.porDia)} por dia até fechar`, sub: `fecha em ${brl0(mt.alvo)}${mt.ritmo > mt.alvo ? ` em vez de ${brl0(mt.ritmo)}` : ''} · já passou ${brl0(cartao.fatura - limite)} da meta`, tom: 'atencao', attr: 'data-ir-aba="mais/cartao"' }
      : c.limiteJaRompido || cartao.fatura > limite
      ? { titulo: `O cartão já passou ${brl(cartao.fatura - limite)} da meta`, sub: `no ritmo de hoje fecha em ${brl(cartao.ritmo)}`, tom: 'ruim', attr: 'data-aba="cartao"' }
      : { titulo: `Segurar o cartão em ${brl(cartao.porDia)} por dia`, sub: `até o fechamento · senão passa ${brl(cartao.acima)} da meta`, tom: 'atencao', attr: 'data-aba="cartao"' });
  }
  // v11.22: compra que aparece duas vezes na fatura aberta (mesma loja, mesmo valor, até 3 dias)
  let dobro = [];
  try { dobro = ctx.mesPassou ? [] : cobrancasEmDobro(dados); } catch { /* sem fatura */ }
  if (dobro.length) fazer.push({ titulo: dobro.length === 1 ? `Conferir ${dobro[0].descricao.replace(/\s*\([^)]*\)/g, '')} em dobro no cartão` : `Conferir ${dobro.length} compras em dobro no cartão`, sub: dobro.map(textoDobro).join('; '), tom: 'atencao', attr: 'data-aba="cartao"' });
  for (const l of linhas) if ((l.tom === 'ruim' || l.tom === 'atencao') && !/^Plano:/.test(l.texto)) fazer.push({ titulo: l.texto, sub: '', tom: l.tom, attr: l.attr || `data-ir-aba="${esc(l.ir || 'inicio')}"` });
  const feitos = passos.filter(x => /conclu/i.test(x.status || '')).length;
  const plano = passos.length ? { feitos, total: passos.filter(x => !/cancel/i.test(x.status || '')).length } : null;

  // Para onde vai: a conta nos próximos 12 meses (fim de cada mês e o pior dia) e o patrimônio lá na frente
  const meses = (m.p12?.meses || []).map(x => { const s = (x.porDia || []).map(d => d.saldo); return { label: x.label, fim: s.length ? s[s.length - 1] : x.abertura, piso: s.length ? Math.min(...s) : x.abertura }; });
  const ultLP = m.plp?.meses?.[m.plp.meses.length - 1];
  const rumo = meses.length && caixa ? {
    meses, conta: meses[meses.length - 1].fim, contaLabel: meses[meses.length - 1].label, porMes: (meses[meses.length - 1].fim - caixa.fecha) / meses.length,
    piso: Math.min(...meses.map(x => x.piso)), patrimonio: ultLP ? { valor: ultLP.patrimonio, label: `${ultLP.mesLabel}/${ultLP.ano}`.toLowerCase() } : null,
  } : null;

  // a leitura do dia: como o mês fecha e o ponto que mais pede cuidado
  let leitura = null;
  if (caixa) {
    const mesNome = maiuscula(MESES[mesH - 1]);
    const t1 = caixa.fecha < 0 ? `${mesNome} fecha no vermelho.` : caixa.pior.saldo < 0 ? `${mesNome} fecha no positivo, mas aperta antes.` : `${mesNome} fecha bem.`;
    const cartaoMal = !ctx.mesPassou && limite && cartao.ritmo > limite;
    const atrasado = fazer.find(f => f.passo !== undefined && f.tom === 'ruim');
    const t2 = cartaoMal ? 'O ponto fraco é o cartão.' : caixa.pior.saldo < 0 ? `Atenção ao dia ${caixa.pior.dia}.` : atrasado ? 'Tem passo do plano atrasado.' : 'Tudo em dia.';
    const ate = new Date(Date.parse(hojeIso) + 31 * 864e5).toISOString().slice(0, 10); // entrada de daqui a dois meses não é a leitura do dia
    const grande = dias.filter(d => d.total > 0 && d.data <= ate).sort((a, b) => b.total - a.total)[0];
    const frases = [];
    if (grande && grande.total >= 1000) frases.push(`Dia ${grande.data.slice(0, 7) === hojeIso.slice(0, 7) ? Number(grande.dia) : grande.quando} entram <b class="sobe">${esc(curto(grande.itens.filter(i => i.valor > 0).reduce((s, i) => s + i.valor, 0)))}</b>.`);
    if (cartaoMal) frases.push(`No ritmo de hoje, a fatura${cartao.vence ? ` de ${cartao.vence}` : ''} chega a <b class="cai">${esc(brl0(cartao.ritmo))}</b> — ${esc(brl0(cartao.ritmo - limite))} acima da meta.`);
    else if (caixa.pior.saldo < 0) frases.push(`A conta chega a <b class="cai">${esc(brl0(caixa.pior.saldo))}</b> no dia ${caixa.pior.dia}.`);
    leitura = { t1, t2, texto: frases.join(' ') };
  }
  return { mes: mesH, leitura, caixa, cartao, carteira, faixa, agenda, fazer: fazer.slice(0, 3), total: tudo.length, plano, rumo };
}

// ---------- v11.0 (Repaginação 360, Meia-noite): o Hoje como briefing ----------
// O número de cima (o "Livre de verdade", livreDeVerdade em indicadores.js) fica no topo; aqui: uma frase, até 3 coisas
// para fazer hoje, o ritmo do gasto livre e os próximos dias. Os 5 números do consultor vão para a revisão do mês (Plano,
// v11.3). Tocar no número de cima, no ritmo ou num dia abre a gaveta com o porquê (data-detalhe + <template>).
const tpl = (id, titulo, linhas, nota) => `<template id="${id}"><h2 class="detalhe-titulo">${esc(titulo)}</h2><ul class="hj11-det">${linhas.filter(Boolean).map(([n, v, cls = '']) => `<li><span>${esc(n)}</span><b class="${cls}">${esc(v)}</b></li>`).join('')}</ul>${nota ? `<p class="hj11-nota"><b>Claude:</b> ${esc(nota)}</p>` : ''}</template>`;
export function htmlHojeV11({ r, l, c = {}, limite = 0, ctx, github = false, relance = [], desde = null, organizar = false, padroes = [], salario = null, resumoMes = null }) {
  const mesNome = maiuscula(MESES[(r.mes || ctx.mes) - 1]); // v13.1: o mês de hoje, mesmo antes do fechamento
  const p = [];
  // a frase do dia: a sobra já tem dono quando há aportes no plano; o ponto fraco vem da leitura de sempre
  if (r.leitura) {
    const t1 = l.aportes && r.caixa?.fecha > 0 ? `${mesNome} fecha com sobra, mas ela já tem dono: os aportes do plano.` : r.leitura.t1;
    p.push(`<p class="hj11-frase"><b>${esc(t1)}</b> ${esc(r.leitura.t2)}</p>${r.leitura.texto ? `<p class="hj11-sub">${r.leitura.texto}</p>` : ''}`);
  }
  // v12.0: do dia 1 ao 7, o resumo do mês que acabou, com a ação do mês (o resto em Mais)
  if (resumoMes) p.push(`<section class="hj11-sec"><div class="tit-hoje"><h2>Resumo de ${esc(resumoMes.nome)}</h2><button type="button" class="link-cv" data-ir-aba="mais/resumo">Ver tudo</button></div>
    <div class="fz-linha tom-info"><i class="fz-ponto"></i><button type="button" class="fz-txt" ${resumoMes.acao.attr}><b>${esc(resumoMes.acao.titulo)}</b><small>${esc(resumoMes.acao.sub)}</small></button></div>
    <p class="hj11-sub">${esc(`${resumoMes.bem.length} ${resumoMes.bem.length === 1 ? 'coisa foi bem' : 'coisas foram bem'}, ${resumoMes.mal.length} ${resumoMes.mal.length === 1 ? 'foi mal' : 'foram mal'}.`)}</p></section>`);
  // v11.8: o principal de cada aba num relance (tocar leva à aba)
  // v11.11 (H2): o que mudou desde a última visita neste aparelho
  const desdeHtml = desde?.linhas?.length ? `<section class="hj11-desde"><p class="rotulo">Desde a última vez · ${esc(desde.quando)}</p><ul>${desde.linhas.map(x => `<li><span>${esc(x.texto)}</span>${x.valor != null ? `<b class="num ${x.valor < 0 ? 'cai' : x.valor > 0 ? 'sobe' : ''}">${esc(`${x.valor > 0 ? '+' : x.valor < 0 ? '−' : ''}${brl(Math.abs(x.valor))}`)}</b>` : ''}</li>`).join('')}</ul></section>` : '';
  if (relance.length) p.push(organizar
    ? `<div class="rl11-org"><p class="cv-nota">Segure a alça e arraste para pôr na ordem que quiser ${github ? '(vai para os outros aparelhos da família)' : '(vale neste aparelho)'}.</p><div class="rl11 organizando" aria-label="Organizar a faixa">${relance.map(x => `<div class="rl11-item" data-ordem="${esc(x.aba)}">${ALCA}<small>${esc(x.rotulo)}</small><b class="num">${esc(x.valor)}</b></div>`).join('')}</div><button type="button" class="link-cv" data-organizar-relance>Pronto</button></div>`
    : `<div class="rl11-org"><nav class="rl11" aria-label="Num relance">${relance.map(x => `<button type="button" class="rl11-item" data-aba="${esc(x.aba)}"><small>${esc(x.rotulo)}</small><b class="num">${esc(x.valor)}</b>${x.texto ? `<span class="tom-${esc(x.tom || 'neutro')}">${esc(x.texto)}</span>` : ''}</button>`).join('')}</nav><button type="button" class="link-cv rl11-organizar" data-organizar-relance>Organizar</button></div>`);
  if (desdeHtml) p.push(desdeHtml);
  // até 3 coisas para hoje; se os aportes do plano passam do caixa do mês que vem, isso entra em segundo
  // v11.6.2: com o mês que vem negativo, "investir o aporte, hoje já dá" contradizia o "rever" — fica só o "rever"
  const fazer = l.planoPassa ? r.fazer.filter(f => !f.aporteMes) : [...r.fazer];
  if (l.planoPassa) fazer.splice(1, 0, { titulo: 'Antes de investir: rever os aportes do plano', sub: `faltam ${brl0(l.planoPassa)} para caber mantendo a folga de ${brl0(l.folga || 0)} na conta`, tom: 'atencao', attr: 'data-detalhe="det-plano"' });
  // v12.0: a meta do salário (Mais) — só quando o cartão não já pede o seu "por dia" (dois números de dia confundiriam)
  if (salario && !salario.fecha && salario.porDia > 0 && !fazer.some(f => /cart[aã]o/i.test(f.titulo))) fazer.push({ titulo: `Meta do salário: até ${brl0(salario.porDia)} por dia em gastos variáveis`, sub: `no ritmo, faltam ${brl0(salario.falta)} para o salário pagar o mês`, tom: 'atencao', attr: 'data-ir-aba="mais/salario"' });
  const peso = f => (f.tom === 'ruim' ? 0 : f.tom === 'atencao' || f.urgente ? 1 : 2); // o mais urgente primeiro (sort estável)
  const tres = fazer.map((f, i) => ({ f, i })).sort((a, b) => peso(a.f) - peso(b.f) || a.i - b.i).slice(0, 3).map(x => x.f);
  if (tres.length) p.push(`<section class="hj11-sec"><div class="tit-hoje"><h2>Hoje</h2>${r.total ? `<button type="button" class="link-cv" data-ir-aba="analises/decisoes">Tudo para fazer (${r.total})</button>` : `<span>${tres.length} ${tres.length === 1 ? 'coisa' : 'coisas'}</span>`}</div>
    ${tres.map(f => `<div class="fz-linha tom-${f.tom}">${f.passo != null && github ? `<button type="button" class="fz-check" data-passo="${esc(f.passo)}" aria-label="Marcar como feito"></button>` : '<i class="fz-ponto"></i>'}<button type="button" class="fz-txt" ${f.attr || ''}><b>${esc(f.titulo)}</b>${f.sub ? `<small>${esc(f.sub)}</small>` : ''}</button></div>`).join('')}</section>`);
  // v11.30 (pedido do Bruno): o que o app notou comparando com o histórico — os 3 primeiros; a lista inteira fica no Mês
  const notou = padroes.filter(x => !x.fixo).slice(0, 3);
  if (notou.length) p.push(`<section class="hj11-sec"><div class="tit-hoje"><h2>O app notou</h2><button type="button" class="link-cv" data-ir-aba="mes/padroes">Ver todos</button></div>
    ${notou.map((x, i) => `<div class="fz-linha tom-${esc(x.tom)}"><i class="fz-ponto"></i><button type="button" class="fz-txt" data-detalhe="det-padh-${i}"><b>${esc(x.titulo)}</b><small>${esc(x.texto)}</small></button></div>`).join('')}
    ${notou.map((x, i) => tpl(`det-padh-${i}`, x.titulo, linhasDoPadrao(x).map(([n, v, nota]) => [nota ? `${n} · ${nota}` : n, v]), '')).join('')}</section>`);
  // o ritmo do gasto livre (o cartão sem recorrentes e parcelas) contra a linha que fecha na meta
  const rt = ctx.mesPassou ? null : ritmoLivre(c, limite, ctx);
  if (rt) {
    const { livre: livreLimite, dia, gasto, ideal, dif, dias: diasCiclo } = rt, teto = Math.max(livreLimite, gasto) * 1.08 || 1;
    const X = d => 10 + ((d - 1) / Math.max(1, diasCiclo - 1)) * 330, Y = v => 112 - (v / teto) * 96;
    p.push(`<section class="hj11-sec"><div class="tit-hoje"><h2>Ritmo do gasto livre</h2><button type="button" class="link-cv" data-detalhe="det-ritmo">Por quê?</button></div>
      <svg viewBox="0 0 350 132" class="hj11-ritmo" role="img" aria-label="Gasto livre ${esc(brl0(gasto))} até o dia ${dia}; o ritmo que fecha na meta seria ${esc(brl0(ideal))}">
        <line x1="${X(1)}" y1="${Y(0)}" x2="${X(diasCiclo)}" y2="${Y(livreLimite).toFixed(1)}" class="hr-ideal"></line>
        <line x1="${X(1)}" y1="${Y(0)}" x2="${X(dia).toFixed(1)}" y2="${Y(gasto).toFixed(1)}" class="hr-real ${dif > 0 ? 'acima' : ''}"></line>
        <circle cx="${X(dia).toFixed(1)}" cy="${Y(gasto).toFixed(1)}" r="5" class="hr-pt ${dif > 0 ? 'acima' : ''}"></circle>
        <text x="${(X(dia) > 175 ? X(dia) - 10 : X(dia) + 10).toFixed(1)}" y="${(Y(gasto) - 8).toFixed(1)}" text-anchor="${X(dia) > 175 ? 'end' : 'start'}" class="hr-val">${esc(brl0(Math.abs(dif)))} ${dif > 0 ? 'acima' : 'abaixo'} do ritmo</text>
        ${dia > 5 ? `<text x="${X(1)}" y="128" class="hr-eixo">dia 1</text>` : ''}<text x="${X(dia).toFixed(1)}" y="128" text-anchor="${dia > 5 ? (diasCiclo - dia > 5 ? 'middle' : 'end') : 'start'}" class="hr-eixo hj">dia ${dia}</text>${diasCiclo - dia > 5 ? `<text x="${X(diasCiclo)}" y="128" text-anchor="end" class="hr-eixo">dia ${diasCiclo}</text>` : ''}
      </svg>
      <p class="rumo-leg"><span><i class="hr-i ${dif > 0 ? 'acima' : ''}"></i>gasto livre no cartão: ${esc(brl0(gasto))}</span><span><i class="tr"></i>ritmo que fecha na meta</span></p></section>`);
    p.push(tpl('det-ritmo', 'Ritmo do gasto livre', [['Gasto livre até o dia ' + dia, brl(gasto), dif > 0 ? 'cai' : ''], ['O ritmo que fecha na meta', brl(ideal)], ['Livre no mês (meta − já comprometido)', brl(livreLimite)], ['Já comprometido (recorrentes e parcelas)', brl(c.comprometido || 0)]],
      dif > 0 ? `Está ${brl0(dif)} acima do ritmo. Até o fechamento cabem ${brl0(Math.max(0, livreLimite - gasto))}.` : 'Dentro do ritmo: o mês fecha abaixo da meta se continuar assim.'));
  }
  // os próximos dias com movimento (o "Hoje" vazio não entra)
  const dias = r.agenda.filter(d => !d.vazio).slice(0, 7); // v11.8: até 7 (no celular rola de lado)
  if (dias.length) p.push(`<section class="hj11-sec"><div class="tit-hoje"><h2>Próximos</h2><button type="button" class="link-cv" data-ir-aba="mes/agenda">O mês inteiro</button></div>
    <div class="hj11-prox">${dias.map((d, i) => `<button type="button" class="hj11-dia" data-detalhe="det-dia-${i}"><small>${esc(d.sem)}${d.data.slice(5, 7) !== String(r.mes || ctx.mes).padStart(2, '0') ? ` · ${esc(MES3[Number(d.data.slice(5, 7)) - 1])}` : ''}</small><b>${esc(d.dia)}</b><em class="${d.total > 0 ? 'sobe' : d.total < 0 ? 'cai' : ''}">${esc(sinal(d.total))}</em>${d.saldo != null ? `<span class="hj11-fica ${d.saldo < 0 ? 'cai' : ''}">fica ${esc(brl0(d.saldo))}</span>` : ''}</button>`).join('')}</div>
    ${dias.map((d, i) => tpl(`det-dia-${i}`, `${d.titulo} · ${d.quando}`, d.itens.map(it => [it.nome, `${it.valor > 0 ? '+' : '−'}${brl(Math.abs(it.valor))}`, it.valor > 0 ? 'sobe' : '']), d.mais ? `E mais ${d.mais} movimentos pequenos nesse dia.` : '')).join('')}</section>`);
  // as gavetas do número de cima e do plano
  p.push(tpl('det-livre', l.cartao?.passou ? 'O cartão passou da meta' : `Livre de verdade: ${brl0(l.valor)}`, [
    l.cartao && ['Fatura até agora', brl(c.itau || 0)], l.cartao && ['Meta do cartão no mês', brl(limite)], l.cartao && ['Por dia até o fechamento', brl(l.cartao.porDia)],
    l.aportes && ['Aportes do plano ainda por fazer', brl(l.aportes)], l.piso != null && [l.mesPior ? `Pior dia dos próximos 12 meses (${l.mesPior.toLowerCase()})` : 'Pior dia até o fim do mês', brl(l.piso), l.piso < 0 ? 'cai' : ''],
  ], 'A sobra do mês já tem destino (os aportes do plano). O que dá para gastar sem mexer nisso é o que ainda cabe no cartão.'));
  if (l.planoPassa) p.push(tpl('det-plano', 'Os aportes do plano e o caixa', [[l.mesPior ? `Pior dia dos próximos 12 meses (${l.mesPior.toLowerCase()}), sem os aportes` : 'Pior dia até o fim do mês, sem os aportes', brl(l.piso)], ['Aportes do plano ainda por fazer', `−${brl(l.aportes)}`, 'cai'], ['Folga que o caixa pede', `−${brl(l.folga || 0)}`], ['Falta para caber', `−${brl(l.planoPassa)}`, 'cai']],
    'Estimativa pela projeção do painel, supondo que os aportes ainda não foram lançados, olhando o pior dia dos próximos 12 meses. Dividir o maior aporte em dois meses evita o cheque especial.'));
  return `<div class="hoje-cv hj11">${p.join('')}</div>`;
}

// ---------- v11.11: o Hoje da revisão de 02/12 (H2, H3, H5) ----------
// H5: um passo do plano que já tem aporte/resgate parecido lançado (mesmo ativo, valor até 15% diferente, até 20 dias antes
// da data do passo ou depois) "parece feito" — o Bruno confirma no círculo. → { tipo, valor, data } ou null.
const ativosDoPasso = p => String(p?.ativo || p?.valor_ref || '').split(/[\s,]+/).filter(Boolean); // o Claude grava valor_ref
export function pareceFeito(passo, cart) {
  const ativos = ativosDoPasso(passo);
  if (!ativos.length || !(passo.valor > 0) || !/^\d{4}-\d{2}-\d{2}/.test(passo.quando || '')) return null;
  const desde = new Date(Date.parse(`${passo.quando.slice(0, 10)}T12:00:00Z`) - 20 * 864e5).toISOString().slice(0, 10);
  const fluxos = Object.values(cart?.historico_mensal || {}).flatMap(h => h?.fluxos || []).filter(f => ativos.includes(f.ativo) && (f.data || '') >= desde);
  // um passo pode juntar vários ativos ("Tesouro Prefixado e IPCA+"): soma os do mesmo tipo
  for (const tipo of ['aporte', 'resgate']) {
    const fs = fluxos.filter(f => f.tipo === tipo), soma = fs.reduce((s, f) => s + (f.valor || 0), 0);
    if (fs.length && Math.abs(soma - passo.valor) <= passo.valor * 0.15) return { tipo, valor: Math.round(soma * 100) / 100, data: fs.map(f => f.data).sort().at(-1) };
  }
  return null;
}

// H3: o Itaú e a Binance sem atualizar há mais de 3 dias (a data mais nova dos ativos que cada um atualiza).
// ligados = o que este aparelho tem ligado (as chaves ficam em cada navegador). → [{ fonte, dias, texto, sub }]
export function automaticosParados(cart, hoje, ligados = {}) {
  const hm = cart?.historico_mensal || {}, h = hm[Object.keys(hm).sort().at(-1)];
  if (!h || !/^\d{4}-\d{2}-\d{2}$/.test(hoje || '')) return [];
  if (h.status === 'em_andamento' && Object.keys(hm).sort().at(-1) < hoje.slice(0, 7)) return []; // v13.1: mês virado: quem espera é o fechamento, não o Itaú
  const datas = h.ativos_atualizado_em || {}, f = h.fontes_app || {};
  const dias = d => Math.floor((Date.parse(`${hoje}T12:00:00Z`) - Date.parse(`${d.slice(0, 10)}T12:00:00Z`)) / 864e5);
  const out = [];
  for (const [fonte, chaves, nome, onde] of [['itau', f.itau || [], 'Itaú', 'Ligar o Itaú'], ['binance', f.binance || [], 'Binance', 'Ligar a Binance']]) {
    const ult = chaves.map(k => datas[k]).filter(d => /^\d{4}-\d{2}-\d{2}/.test(d || '')).sort().at(-1);
    if (!ult || dias(ult) <= 3) continue;
    out.push({ fonte, dias: dias(ult), texto: `${nome} sem atualizar há ${dias(ult)} dias`,
      sub: ligados[fonte] ? 'abra Atualizar valores para puxar de novo' : `este aparelho não está ligado: + → Atualizar valores → ${onde}` });
  }
  return out;
}

// H2: a foto de cada visita (neste aparelho) e o que mudou desde a anterior. → { quando, linhas: [{ texto, valor }] } ou null
export function fotoDaVisita({ investido = null, conta = null, atualizacoes = 0 } = {}, agora = new Date()) {
  return { em: agora.toISOString(), investido, conta, atualizacoes };
}
export function desdeUltimaVez(antes, agora) {
  if (!antes?.em || !agora) return null;
  const linhas = [];
  const dif = (a, b) => (Number.isFinite(a) && Number.isFinite(b) ? Math.round((b - a) * 100) / 100 : null);
  const di = dif(antes.investido, agora.investido), dc = dif(antes.conta, agora.conta), n = (agora.atualizacoes || 0) - (antes.atualizacoes || 0);
  if (di != null && Math.abs(di) >= 1) linhas.push({ texto: 'Investido', valor: di });
  if (dc != null && Math.abs(dc) >= 1) linhas.push({ texto: 'Na conta', valor: dc });
  if (n > 0) linhas.push({ texto: `${n} ${n === 1 ? 'lançamento ou atualização' : 'lançamentos e atualizações'} no caixa`, valor: null });
  if (!linhas.length) return null;
  const d = new Date(antes.em);
  const quando = d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', ' às');
  return { quando, linhas };
}
