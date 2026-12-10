// v11.30 (pedido do Bruno, 10/12/2026: "o app tem que ser inteligente, identificar padrões"): o mês contra o histórico
// da própria família. Funções puras JSON → lista; a tela só mostra (Hoje: os 3 primeiros; Mês: todos, com a gaveta).
// Fontes: historicoItau (categorias do cartão dos meses fechados), mesesFechados (lancamentosApp e resultado),
// despesasFixas.valoresPagos e o cartão do mês aberto (var-itau). Nada aqui grava.
// Cada padrão: { id, tipo, tom: 'atencao' | 'bom' | 'info', titulo, texto, serie: [[rótulo, valor, nota]], peso, fixo }
// fixo = muda pouco de um dia para o outro (o salário contra o mês): fica no Mês, não no Hoje.
import { mesmaCategoria, nomeCategoria, norm } from './categorias.js';
import { brl0 } from './graficos.js';
import { valorParcela } from './extrato.js';

const soma = l => l.reduce((s, v) => s + (Number(v) || 0), 0);
const MES3 = { janeiro: 'jan', fevereiro: 'fev', marco: 'mar', abril: 'abr', maio: 'mai', junho: 'jun', julho: 'jul', agosto: 'ago', setembro: 'set', outubro: 'out', novembro: 'nov', dezembro: 'dez' };
const curtoMes = m => MES3[norm(m)] || String(m || '').slice(0, 3).toLowerCase();
const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const nomeDoPeriodo = p => MESES_LONGOS[Number(String(p).slice(5, 7)) - 1] || p;
const chaveLoja = s => norm(s).replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim().split(' ')[0];
const cartaoDo = dados => (dados.despesasVariaveis || []).find(x => x.id === 'var-itau');
const valorCat = (lista, cat) => soma((lista || []).filter(c => mesmaCategoria(c.cat, cat)).map(c => c.valor));

// os meses fechados do cartão que têm categorias (os 6 mais novos)
const mesesDoCartao = dados => (dados.historicoItau || []).filter(h => Array.isArray(h.categorias) && (h.status || 'fechado') === 'fechado').slice(-6);

// 1 e 2. Cada categoria do cartão contra a média dela (fora do normal) e os 3 últimos meses (tendência).
// No meio do mês só o gasto livre da categoria anda no ritmo; recorrentes e parcelas já entram inteiros.
function categorias(dados, ctx) {
  const meses = mesesDoCartao(dados), it = cartaoDo(dados);
  if (meses.length < 3) return [];
  const atuais = it?.categorias || [];
  const nomes = [];
  for (const c of [...meses.flatMap(h => h.categorias), ...atuais]) if (c?.cat && !nomes.some(n => mesmaCategoria(n, c.cat))) nomes.push(c.cat);
  const fixoDe = cat => soma((it?.assinaturas || []).filter(a => mesmaCategoria(a.cat, cat)).map(a => a.valor)) + soma((it?.parcelamentos || []).filter(p => mesmaCategoria(p.cat, cat)).map(valorParcela));
  // o dia dos dados do cartão (o painel pode estar uns dias atrás de hoje: o ritmo é até lá)
  const dia = Math.max(1, Math.min(ctx.diaHoje, Math.max(ctx.diaDados || 0, it?.atualizadoDia || 0) || ctx.diaHoje));
  const aberto = !ctx.mesPassou && dia < ctx.dias;
  const out = [];
  for (const cat of nomes) {
    const hist = meses.map(h => valorCat(h.categorias, cat)), media = soma(hist) / hist.length, atual = valorCat(atuais, cat);
    const fixo = Math.min(atual, fixoDe(cat)), ritmo = aberto ? fixo + ((atual - fixo) / dia) * ctx.dias : atual;
    const nome = nomeCategoria(cat), serie = [...meses.map((h, i) => [curtoMes(h.mes), hist[i]]), ['este mês', atual]];
    const [a, b, c] = hist.slice(-3), sobe = a >= 50 && b >= a * 1.05 && c >= b * 1.05 && c >= a * 1.3 && c - a >= 150, cai = b < a * 0.95 && c < b * 0.95 && c <= a * 0.7 && a - c >= 150;
    const seq = `${brl0(a)} → ${brl0(b)} → ${brl0(c)}`;
    let p = null;
    if (media < 30 && atual >= 200) p = { tom: 'info', titulo: `${nome}: gasto fora do comum`, texto: `${brl0(atual)} este mês; nos últimos ${hist.length} meses quase não apareceu`, peso: atual };
    else if (media >= 30 && atual >= media * 1.25 && atual - media >= 100) p = { tom: 'atencao', titulo: `${nome} já passou do seu normal`, texto: `${brl0(atual)} este mês; a sua média é ${brl0(media)}${sobe ? ` e vem subindo (${seq})` : ''}`, peso: atual - media };
    else if (media >= 30 && aberto && dia >= 10 && ritmo >= media * 1.4 && ritmo - media >= 150) p = { tom: 'atencao', titulo: `${nome} no ritmo de passar do normal`, texto: `${brl0(atual)} até agora; no ritmo fecha em ${brl0(ritmo)}, a sua média é ${brl0(media)}`, peso: ritmo - media };
    else if (media >= 200 && (!aberto || dia >= 20) && ritmo <= media * 0.6) p = { tom: 'bom', titulo: `${nome} bem abaixo do normal`, texto: `${brl0(ritmo)} ${aberto ? 'no ritmo do mês' : 'no mês'}; a sua média é ${brl0(media)}`, peso: media - ritmo };
    if (p) out.push({ id: `cat-${norm(cat)}`, tipo: 'categoria', ...p, serie });
    else if (sobe) out.push({ id: `sobe-${norm(cat)}`, tipo: 'tendencia', tom: 'atencao', titulo: `${nome} sobe há 3 meses`, texto: `${seq} nos meses fechados; este mês, ${brl0(atual)} até agora`, peso: c - a, serie });
    else if (cai) out.push({ id: `cai-${norm(cat)}`, tipo: 'tendencia', tom: 'bom', titulo: `${nome} cai há 3 meses`, texto: `${seq} nos meses fechados`, peso: a - c, serie });
  }
  return out;
}

