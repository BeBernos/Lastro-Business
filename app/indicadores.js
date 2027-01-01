// v8.8 — Acompanhamento: orçamento por categoria, renda passiva × custo de vida, % em dólar mês a mês, assinaturas
// que sobem ou esquecidas, metas e o pacote do Imposto de Renda. Funções puras sobre os JSONs (caixa e carteira);
// as telas ficam em telas.js/app.js. Nada aqui recalcula o caixa: os totais do mês vêm do motor do painel (calc).
//
// Campos novos no contrato (o Claude mantém; o app guarda cópia no aparelho se um painel chegar sem eles):
//   caixa:    orcamentos: [{ cat, limite }]
//   carteira: metas: [{ id, nome, alvo, prazo (AAAA-MM), ativos: [chave] | null, guardado (R$, quando não liga a ativos),
//             saiDaConta (R$ que sai da conta no prazo, além do guardado), mensal (R$ a mais por mês do prazo em diante) }]

import { mesmaCategoria, nomeCategoria, norm } from './categorias.js';
import { dolarizacao, listaAtivos, nomeAtivo, planoDoMes } from './investimentos.js';
import { posicao, reserva } from './carteira.js';
import { emTransito } from './liquidez.js';
import { brl0 } from './graficos.js';
import { cartaoDoMes, deOutros, limiteDoCartao } from './cartao.js';
import { fixoNaCategoria } from './fatura.js';

const centavos = v => Math.round(v * 100) / 100;
const proximoDia = iso => new Date(Date.parse(`${iso}T12:00:00Z`) + 864e5).toISOString().slice(0, 10);
const ultimoDia = ym => { const [a, m] = ym.split('-').map(Number); return `${ym}-${String(new Date(a, m, 0).getDate()).padStart(2, '0')}`; };
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const mesCurto = ym => { const [a, m] = String(ym).split('-').map(Number); return `${MESES[m - 1]}/${String(a).slice(2)}`; };
const mesesEntre = (de, ate) => { const [a1, m1] = de.split('-').map(Number); const [a2, m2] = ate.split('-').map(Number); return (a2 - a1) * 12 + (m2 - m1); };

// ---------- orçamento por categoria ----------
// Gasto do mês por categoria = fatura do cartão (var-itau.categorias) + Pix/débito variável com a mesma categoria. v12.8: as
// contas fixas ficam de fora (aluguel e condomínio estouravam o limite de "Casa", que é do dia a dia).
// ritmo: projeção para o fim do mês no passo atual (só para o que é gasto livre; parcelas e recorrentes já entram inteiras).
export function gastoNaCategoria(dados, cat) {
  const vars = dados.despesasVariaveis || [];
  const cartao = (vars.find(x => x.id === 'var-itau')?.categorias || []).filter(c => mesmaCategoria(c.cat, cat)).reduce((s, c) => s + c.valor, 0);
  const pix = vars.filter(x => x.id !== 'var-itau' && x.categoria && x.status === 'confirmado' && mesmaCategoria(x.categoria, cat)).reduce((s, x) => s + Math.abs(x.valor), 0);
  const soma = l => l.reduce((s, x) => s + x.valor, 0), dela = deOutros(dados).filter(x => x.cat && mesmaCategoria(x.cat, cat)); // v14.1: o que outra pessoa paga não gasta o orçamento da casa
  const gasto = centavos(cartao + pix - soma(dela));
  return { gasto, pix: centavos(pix), fixo: Math.min(gasto, Math.max(0, centavos(fixoNaCategoria(dados, cat) - soma(dela.filter(x => !x.livre))))) };
}
export function orcamentoDoMes(dados, { diaHoje, dias }) {
  const lista = (dados.orcamentos || []).filter(o => o && o.cat && o.limite > 0);
  if (!lista.length) return [];
  return lista.map(o => {
    const { gasto, pix, fixo } = gastoNaCategoria(dados, o.cat);
    const ritmo = diaHoje > 0 && dias ? centavos(fixo + ((gasto - fixo) / diaHoje) * dias) : gasto;
    const pct = gasto / o.limite;
    return { cat: o.cat, nome: nomeCategoria(o.cat), limite: o.limite, gasto, pix, pct, ritmo, sobra: centavos(o.limite - gasto), tom: pct >= 1 ? 'ruim' : pct >= 0.8 ? 'atencao' : 'bom' };
  }).sort((a, b) => b.pct - a.pct);
}

// Sugestão de limite: a média do que a categoria gastou nos meses fechados que têm detalhe (historicoItau), arredondada
export function sugestaoOrcamento(dados, cat) {
  const meses = (dados.historicoItau || []).filter(h => Array.isArray(h.categorias));
  const valores = meses.map(h => h.categorias.filter(c => mesmaCategoria(c.cat, cat)).reduce((s, c) => s + c.valor, 0)).filter(v => v > 0);
  if (!valores.length) return null;
  const media = valores.reduce((s, v) => s + v, 0) / valores.length;
  return Math.ceil(media / 50) * 50;
}

