// O Hoje. resumoHoje (v10.2) = os dados puros do dia (testável em Node): caixa, cartão, agenda e o que fazer; htmlHojeV11
// (v11.0) = as listas da tela, um briefing. Não importa do app.js nem do telas.js.
import { brl, brl0, esc } from './graficos.js';
import { metaDoCartao, ritmoLivre } from './indicadores.js';
import { contaDoPasso } from './lancamentos.js';
import { mesDeHoje, proximasContas } from './resumo.js';
import { diaCv, linhaCv, linkCv, listaCv, secaoCv } from './carvao.js';
import { cobrancasEmDobro, textoDobro } from './extrato.js';
import { linhasDoPadrao } from './padroes.js';
import { paraFazer } from './fazer.js';
import { cartaoDoMes } from './cartao.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const pad = n => String(n).padStart(2, '0');
const maiuscula = s => s.charAt(0).toUpperCase() + s.slice(1);
// "Fatura do cartão (ciclo novembro)" → "Fatura do cartão"; "Salário — 2ª parcela" fica
const nome = d => String(d || '').replace(/\s*\([^)]*\)/g, '').trim();
const nomeDoDia = (d, i) => { const t = nome(d).split(' — ')[0]; return i && /^.[a-zà-ú]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t; }; // "DAS" e "Theo" ficam como são