// 3. Hábitos: no último mês fechado com as compras uma a uma, as 2 categorias que mais gastaram com 6 compras ou mais —
// quantas vezes, quanto por vez e onde. Dia da semana não: as datas das compras chegam em lotes (fatura colada de uma vez).
function habitos(dados) {
  const f = [...(dados.mesesFechados || [])].reverse().find(m => (m.lancamentosApp || []).length >= 20);
  if (!f) return [];
  const grupos = [];
  for (const l of f.lancamentosApp) {
    if (!(l.valor > 0) || !l.cat) continue;
    let g = grupos.find(x => mesmaCategoria(x.cat, l.cat));
    if (!g) grupos.push(g = { cat: l.cat, itens: [] });
    g.itens.push(l);
  }
  return grupos.filter(g => g.itens.length >= 6).map(g => ({ ...g, total: soma(g.itens.map(i => i.valor)) })).sort((a, b) => b.total - a.total).slice(0, 2).map(g => {
    const n = g.itens.length, lojas = {};
    for (const i of g.itens) { const k = chaveLoja(i.descricao) || i.descricao; (lojas[k] ||= { nome: i.descricao, n: 0, total: 0 }); lojas[k].n++; lojas[k].total += i.valor; }
    const top = Object.values(lojas).sort((a, b) => b.total - a.total), mais = [...top].sort((a, b) => b.n - a.n)[0];
    return { id: `hab-${norm(g.cat)}`, tipo: 'habito', tom: 'info', titulo: `${nomeCategoria(g.cat)}: ${n} vezes em ${nomeDoPeriodo(f.periodo)}`,
      texto: `${brl0(g.total / n)} por vez em média, ${brl0(g.total)} no mês${mais.n >= 3 ? `; mais em ${mais.nome} (${mais.n} vezes)` : ''}`, peso: g.total,
      serie: top.slice(0, 5).map(l => [l.nome, l.total, `${l.n} ${l.n === 1 ? 'vez' : 'vezes'}`]) };
  });
}

// 4. Contas fixas já pagas este mês contra a média do que foi pago antes (valoresPagos). Estimativa não entra.
function contasFixas(dados) {
  return (dados.despesasFixas || []).filter(x => x.status === 'confirmado' && x.valor > 0).flatMap(x => {
    const antes = Object.entries(x.valoresPagos || {}).filter(([m, v]) => m < dados.periodo && v > 0).sort();
    if (!antes.length) return [];
    const media = soma(antes.map(([, v]) => v)) / antes.length, dif = x.valor - media, nome = String(x.descricao).split(' — ')[0];
    if (Math.abs(dif) < 30 || Math.abs(dif) / media < 0.15) return [];
    const serie = [...antes.slice(-6).map(([m, v]) => [nomeDoPeriodo(m).slice(0, 3), v]), ['este mês', x.valor]];
    return [{ id: `fixa-${x.id}`, tipo: 'conta', tom: dif > 0 ? 'atencao' : 'bom', titulo: `${nome} veio ${Math.round(Math.abs(dif / media) * 100)}% ${dif > 0 ? 'acima' : 'abaixo'} da média`,
      texto: `${brl0(x.valor)} este mês; antes, ${brl0(media)} em média (${dif > 0 ? '+' : '−'}${brl0(Math.abs(dif))})`, peso: Math.abs(dif), serie }];
  });
}