export function definirOrcamentos(dados, lista) {
  const d = structuredClone(dados);
  const limpos = lista.filter(o => o.cat && Number.isFinite(o.limite) && o.limite > 0).map(o => ({ cat: o.cat, limite: centavos(o.limite) }));
  if (limpos.length) d.orcamentos = limpos;
  else delete d.orcamentos;
  return d;
}

// ---------- renda passiva × custo de vida ----------
// Por mês: dividendos da carteira (historico_mensal[mes].dividendos) ÷ despesas do caixa (fixas + variáveis dos meses
// fechados; o mês aberto vem do motor). Rendimento de renda fixa fica de fora: ele não cai no caixa, se reinveste.
export function rendaPassiva(cf, cart, custoMesAberto = null) {
  const hm = cart?.historico_mensal || {};
  const custo = {};
  for (const m of cf.mesesFechados || []) {
    const r = m.resultado || {};
    if (Number.isFinite(r.fixasTotal) && Number.isFinite(r.variaveisTotal)) custo[m.periodo] = r.fixasTotal + r.variaveisTotal;
  }
  if (custoMesAberto && cf.periodo) custo[cf.periodo] = custoMesAberto;
  const meses = Object.keys(custo).filter(m => hm[m] && Number.isFinite(hm[m].dividendos)).sort();
  const serie = meses.map(m => ({ mes: m, dividendos: centavos(hm[m].dividendos), custo: centavos(custo[m]), pct: hm[m].dividendos / custo[m] }));
  if (!serie.length) return null;
  const atual = serie[serie.length - 1];
  // quanto investido seria preciso para os dividendos pagarem o mês inteiro, no rendimento médio dos últimos 3 meses
  const p = posicao(cart);
  const ult = serie.slice(-3);
  const divMedio = ult.reduce((s, x) => s + x.dividendos, 0) / ult.length;
  const yieldMes = p.total ? divMedio / p.total : 0;
  const necessario = yieldMes > 0 ? centavos(atual.custo / yieldMes) : null;
  return { serie, atual, divMedio: centavos(divMedio), yieldMes, necessario };
}

// ---------- % em dólar mês a mês ----------
export function dolarMesAMes(cart) {
  const hm = cart?.historico_mensal || {};
  const pontos = Object.keys(hm).sort().filter(m => hm[m]?.ativos && typeof hm[m].ativos === 'object').map(m => {
    const d = dolarizacao(cart, hm[m]);
    return d ? { mes: m, pct: d.pct, valor: d.valor } : null;
  }).filter(Boolean);
  if (!pontos.length) return null;
  const meta = cart.meta_dolarizacao || {};
  return { pontos, alvo: meta.alvo_pct ?? null, prazo: meta.prazo ?? null };
}

// ---------- assinaturas que sobem ou esquecidas ----------
// historico (guardado no aparelho): { chave: [{ mes, valor }] }, atualizado a cada abertura com as recorrentes do mês.
// revisoes: { chave: 'AAAA-MM-DD' } — quando o Bruno confirmou que ainda usa.
export const chaveAssinatura = nome => norm(nome).replace(/[^a-z0-9]+/g, ' ').trim();
export function registrarAssinaturas(historico, dados) {
  const h = structuredClone(historico || {});
  const cartao = (dados.despesasVariaveis || []).find(x => x.id === 'var-itau');
  for (const s of cartao?.assinaturas || []) {
    if (!s?.nome || !(s.valor > 0)) continue;
    const k = chaveAssinatura(s.nome);
    const lista = (h[k] ||= []);
    const i = lista.findIndex(x => x.mes === dados.periodo);
    if (i >= 0) lista[i].valor = s.valor;
    else lista.push({ mes: dados.periodo, valor: s.valor });
    lista.sort((a, b) => a.mes.localeCompare(b.mes));
    h[k] = lista.slice(-24);
  }
  return h;
}
export function revisarAssinaturas(dados, historico = {}, revisoes = {}, hoje) {
  const cartao = (dados.despesasVariaveis || []).find(x => x.id === 'var-itau');
  return (cartao?.assinaturas || []).filter(s => s?.nome && s.valor > 0).map((s, indice) => {
    const k = chaveAssinatura(s.nome);
    const hist = (historico[k] || []).filter(x => x.mes < dados.periodo);
    const antes = hist[hist.length - 1];
    const subiu = antes && s.valor - antes.valor > 0.009 ? { de: antes.valor, mes: antes.mes, diferenca: centavos(s.valor - antes.valor) } : null;
    const revisada = revisoes[k] || null;
    const semRevisao = !revisada || (hoje && (Date.parse(hoje) - Date.parse(revisada)) / 86400000 > 90);
    return { indice, nome: s.nome, valor: s.valor, porAno: centavos(s.valor * 12), cat: s.cat || '', subiu, revisada, semRevisao, chave: k };
  }).sort((a, b) => (b.subiu ? 1 : 0) - (a.subiu ? 1 : 0) || (b.semRevisao - a.semRevisao) || b.porAno - a.porAno);
}