// m: motor (c, tl, p12, plp); ctx: contexto(); linhas: linhasDoHoje; extras: [{tom, texto, attr}] (fechamento etc.)
export function resumoHoje(m, dados, cart, ctx, { linhas = [], extras = [], hoje = '', github = false } = {}) {
  // v13.1: mês virado sem o fechamento: o dia a dia é o do mês de hoje (projeção), não o último dia do mês que acabou
  const novo = mesDeHoje(m, ctx), c = m.c || {}, porDia = novo?.porDia || m.tl?.porDia || [];
  const dia = novo ? novo.dia : ctx.mesPassou ? porDia.length : Math.min(Math.max(1, ctx.diaHoje), porDia.length);
  const k = cartaoDoMes(c, dados), limite = k.limite;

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
    ...k, acima: c.acimaProj || 0, vence: vence ? `${pad(vence)}/${pad(ctx.mes === 12 ? 1 : ctx.mes + 1)}` : '',
  };

  // Agenda: hoje e os próximos dias com movimento (o resto do mês pelo painel, depois o mês seguinte da projeção)
  const dias = [];
  const ponha = (ano, mes, d, evs, saldo) => {
    const itens = evs.filter(e => Math.abs(e.valor) >= 50).sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor));
    if (!itens.length) return;
    const total = itens.reduce((s, e) => s + e.valor, 0), entra = itens.filter(e => e.valor > 0).reduce((s, e) => s + e.valor, 0);
    const saidas = itens.filter(e => e.valor < 0);
    const titulo = entra > -saidas.reduce((s, e) => s + e.valor, 0) ? 'Dia de receber' : maiuscula(saidas.slice(0, 2).map((e, i) => nomeDoDia(e.desc, i)).join(' e '));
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
  for (const x of tudo.filter(x => ['pendencia', 'imposto'].includes(x.tipo) && x.quando && lim && x.quando <= lim)) fazer.push({ titulo: x.titulo, sub: `${x.quando === hoje ? 'hoje' : `${x.quando < hoje ? 'era' : 'até'} ${x.quando.slice(8, 10)}/${x.quando.slice(5, 7)}`} · ${x.tipo === 'imposto' ? brl(x.valor) : 'do Claude'}`, tom: x.quando < hoje ? 'ruim' : 'info', attr: 'data-ir-aba="analises/decisoes"' });
  // v11.6 (pedido do Bruno): o aporte do mês (plano_aportes) quando chega o dia seguro — tocar abre o Investir já preenchido
  const aporte = linhas.find(l => l.acao?.attr === 'data-aporte-plano');
  if (aporte) fazer.push({ titulo: `Investir o ${String(aporte.texto).split(' · ')[0].replace(/^Aporte do mês/, 'aporte do mês:')}`, sub: passoDoAporte && hoje && passoDoAporte.quando.slice(0, 10) > hoje ? `o plano marca ${passoDoAporte.quando.slice(8, 10)}/${passoDoAporte.quando.slice(5, 7)} · hoje já caberia na conta` : 'hoje já dá sem apertar a conta', tom: 'info', urgente: !(passoDoAporte && hoje && passoDoAporte.quando.slice(0, 10) > hoje), aporteMes: true, attr: github ? 'data-aporte-plano' : 'data-aba="carteira"' });
  if (!ctx.mesPassou && limite && cartao.ritmo > limite) {
    const mt = metaDoCartao(c, dados);
    fazer.push(mt ? { titulo: `Cartão: até ${brl0(mt.porDia)} por dia até fechar`, sub: `fecha em ${brl0(mt.alvo)}${mt.ritmo > mt.alvo ? ` em vez de ${brl0(mt.ritmo)}` : ''} · já passou ${brl0(cartao.passou)} da meta`, tom: 'atencao', attr: 'data-ir-aba="mais/cartao"' }
      : cartao.passou
      ? { titulo: `O cartão já passou ${brl(cartao.passou)} da meta`, sub: `no ritmo de hoje fecha em ${brl(cartao.ritmo)}`, tom: 'ruim', attr: 'data-aba="cartao"' }
      : { titulo: `Segurar o cartão em ${brl(cartao.porDia)} por dia`, sub: `até o fechamento · senão passa ${brl(cartao.acima)} da meta`, tom: 'atencao', attr: 'data-aba="cartao"' });
  }
  // v11.22: compra que aparece duas vezes na fatura aberta (mesma loja, mesmo valor, até 3 dias)
  let dobro = [];
  try { dobro = ctx.mesPassou ? [] : cobrancasEmDobro(dados); } catch { /* sem fatura */ }
  if (dobro.length) fazer.push({ titulo: dobro.length === 1 ? `Conferir ${dobro[0].descricao.replace(/\s*\([^)]*\)/g, '')} em dobro no cartão` : `Conferir ${dobro.length} compras em dobro no cartão`, sub: dobro.map(textoDobro).join('; '), tom: 'atencao', attr: 'data-aba="cartao"' });
  for (const l of linhas) if ((l.tom === 'ruim' || l.tom === 'atencao') && !/^Plano:/.test(l.texto)) fazer.push({ titulo: l.texto, sub: '', tom: l.tom, attr: l.attr || `data-ir-aba="${esc(l.ir || 'inicio')}"` });
  return { mes: mesH, hoje: hojeIso, caixa, cartao, agenda, fazer: fazer.slice(0, 3), total: tudo.length };
}