// 5. Recorrente escondido: a mesma loja uma vez por mês, com o mesmo valor (até 5%), em 2 meses ou mais, que não está
// na lista de recorrentes do cartão. Melhora com o tempo: as compras uma a uma só existem desde out/2026.
function recorrentesEscondidos(dados) {
  const it = cartaoDo(dados);
  const meses = [...(dados.mesesFechados || []).map(m => ({ p: m.periodo, l: m.lancamentosApp || [] })), { p: dados.periodo, l: it?.lancamentosApp || [] }];
  const assin = (it?.assinaturas || []).map(a => chaveLoja(a.nome)).filter(Boolean);
  const lojas = {};
  for (const { p, l } of meses) for (const c of l) {
    const k = chaveLoja(c.descricao);
    if (k.length < 2 || !(c.valor > 0) || /parcela/i.test(c.descricao)) continue;
    ((lojas[k] ||= {})[p] ||= []).push(c);
  }
  return Object.entries(lojas).flatMap(([k, porMes]) => {
    const ms = Object.keys(porMes).sort();
    if (ms.length < 2 || ms.some(m => porMes[m].length !== 1)) return [];
    const vals = ms.map(m => porMes[m][0].valor), min = Math.min(...vals), max = Math.max(...vals);
    if (max - min > min * 0.05 || assin.includes(k)) return [];
    const ult = porMes[ms.at(-1)][0];
    return [{ id: `rec-${k}`, tipo: 'recorrente', tom: 'atencao', titulo: `${ult.descricao} parece cobrança mensal`, texto: `${brl0(ult.valor)} em ${ms.length} meses seguidos e não está nas recorrentes do cartão. Se for assinatura, ponha lá para o app contar antes`,
      peso: ult.valor * 12, serie: ms.map(m => [nomeDoPeriodo(m).slice(0, 3), porMes[m][0].valor]) }];
  });
}

// 6. O salário contra o mês (resultado.saldoSalario dos meses fechados): quantos dos últimos 6 o salário não pagou.
function salario(dados) {
  const ms = (dados.mesesFechados || []).filter(m => Number.isFinite(m.resultado?.saldoSalario)).slice(-6);
  const neg = ms.filter(m => m.resultado.saldoSalario < 0);
  if (ms.length < 3 || neg.length < 3 || neg.length / ms.length < 0.5) return [];
  const media = -soma(neg.map(m => m.resultado.saldoSalario)) / neg.length;
  return [{ id: 'salario', tipo: 'salario', tom: 'atencao', titulo: neg.length === ms.length ? `Só com o salário, nenhum dos últimos ${ms.length} meses fechou` : `Só com o salário, ${neg.length} dos últimos ${ms.length} meses não fecharam`,
    // o Bruno confundiu com a sobra do mês (10/12): as duas contas ficam escritas lado a lado
    texto: `faltaram ${brl0(media)} por mês em média contando só o salário. É diferente da sobra do mês, que soma também as outras entradas (13º, PPR, dividendos)`, peso: media * 6,
    // o cálculo de cada mês (o Bruno pediu o racional): salário − contas fixas − variáveis (cartão, Pix e o resto)
    serie: ms.map(m => { const r = m.resultado, sal = r.receitaSalario ?? r.saldoSalario + (r.fixasTotal || 0) + (r.variaveisTotal || 0);
      return [nomeDoPeriodo(m.periodo).slice(0, 3), r.saldoSalario, Number.isFinite(r.fixasTotal) && Number.isFinite(r.variaveisTotal) ? `salário ${brl0(sal)} − contas fixas ${brl0(r.fixasTotal)} − variáveis ${brl0(r.variaveisTotal)}${Number.isFinite(r.saldo) ? ` · sobra do mês, com os extras: ${brl0(r.saldo)}` : ''}` : '']; }), fixo: true }];
}

// as linhas da gaveta de um padrão: [rótulo, valor em texto, nota]
export const linhasDoPadrao = p => (p.serie || []).map(([r, v, nota = '']) => [String(r), typeof v === 'number' ? brl0(v) : String(v), nota]);

const ORDEM = { atencao: 0, bom: 1, info: 2 };
export function padroesDoMes(dados, ctx) {
  const lista = [];
  for (const f of [categorias, habitos, contasFixas, recorrentesEscondidos, salario]) {
    try { lista.push(...f(dados, ctx)); } catch { /* um padrão que falha não derruba os outros */ }
  }
  return lista.sort((a, b) => ORDEM[a.tom] - ORDEM[b.tom] || b.peso - a.peso);
}