// ---------- metas ----------
export function progressoMetas(cart, hoje) {
  const metas = (cart?.metas || []).filter(m => m && m.nome && m.alvo > 0);
  if (!metas.length) return [];
  const ativos = listaAtivos(cart);
  const mesHoje = String(hoje).slice(0, 7);
  return metas.map(m => {
    const ligados = Array.isArray(m.ativos) && m.ativos.length ? ativos.filter(a => m.ativos.includes(a.chave) || m.ativos.includes(a.classe)) : null;
    const atual = centavos(ligados ? ligados.reduce((s, a) => s + (a.valor || 0), 0) : m.guardado || 0);
    const falta = centavos(Math.max(0, m.alvo - atual));
    const meses = m.prazo ? Math.max(0, mesesEntre(mesHoje, m.prazo)) : null;
    const porMes = meses ? centavos(falta / meses) : null;
    return { ...m, atual, falta, pct: Math.min(1, atual / m.alvo), meses, porMes, ligadosA: ligados ? ligados.map(a => a.nome) : null, concluida: atual >= m.alvo };
  });
}
export function salvarMeta(cart, meta) {
  const c = structuredClone(cart);
  if (!meta.nome?.trim()) throw new Error('Dê um nome para a meta.');
  if (!(meta.alvo > 0)) throw new Error('Informe o valor da meta.');
  if (meta.prazo && !/^\d{4}-\d{2}$/.test(meta.prazo)) throw new Error('Prazo inválido.');
  const lista = (c.metas ||= []);
  const limpa = { id: meta.id || `meta-${Date.now().toString(36)}`, nome: meta.nome.trim(), alvo: centavos(meta.alvo), prazo: meta.prazo || null, ativos: meta.ativos?.length ? meta.ativos : null, ...(meta.ativos?.length ? {} : { guardado: centavos(meta.guardado || 0) }),
    ...(meta.saiDaConta > 0 ? { saiDaConta: centavos(meta.saiDaConta) } : {}), ...(meta.mensal > 0 ? { mensal: centavos(meta.mensal) } : {}) };
  if ((limpa.saiDaConta || limpa.mensal) && !limpa.prazo) throw new Error('Informe até quando: é o mês em que o dinheiro sai da conta.');
  const i = lista.findIndex(x => x.id === limpa.id);
  if (i >= 0) lista[i] = limpa;
  else lista.push(limpa);
  return c;
}
export function excluirMeta(cart, id) {
  const c = structuredClone(cart);
  c.metas = (c.metas || []).filter(m => m.id !== id);
  if (!c.metas.length) delete c.metas;
  return c;
}

// ---------- pacote do Imposto de Renda ----------
// Do que o app sabe (carteira): dividendos por ativo no ano, aportes e resgates, posição no fim do ano (ou a mais
// recente). É um rascunho para levar ao Claude ou ao contador: os informes dos bancos continuam sendo a fonte oficial.
export function pacoteIR(cart, ano) {
  const hm = cart?.historico_mensal || {};
  const meses = Object.keys(hm).filter(m => m.startsWith(`${ano}-`)).sort();
  const dividendos = {};
  let aportes = 0, resgates = 0;
  const fluxos = [];
  for (const m of meses) {
    const h = hm[m];
    for (const [t, v] of Object.entries(h.dividendos_detalhe || {})) if (Number.isFinite(v)) dividendos[t] = centavos((dividendos[t] || 0) + v);
    if (Array.isArray(h.fluxos) && h.fluxos.length) {
      for (const f of h.fluxos) {
        if (f.tipo === 'aporte') aportes += f.valor || 0;
        if (f.tipo === 'resgate') resgates += f.valor || 0;
        fluxos.push({ mes: m, tipo: f.tipo, ativo: nomeAtivo(f.ativo || ''), valor: f.valor || 0, data: f.data || '' });
      }
    } else {
      aportes += Number(h.aportes) || 0;
      resgates += Number(h.resgates) || 0;
    }
  }
  const fim = meses.filter(m => hm[m].ativos).at(-1);
  const posicaoFim = fim ? listaAtivos(cart, hm[fim]).filter(a => a.valor) : [];
  const totalDiv = centavos(Object.values(dividendos).reduce((s, v) => s + v, 0));
  // v9.9.11: Excel (.xlsx, xlsx.js) com uma aba por assunto, uma linha por item — antes era um CSV com tudo junto
  const v = c => ({ titulo: c, tipo: 'valor', largura: 16 }), t = (c, l = 24) => ({ titulo: c, tipo: 'texto', largura: l });
  const abas = [
    { nome: 'Resumo', colunas: [t('Item', 30), v('Valor (R$)')], linhas: [['Dividendos e rendimentos recebidos', totalDiv], ['Aportes no ano', centavos(aportes)], ['Resgates no ano', centavos(resgates)]] },
    { nome: 'Dividendos', total: 'Total', colunas: [t('Ativo', 14), v('Recebido no ano (R$)'), t('Observação', 50)],
      linhas: Object.entries(dividendos).sort().map(([k, x]) => [k.toUpperCase(), x, 'FIIs: rendimento isento (pessoa física); conferir no informe']) },
    { nome: 'Aportes e resgates', colunas: [{ titulo: 'Data', tipo: 'data', largura: 12 }, t('Mês', 10), t('Tipo', 10), t('Ativo'), v('Valor (R$)')],
      linhas: fluxos.map(f => [f.data || '', mesCurto(f.mes), f.tipo, f.ativo, f.valor]) },
    { nome: `Posição ${fim ? mesCurto(fim).replace('/', '-') : ''}`.trim(), total: 'Total', colunas: [t('Ativo'), t('Classe', 16), v('Valor (R$)')], linhas: posicaoFim.map(a => [a.nome, a.rotulo, a.valor]) },
  ];
  return { ano, meses, dividendos, totalDiv, aportes: centavos(aportes), resgates: centavos(resgates), fluxos, posicaoFim, mesFim: fim || null, abas, nome: `lastro_imposto_de_renda_${ano}.xlsx` };
}