// ---------- o Hoje como briefing (v11.0; sem quadros desde a v15.0) ----------
// O número (o "Livre de verdade", livreDeVerdade em indicadores.js), o ritmo e os 3 fatos ficam no alto (cabeca.js); aqui, as
// listas: o que fazer, os próximos dias e o que mudou. Tocar num dia ou no número de cima abre a gaveta com o porquê.
const tpl = (id, titulo, linhas, nota) => `<template id="${id}"><h2 class="detalhe-titulo">${esc(titulo)}</h2>${listaCv(linhas.filter(Boolean).map(([n, v, cls = '']) => linhaCv({ titulo: n, valor: `<span class="${cls}">${esc(v)}</span>` })))}${nota ? `<p class="cv-nota">${esc(nota)}</p>` : ''}</template>`;
export function htmlHojeV11({ r, l, c = {}, limite = 0, ctx, github = false, desde = null, padroes = [], salario = null, resumoMes = null, ultimo = null }) {
  const p = [];
  // até 3 coisas para hoje; se os aportes do plano passam do caixa do mês que vem, isso entra em segundo
  // v11.6.2: com o mês que vem negativo, "investir o aporte, hoje já dá" contradizia o "rever" — fica só o "rever"
  const fazer = l.planoPassa ? r.fazer.filter(f => !f.aporteMes) : [...r.fazer];
  if (l.planoPassa) fazer.splice(1, 0, { titulo: 'Antes de investir: rever os aportes do plano', sub: `faltam ${brl0(l.planoPassa)} para caber mantendo a folga de ${brl0(l.folga || 0)} na conta`, tom: 'atencao', attr: 'data-detalhe="det-plano"' });
  // v12.0: a meta do salário (Mais) — só quando o cartão não já pede o seu "por dia" (dois números de dia confundiriam)
  if (salario && !salario.fecha && salario.porDia > 0 && !fazer.some(f => /cart[aã]o/i.test(f.titulo))) fazer.push({ titulo: `Meta do salário: até ${brl0(salario.porDia)} por dia em gastos variáveis`, sub: `no ritmo, faltam ${brl0(salario.falta)} para o salário pagar o mês`, tom: 'atencao', attr: 'data-ir-aba="mais/salario"' });
  const peso = f => (f.tom === 'ruim' ? 0 : f.tom === 'atencao' || f.urgente ? 1 : 2); // o mais urgente primeiro (sort estável)
  const tres = fazer.map((f, i) => ({ f, i })).sort((a, b) => peso(a.f) - peso(b.f) || a.i - b.i).slice(0, 3).map(x => x.f);
  // v11.30 (pedido do Bruno): o que o app notou comparando com o histórico, junto do que há para fazer (v15.0): até completar 4 linhas
  const notou = padroes.filter(x => !x.fixo).slice(0, Math.max(1, 4 - tres.length));
  // v15.5: no último dia, fechar (ou reabrir) o mês: sempre à vista, além das 3
  if (tres.length || notou.length || ultimo) p.push(secaoCv('Para fazer', { link: r.total ? linkCv(r.total > tres.length ? `Ver todas (${r.total})` : 'Ver todas', 'data-ir-aba="analises/decisoes"') : '' }), listaCv([
    ...tres.map(f => linhaCv({ marca: f.passo != null && github ? { attr: `data-passo="${esc(f.passo)}"`, rotulo: 'Marcar como feito' } : null, titulo: f.titulo, sub: esc(f.sub || ''), attr: f.attr || '', classe: `tom-${f.tom}` })),
    ...(ultimo ? [linhaCv({ titulo: ultimo[0], sub: esc(ultimo[1]), attr: ultimo[2] })] : []),
    ...notou.map((x, i) => linhaCv({ titulo: x.titulo, sub: `o app notou: ${esc(x.texto)}`, attr: `data-detalhe="det-padh-${i}"`, classe: `tom-${esc(x.tom)}` }))]),
    ...notou.map((x, i) => tpl(`det-padh-${i}`, x.titulo, linhasDoPadrao(x).map(([n, v, nota]) => [nota ? `${n} · ${nota}` : n, v]), '')));
  // v12.0: do dia 1 ao 7, o resumo do mês que acabou, com a ação do mês (o resto em Mais)
  if (resumoMes) p.push(secaoCv(`Resumo de ${resumoMes.nome}`, { link: linkCv('Ver tudo', 'data-ir-aba="mais/resumo"') }), listaCv([linhaCv({ titulo: resumoMes.acao.titulo, sub: esc(resumoMes.acao.sub), attr: resumoMes.acao.attr })]),
    `<p class="cv-nota">${esc(`${resumoMes.bem.length} ${resumoMes.bem.length === 1 ? 'coisa foi bem' : 'coisas foram bem'}, ${resumoMes.mal.length} ${resumoMes.mal.length === 1 ? 'foi mal' : 'foram mal'}.`)}</p>`);
  // os próximos dias com movimento (o "Hoje" vazio não entra)
  const dias = r.agenda.filter(d => !d.vazio).slice(0, 5), mes = String(r.mes || ctx.mes).padStart(2, '0');
  if (dias.length) p.push(secaoCv('Próximos dias', { link: linkCv('O mês inteiro', 'data-ir-aba="mes/agenda"') }), listaCv(dias.map((d, i) => linhaCv({
    icone: diaCv(d.dia, d.data.slice(5, 7) === mes ? d.sem : MES3[Number(d.data.slice(5, 7)) - 1], d.data === r.hoje), titulo: d.titulo, sub: d.saldo != null ? `<span class="${d.saldo < 0 ? 'cai' : ''}">fica ${esc(brl0(d.saldo))}</span>` : '', valor: esc(`${d.total < 0 ? '−' : '+'}${brl0(Math.abs(d.total))}`), attr: `data-detalhe="det-dia-${i}"` }))),
    ...dias.map((d, i) => tpl(`det-dia-${i}`, `${d.titulo} · ${d.quando}`, d.itens.map(it => [it.nome, `${it.valor > 0 ? '+' : '−'}${brl(Math.abs(it.valor))}`]), d.mais ? `E mais ${d.mais} movimentos pequenos nesse dia.` : '')));
  // v11.11 (H2): o que mudou desde a última visita neste aparelho
  if (desde?.linhas?.length) p.push(secaoCv('Desde a última vez', { link: `<span class="cv-nota">${esc(desde.quando)}</span>` }), listaCv(desde.linhas.map(x => linhaCv({ titulo: x.texto, valor: x.valor != null ? esc(`${x.valor > 0 ? '+' : x.valor < 0 ? '−' : ''}${brl(Math.abs(x.valor))}`) : '' }))));
  // as gavetas do número de cima e do plano
  const rt = ctx.mesPassou ? null : ritmoLivre(c, limite, ctx);
  p.push(tpl('det-livre', l.cartao?.passou ? 'O cartão passou da meta' : `Livre de verdade: ${brl0(l.valor)}`, [
    l.cartao && ['Fatura até agora', brl(c.itau || 0)], l.cartao && ['Meta do cartão no mês', brl(limite)], l.cartao && ['Por dia até o fechamento', brl(l.cartao.porDia)],
    rt && [`Gasto livre até o dia ${rt.dia}`, brl(rt.gasto), rt.dif > 0 ? 'cai' : ''], rt && ['O ritmo que fecha na meta', brl(rt.ideal)], rt && ['Já comprometido (recorrentes e parcelas)', brl(c.comprometido || 0)],
    l.aportes && ['Aportes do plano ainda por fazer', brl(l.aportes)], l.piso != null && [l.mesPior ? `Pior dia dos próximos 12 meses (${l.mesPior.toLowerCase()})` : 'Pior dia até o fim do mês', brl(l.piso), l.piso < 0 ? 'cai' : ''],
  ], 'A sobra do mês já tem destino (os aportes do plano). O que dá para gastar sem mexer nisso é o que ainda cabe no cartão.'));
  if (l.planoPassa) p.push(tpl('det-plano', 'Os aportes do plano e o caixa', [[l.mesPior ? `Pior dia dos próximos 12 meses (${l.mesPior.toLowerCase()}), sem os aportes` : 'Pior dia até o fim do mês, sem os aportes', brl(l.piso)], ['Aportes do plano ainda por fazer', `−${brl(l.aportes)}`], ['Folga que o caixa pede', `−${brl(l.folga || 0)}`], ['Falta para caber', `−${brl(l.planoPassa)}`, 'cai']],
    'Estimativa pela projeção do painel, supondo que os aportes ainda não foram lançados, olhando o pior dia dos próximos 12 meses. Dividir o maior aporte em dois meses evita o cheque especial.'));
  return p.join('');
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