// ---------- dia do aporte planejado (v8.9) ----------
// O dia é do app, não do Projeto: muda a cada lançamento. Regra: o primeiro dia, de hoje em diante, em que dá para tirar
// o aporte sem o saldo ficar abaixo da reserva (regras.bufferCaixaDesejado) em nenhum dia, deste mês e dos 12 da
// projeção (piorAFrente, v12.8). Não é sobre rendimento (dias de CDI são centavos), é sobre não faltar na conta.
// v12.8: o pior dia dos 12 meses da projeção. Antes só o mês que vem contava: com o mês que vem folgado, o app mandava
// aplicar um dinheiro que faltaria dois meses depois. → { saldo, dia, mes: 'Fev/27', prox: é o mês que vem } ou null sem projeção.
export function piorAFrente(m) {
  const dias = (m?.p12?.meses || []).flatMap((x, i) => (x.porDia || []).filter(p => Number.isFinite(p.saldo)).map(p => ({ saldo: p.saldo, dia: p.dia, mes: x.label || '', prox: i === 0 })));
  return dias.length ? dias.reduce((a, b) => (b.saldo < a.saldo ? b : a)) : null;
}
export function diaDoAporte({ tl, p12 }, valor, { diaHoje, buffer = 0 }) {
  const dias = tl.porDia;
  // o pior dia da projeção (o mesmo do livreDeVerdade)
  const aFrente = piorAFrente({ p12 });
  const prox = aFrente ? { saldo: aFrente.saldo, dia: null } : null; // dia null = depois deste mês
  const minDe = []; // pior saldo de cada dia até o horizonte, e quando
  let pior = prox || { saldo: Infinity, dia: null };
  for (let i = dias.length - 1; i >= 0; i--) {
    if (dias[i].saldo <= pior.saldo) pior = { saldo: dias[i].saldo, dia: dias[i].dia };
    minDe[i] = pior;
  }
  const futuro = dias.map((d, i) => ({ dia: d.dia, pior: minDe[i] })).filter(d => d.dia >= diaHoje);
  if (!futuro.length) return { dia: null, cabe: 0 };
  const ok = futuro.find(d => d.pior.saldo - buffer >= valor - 0.005);
  if (ok) return { dia: ok.dia, folga: centavos(ok.pior.saldo - buffer - valor), apertoDia: ok.pior.dia, apertoSaldo: centavos(ok.pior.saldo - valor), buffer };
  const melhor = futuro.reduce((a, b) => (b.pior.saldo > a.pior.saldo ? b : a));
  return { dia: null, cabe: centavos(Math.max(0, melhor.pior.saldo - buffer)), cabeDia: melhor.dia, apertoDia: melhor.pior.dia, apertoSaldo: centavos(melhor.pior.saldo), buffer };
}

// v12.5: a folga que o caixa pede, uma só para o app inteiro (Hoje, Patrimônio, Plano e Mais)
export const folgaDoCaixa = dados => Number(dados?.regras?.bufferCaixaDesejado) || 500;

// v12.5: os aportes que ainda faltam no mês, de uma fonte só. O plano de aportes da carteira (plano_aportes, menos o que
// já foi aportado) manda; sem ele, os passos pendentes do plano de ação com valor até o fim do mês (sem resgates e vendas).
// Antes o Plano e o Mais somavam todos os passos (até os de fevereiro e o que vai no cartão) e o Hoje só o plano_aportes.
export function aportesDoMes(dados, cart) {
  if (!cart || !dados?.periodo) return { itens: [], valor: 0 };
  const pl = planoDoMes(cart, dados.periodo);
  let itens;
  // v12.9: o dia vem do passo do plano que compra esse ativo neste mês (o plano de aportes só tem o mês)
  const dia = ativo => (cart.plano_acao?.passos || []).find(p => !/conclu|decidid|cancel|substitu/i.test(p.status || '') && !/resgat|vend/i.test(p.titulo || '') && Number(p.valor) > 0 && String(p.quando || '').startsWith(dados.periodo) && String(p.valor_ref || '').split(/[\s,]+/).includes(ativo))?.quando.slice(0, 10) || '';
  if (pl) itens = pl.itens.map(i => ({ ...i, quando: dia(i.ativo), titulo: i.nome, falta: centavos(Math.max(0, i.planejado - i.feito)) }));
  else {
    const fim = ultimoDia(dados.periodo);
    // shortcut: o sentido do passo vem do título (resgate e venda entram no caixa); trocar por um campo de tipo se o plano ganhar um
    itens = (cart.plano_acao?.passos || []).filter(p => !/conclu|decidid|cancel|substitu/i.test(p.status || '') && Number(p.valor) > 0 && !/resgat|vend/i.test(p.titulo || '') && String(p.quando || fim).slice(0, 10) <= fim)
      .map(p => ({ n: p.n, titulo: p.titulo, nome: p.titulo, ativo: String(p.valor_ref || '').split(',')[0].trim() || null, quando: String(p.quando || '').slice(0, 10), falta: centavos(Number(p.valor)) }));
  }
  itens = itens.filter(i => i.falta >= 0.5);
  return { itens, valor: centavos(itens.reduce((s, i) => s + i.falta, 0)) };
}

// O que falta do plano do mês e o dia seguro para fazer (com a folga do caixa). null = sem plano pendente.
// É a resposta única de "o aporte cabe?": dia (cabe a partir dele) ou cabe (quanto cabe) — v12.5.
export function aportePlanejado(m, dados, cart, { diaHoje, mesPassou }) {
  if (!cart || mesPassou || !m?.tl) return null;
  const { itens, valor } = aportesDoMes(dados, cart);
  if (!itens.length) return null;
  const folga = folgaDoCaixa(dados);
  return { itens, valor, folga, ...diaDoAporte(m, valor, { diaHoje, buffer: folga }) };
}

// ---------- v9.9.7: Caixa › 12 meses que dá para entender ----------
// Lê só o motor (projecao12 do painel): por mês, a SOBRA (o que entra − o que sai; um mês não soma no outro, porque a
// sobra vira aporte), o COLCHÃO (quanto a conta desce abaixo de onde o mês começou — é o mínimo para começar o mês sem
// ficar no vermelho) e o que foge do comum (lançamento ≥ R$ 300 que aparece em poucos meses: 13º, PPR, IR, IPVA…).
const chaveEvento = d => String(d).toLowerCase().replace(/\([^)]*\)/g, '').replace(/\d+(?![º°])[/.,]?\d*/g, '').replace(/\s+/g, ' ').trim(); // "IR — parcela 7/8" = "IR — parcela 8/8"; "13º" fica
export function resumoMeses(meses = []) {
  const freq = new Map();
  for (const m of meses) for (const k of new Set((m.evs || []).map(e => chaveEvento(e.desc)))) freq.set(k, (freq.get(k) || 0) + 1);
  const raro = Math.max(2, Math.floor(meses.length / 4));
  return meses.map(m => {
    const evs = m.evs || [];
    const soma = f => centavos(evs.filter(f).reduce((s, e) => s + Math.abs(e.valor), 0));
    return {
      label: m.label, labelLongo: m.labelLongo || m.label, evs,
      entra: soma(e => e.valor > 0), sai: soma(e => e.valor < 0),
      sobra: centavos(m.final - m.abertura),
      colchao: Math.max(0, centavos(m.abertura - m.min)), minDia: m.minDia, vermelho: m.min < 0,
      fora: evs.filter(e => Math.abs(e.valor) >= 300 && (freq.get(chaveEvento(e.desc)) || 0) <= raro).sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor)),
    };
  });
}

// ---------- v9.9.12: quando rodar o Claude (Carteira, Caixa e Plano) ----------
// Regra simples e honesta: os três rodam 1× por mês, juntos, quando o mês vira (v14.0: o app fecha, o Claude revisa). Fora disso só o PLANO, e só
// quando o cenário mudou desde a última revisão: um passo do plano descartado, ou um aporte/resgate de R$ 1.000 ou mais
// que não estava no plano de aportes. Rodar mais do que isso não melhora a decisão — só dá trabalho.
const maisNova = (...ds) => ds.filter(Boolean).map(String).sort().at(-1) || null;
// v14.0: o último mês fechado, se foi o app que fechou e o Claude ainda não revisou
export const mesARevisar = cf => (f => (f?.fechadoApp && !f.revisadoEm ? f : null))((cf?.mesesFechados || []).at(-1));
export const marcarRevisado = (cf, periodo, hoje) => ({ ...cf, mesesFechados: cf.mesesFechados.map(f => (f.periodo === periodo ? { ...f, revisadoEm: hoje } : f)) });
export function agendaClaude(cf, cart, hoje) {
  const fim = proximoDia(ultimoDia(cf.periodo)), fechar = !!mesARevisar(cf);
  const dAnalises = l => maisNova(...(l || []).map(a => a?.data));
  const uPlano = cart ? maisNova(cart.meta_dolarizacao?.revisado_em, cart.estrategia?.revisada_em) : null;
  const motivos = [];
  if (cart) {
    const desde = uPlano || '0000';
    const cancelados = (cart.plano_acao?.passos || []).filter(p => (p.cancelado_em || '') > desde);
    if (cancelados.length) motivos.push(cancelados.length === 1 ? `você descartou o passo "${cancelados[0].titulo}"` : `você descartou ${cancelados.length} passos do plano`);
    const h = posicao(cart).h, noPlano = new Set((cart.plano_aportes || []).filter(x => x.mes === cf.periodo).map(x => x.ativo));
    const fora = (h.fluxos || []).filter(f => (f.data || '') > desde && f.valor >= 1000 && !(f.tipo === 'aporte' && noPlano.has(f.ativo)));
    if (fora.length) motivos.push(`${fora.length === 1 ? 'houve um movimento' : `houve ${fora.length} movimentos`} de R$ 1.000 ou mais fora do plano (${fora.map(f => `${f.tipo} ${nomeAtivo(f.ativo || '')}`).slice(0, 2).join(', ')})`);
    if (!uPlano) motivos.push('a carteira ainda não tem plano');
  }
  const linha = (qual, nome, ultima, agora, motivo) => ({ qual, nome, frequencia: qual === 'plano' ? '1× por mês, quando o mês vira, e antes disso se o cenário mudar' : '1× por mês, quando o mês vira', ultima, proxima: fim, agora, motivo });
  return [
    linha('carteira', 'Carteira', cart ? dAnalises(cart.analises) : null, fechar, fechar ? 'revisar o mês que o app fechou' : ''),
    linha('caixa', 'Caixa', dAnalises(cf.analises), fechar, fechar ? 'revisar o mês que o app fechou' : ''),
    linha('plano', 'Plano', uPlano, fechar || motivos.length > 0, motivos.join('; ') || (fechar ? 'revisar o mês que o app fechou' : '')),
  ];
}

// ---------- v11.0 (Repaginação 360): o "Livre de verdade" ----------
// O número de cima do Hoje na Meia-noite, no lugar do "dá para gastar" (que somava a sobra que já tem dono). Como o
// "seguro para gastar" dos bancos digitais: o que dá para gastar no cartão até o limite saudável e, no caixa, o pior dia
// dos 12 meses da projeção menos os aportes do plano que ainda não saíram. m: motor (c, tl, p12); ctx: contexto().
export function livreDeVerdade(m, dados, cart, ctx) {
  const c = m?.c || {}, k = cartaoDoMes(c, dados);
  // v12.5: os aportes e o "cabe?" vêm do aportePlanejado (a mesma resposta do Hoje, do Patrimônio, do Plano e do Mais)
  const ap = aportePlanejado(m, dados, cart, ctx || {});
  const aportes = ap?.valor || 0, folga = folgaDoCaixa(dados);
  const porDia = m?.tl?.porDia || [];
  const daqui = porDia.filter(p => p.dia >= (ctx?.diaHoje || 1));
  // o pior dia da projeção (os aportes saem até o fim deste mês, depois que o salário entra); sem projeção, o deste mês
  const pior = piorAFrente(m), pisos = (ctx?.mesPassou ? [] : daqui).map(p => p.saldo).filter(Number.isFinite);
  const piso = pior ? pior.saldo : pisos.length ? Math.min(...pisos) : null;
  const caixa = piso == null ? null : centavos(piso - aportes);
  const cartao = k.limite ? { cabe: k.cabe, passou: k.passou, porDia: k.porDia } : null;
  // o número: o que cabe no cartão (o gasto do dia a dia passa por ele); sem limite cadastrado, o que sobra no caixa
  const valor = cartao ? cartao.cabe : Math.max(0, caixa ?? 0);
  // planoPassa = quanto dos aportes não cabe mantendo a folga (0 = cabe; ap.dia = a partir de quando)
  return { valor, cartao, aportes, piso, caixa, folga, itens: ap?.itens || [], dia: ap?.dia ?? null, mesPior: pior?.mes || '', diaPior: pior?.dia ?? null, piorProx: !!pior?.prox, planoPassa: ap && ap.dia == null ? centavos(Math.max(0, ap.valor - (ap.cabe || 0))) : 0 };
}

// ---------- v11.1: o cheque especial pelo calendário (o "bancário" da Repaginação 360) ----------
// Os dias do mês com a conta negativa e, quando a fatura vence logo antes do buraco, o dia em que o dinheiro volta e um
// vencimento sugerido (o dia seguinte). m: motor (tl.porDia); null quando a conta não fica negativa.
export function descasamento(m, dados) {
  const porDia = m?.tl?.porDia || [];
  const neg = porDia.filter(p => p.saldo < 0);
  if (!neg.length) return null;
  const pior = neg.reduce((a, b) => (b.saldo < a.saldo ? b : a));
  const venc = Number(dados?.calendario?.faturaCartao) || null;
  const volta = porDia.find(p => p.dia > neg[neg.length - 1].dia && p.saldo >= 0)?.dia || null;
  const culpaDaFatura = !!venc && venc <= neg[0].dia && neg[0].dia - venc <= 2;
  return { dias: neg.map(p => p.dia), pior: { dia: pior.dia, saldo: centavos(pior.saldo) }, venc, volta, sugestao: culpaDaFatura && volta ? Math.min(28, volta + 1) : null };
}

// ---------- v11.2: o come-cotas (o "contador" da Repaginação 360) ----------
// No último dia útil de maio e de novembro os fundos de renda fixa adiantam o IR e o valor líquido cai um pouco.
// Devolve { data: 'AAAA-MM-DD', fundos } de hoje até esse dia, quando a carteira tem fundos de renda fixa; senão null.
// shortcut: último dia útil = último dia sem sábado e domingo (feriado nacional nesse dia é raro); trocar se cair num.
export function comeCotas(hoje, cart) {
  const [a, mes, d] = String(hoje || '').split('-').map(Number);
  const fundos = Object.keys(cart?.fundos_renda_fixa || {}).length;
  if (!fundos || ![5, 11].includes(mes)) return null;
  const ultimo = new Date(Date.UTC(a, mes, 0));
  while ([0, 6].includes(ultimo.getUTCDay())) ultimo.setUTCDate(ultimo.getUTCDate() - 1);
  return d <= ultimo.getUTCDate() ? { data: ultimo.toISOString().slice(0, 10), fundos } : null;
}

// ---------- v11.3: o Plano — o ritmo do gasto livre, a revisão do mês e a sobra com destino ----------
// v12.9: passada a meta do mês, o que ainda dá para fazer: gastar metade do que o ritmo ainda gastaria. → { alvo, porDia,
// ritmo } ou null (a meta ainda vale, ou a fatura fechou). A meta de cada mês é metasDoCartao (cartao.js).
export function metaDoCartao(c, dados) {
  const { fatura, ritmo, passou } = cartaoDoMes(c, dados), dias = c?.diasRest || 0;
  if (!passou || !(dias > 0)) return null;
  const alvo = Math.max(fatura, Math.round((fatura + Math.max(0, ritmo - fatura) / 2) / 50) * 50);
  return { alvo, porDia: Math.floor((alvo - fatura) / dias), ritmo };
}
// O gasto livre (cartão sem o já comprometido) contra a linha que fecha no limite saudável: { gasto, ideal, dif, livre, dia }.
export function ritmoLivre(c, limite, ctx) {
  if (!limite || !(c?.gastoLivre >= 0)) return null; // v15.5: no dia 1, sem gasto ainda, o gráfico já aparece
  // v12.8: a fatura fecha antes do fim do mês; os dias do ciclo são os que o motor já conta (diasRest)
  const hoje = Math.max(c.itauDia || 0, ctx.diaHoje || 0), dias = Number.isFinite(c.diasRest) ? Math.max(1, Math.min(ctx.dias, hoje + c.diasRest)) : ctx.dias;
  const livre = Math.max(0, limite - (c.comprometido || 0)), dia = Math.min(dias, c.itauDia || ctx.diaHoje);
  const ideal = centavos((livre * dia) / dias);
  return { gasto: c.gastoLivre, ideal, dif: centavos(c.gastoLivre - ideal), livre: centavos(livre), dia, dias };
}
// Os 5 números do consultor, para a revisão do mês: poupança, patrimônio líquido, reserva em meses das contas fixas,
// uso do limite do cartão e o ritmo do gasto livre. tom: bom | atencao | ruim.
export function revisaoDoMes(m, dados, cart, ctx, hoje = ctx?.ano ? `${ctx.ano}-${String(ctx.mes).padStart(2, '0')}-${String(Math.max(1, ctx.diaHoje)).padStart(2, '0')}` : null) {
  const c = m?.c || {}, limite = limiteDoCartao(dados), out = [];
  if (c.receitas > 0) { const p = (c.saldoProj ?? c.saldo ?? 0) / c.receitas; out.push({ id: 'poup', rotulo: 'Poupança', pct: p, sub: 'do que entrou', tom: p >= 0.2 ? 'bom' : p >= 0 ? 'atencao' : 'ruim' }); }
  // v11.8: o resgate que saiu da carteira e ainda não caiu na conta continua sendo da família
  const res = hoje ? emTransito(dados, cart, hoje).resgate : 0; // v11.19: a tela passa o dia de hoje de verdade
  // v12.8: líquido = menos a fatura aberta e a do mês passado que ainda não foi paga (o texto dizia, a conta não fazia)
  const faturas = centavos((c.itau || 0) + (dados?.obrigacoesCaixa || []).filter(o => o.status !== 'confirmado' && /fatura/i.test(o.descricao || '')).reduce((s, o) => s + (o.valor || 0), 0));
  if (Number.isFinite(c.patTotal)) out.push({ id: 'pl', rotulo: 'Patrimônio', valor: centavos(c.patTotal + res - faturas), faturas, sub: res ? `líquido, com ${brl0(res)} de resgate a caminho` : 'líquido (investido + conta − fatura)', tom: 'bom' });
  const r = cart ? reserva(cart) : null;
  // v12.9: meses do custo de verdade da família (média dos últimos 6 fechados), não só das contas fixas; sem histórico, as fixas
  const custos = (dados?.mesesFechados || []).map(x => x?.resultado).filter(x => Number.isFinite(x?.fixasTotal) && Number.isFinite(x?.variaveisTotal)).slice(-6).map(x => x.fixasTotal + x.variaveisTotal);
  const custo = custos.length ? centavos(custos.reduce((s, v) => s + v, 0) / custos.length) : 0;
  if (r && c.fixas > 0) { const meses = r.atual / (custo || c.fixas); out.push({ id: 'res', rotulo: 'Reserva', meses, custo, sub: custo ? 'do custo da família' : 'das contas fixas', atual: r.atual, alvo: r.alvo, tom: meses >= 3 ? 'bom' : 'atencao' }); }
  if (limite) { const p = cartaoDoMes(c, dados).uso; out.push({ id: 'cart', rotulo: 'Cartão', pct: p, sub: 'da meta', tom: p > 1 ? 'ruim' : p > 0.8 ? 'atencao' : 'bom' }); }
  const rt = ritmoLivre(c, limite, ctx);
  // v11.32: "+R$ 1.290 contra o ritmo" não dizia se era sobra ou estouro — o valor sai sem sinal e a frase diz o lado
  if (rt) out.push({ id: 'ritmo', rotulo: 'Gasto livre', dif: rt.dif, sub: rt.dif > 0 ? 'acima do ritmo: sai da sobra' : 'abaixo do ritmo: sobrando', tom: rt.dif > 0 ? 'ruim' : 'bom', ...rt });
  return out;
}
// A sobra com destino: os aportes pendentes do plano e, se eles passam do pior dia da projeção, a sugestão de adiar parte
// do aporte que pode esperar (o de data mais tarde; empate, o maior), em centenas. A folga já está em planoPassa.
export function sobraComDestino(m, dados, cart, ctx) {
  const l = livreDeVerdade(m, dados, cart, ctx);
  // v12.5: os mesmos aportes do Hoje (aportesDoMes), não todos os passos do plano
  const destinos = l.itens.map(i => ({ n: i.n ?? null, titulo: i.titulo, valor: i.falta, quando: i.quando || '' }));
  let divisao = null;
  if (l.planoPassa) {
    const tira = Math.ceil(l.planoPassa / 100) * 100;
    const passo = destinos.filter(d => d.valor > tira).sort((a, b) => b.quando.localeCompare(a.quando) || b.valor - a.valor)[0];
    if (passo) divisao = { passo, agora: centavos(passo.valor - tira), depois: tira, piso: centavos(l.piso - (l.aportes - tira)) };
  }
  return { destinos, total: l.aportes, piso: l.piso, mesPior: l.mesPior, diaPior: l.diaPior, planoPassa: l.planoPassa, folga: l.folga, dia: l.dia, divisao };
}

// ---------- v11.10: carteira × CDI pela rentabilidade do Itaú (cart.rentabilidade_banco) ----------
// Os % de cada mês viram o acumulado (juros sobre juros: Π(1 + r) − 1). O acumulado do banco, quando veio, vale para o
// destaque (é o número que o Bruno vê no Itaú); sem ele, o destaque é o acumulado dos meses. → null sem dados.
export function rentabilidadeVsCdi(cart) {
  const rb = cart?.rentabilidade_banco;
  const ms = (rb?.meses || []).filter(m => Number.isFinite(m.carteira_pct) && Number.isFinite(m.cdi_pct));
  if (!ms.length && !rb?.acumulado) return null;
  let c = 1, d = 1;
  const meses = ms.map(m => { c *= 1 + m.carteira_pct / 100; d *= 1 + m.cdi_pct / 100; return { mes: m.mes, carteira: m.carteira_pct, cdi: m.cdi_pct, acumCarteira: (c - 1) * 100, acumCdi: (d - 1) * 100 }; });
  const a = rb.acumulado || {}, ult = meses.at(-1);
  const carteira = Number.isFinite(a.carteira_pct) ? a.carteira_pct : ult?.acumCarteira;
  const cdi = Number.isFinite(a.cdi_pct) ? a.cdi_pct : ult?.acumCdi;
  const pctDoCdi = Number.isFinite(a.pct_do_cdi) ? a.pct_do_cdi : cdi ? (carteira / cdi) * 100 : null;
  return { meses, carteira, cdi, pctDoCdi, de: a.de || meses[0]?.mes, ate: a.ate || ult?.mes, rendimento: Number.isFinite(a.rendimento) ? a.rendimento : null, modalidade: rb.modalidade || 'ajustada', fonte: rb.fonte || '' };
}
