// v12.0 (11/12/2026) — "o Lastro deixa de mostrar e passa a agir" (as 6 ideias da versão 12, escolhidas pelo Bruno):
// o plano para o salário fechar o mês, o limite do cartão antes de lançar, o "e se", o resumo do mês, onde pôr a sobra
// (carteira ligada ao caixa) e a aba Mais. Funções puras JSON → objeto (testáveis em Node) e o desenho da aba Mais.
// Não importa do app.js nem do telas.js (o telas.js e o hoje.js importam daqui).
import { brl, brl0, esc, icTom, linhas } from './graficos.js';
import { blocoCv, encaixarColunas, linhaCv, linkCv, listaCv, secaoCv } from './carvao.js';
import { folgaDoCaixa, livreDeVerdade, metaDoCartao } from './indicadores.js';
import { dataQueFecha, salarioDoMes, somaPrevista } from './lancamentos.js';
import { alocacaoVsAlvo } from './estrategia.js';
import { reserva } from './carteira.js';
import { listaAtivos, nomeAtivo } from './investimentos.js';
import { prazoResgate } from './liquidez.js';
import { mesmaCategoria, nomeCategoria, nomeLoja } from './categorias.js';
import { ordemAportes, textoItem } from './ficha.js';
import { valorParcela } from './extrato.js';
import { limiteDoCartao, metasDoCartao, totalDeOutros } from './cartao.js';
import { htmlRetro, retrospectiva } from './retro.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const pad = n => String(n).padStart(2, '0');
const centavos = v => Math.round(v * 100) / 100;
const soma = l => l.reduce((s, v) => s + (Number(v) || 0), 0);
const nomeDoPeriodo = p => MESES[Number(String(p).slice(5, 7)) - 1] || String(p);
const maiuscula = t => t[0].toUpperCase() + t.slice(1);
const somaMes = (ym, n) => { const [a, m] = String(ym).split('-').map(Number), t = a * 12 + m - 1 + n; return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`; };
const ultimoDia = ym => { const [a, m] = ym.split('-').map(Number); return new Date(Date.UTC(a, m, 0)).getUTCDate(); };
const ddmm = iso => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const pct = v => `${String(Math.round(v * 1000) / 10).replace('.', ',')}%`;
const valorCat = (lista, cat) => soma((lista || []).filter(c => mesmaCategoria(c.cat, cat)).map(c => c.valor));
const cartaoDo = dados => (dados?.despesasVariaveis || []).find(x => x.id === 'var-itau');
// "9.886,16", "9886,16", "9.886" (milhar) e "9886.16" → número
export function lerNumero(t) {
  const s = String(t ?? '').replace(/[R$\s]/g, '');
  if (!s) return 0;
  const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s);
  return Number.isFinite(n) ? centavos(n) : NaN;
}

// ---------- 1. O plano para o salário fechar o mês ----------
// Meta do mês = o salário menos as contas fixas: é o teto dos gastos variáveis (cartão, Pix e o resto) para o salário
// pagar o mês sozinho. Andamento = os variáveis até agora e no ritmo (o motor do painel: variaveis, variaveisProj,
// saldoSalProj). Onde cortar: cada categoria do cartão volta para o melhor mês dela nos meses fechados (o que já se provou
// possível; no máximo 40% de corte numa categoria), das que mais variam para as que menos, até cobrir o que falta. m: motor; → null sem salário no mês.
export function planoSalario(m, dados) {
  const c = m?.c || {};
  if (!(c.salario > 0) || !Number.isFinite(c.fixas)) return null;
  const teto = centavos(c.salario - c.fixas);
  // v14.1: sem o que outra pessoa paga no cartão (o dinheiro volta)
  const outros = totalDeOutros(dados), variaveis = centavos((c.variaveis || 0) - outros), proj = centavos(Number.isFinite(c.variaveisProj) ? c.variaveisProj - outros : variaveis);
  const saldo = centavos(Number.isFinite(c.saldoSalProj) ? c.saldoSalProj : teto - proj);
  const falta = Math.max(0, -saldo);
  const historico = (dados?.mesesFechados || []).filter(f => Number.isFinite(f.resultado?.saldoSalario)).slice(-6)
    .map(f => ({ periodo: f.periodo, saldo: f.resultado.saldoSalario }));
  const negativos = historico.filter(h => h.saldo < 0);
  const mediaFalta = negativos.length ? centavos(-soma(negativos.map(h => h.saldo)) / negativos.length) : 0;
  // o limite saudável do cartão contra a meta: se o cartão ficar no limite, o salário fecha?
  const limite = dados?.regras?.limiteSaudavelItau || 0;
  const foraDoCartao = Math.max(0, centavos(proj + outros - (Number.isFinite(c.itauProjetado) ? c.itauProjetado : c.itau || 0)));
  const limiteBasta = limite ? limite + foraDoCartao <= teto : null;
  const cortes = [];
  if (falta > 0) {
    const meses = (dados?.historicoItau || []).filter(h => Array.isArray(h.categorias) && h.categorias.length && (h.status || 'fechado') === 'fechado').slice(-6);
    if (meses.length >= 3) {
      const nomes = [];
      for (const x of meses.flatMap(h => h.categorias)) if (x?.cat && !nomes.some(n => mesmaCategoria(n, x.cat))) nomes.push(x.cat);
      const cand = nomes.map(cat => {
        const vals = meses.map(h => valorCat(h.categorias, cat)), presentes = vals.filter(v => v > 0);
        const media = soma(vals) / vals.length, melhor = Math.min(...presentes);
        // categoria que só aparece de vez em quando não tem "melhor mês" que se compare
        return presentes.length >= Math.ceil((vals.length * 2) / 3) ? { cat, nome: nomeCategoria(cat), media: centavos(media), melhor: centavos(melhor), folga: media - melhor } : null;
      }).filter(x => x && x.media >= 100 && x.folga >= 50).sort((a, b) => b.folga - a.folga);
      let resta = falta;
      for (const x of cand) {
        if (resta <= 0 || cortes.length >= 5) break;
        const corte = Math.min(Math.floor(Math.min(x.folga, x.media * 0.4) / 10) * 10, Math.ceil(resta / 10) * 10);
        if (corte < 30) continue;
        cortes.push({ cat: x.cat, nome: x.nome, media: x.media, melhor: x.melhor, corte, alvo: centavos(Math.max(x.melhor, x.media - corte)) });
        resta -= corte;
      }
    }
  }
  const cobre = soma(cortes.map(x => x.corte));
  const diasRest = Math.max(0, c.diasRest || 0);
  return {
    salario: centavos(c.salario), ferias: c.salarioFerias || 0, fixas: centavos(c.fixas), teto, variaveis, proj, saldo, falta, fecha: saldo >= 0, historico, mediaFalta, mesesNeg: negativos.length,
    cortes, cobre: centavos(cobre), resto: centavos(Math.max(0, falta - cobre)), limite, limiteBasta, foraDoCartao,
    porDia: diasRest ? centavos(Math.max(0, teto - variaveis) / diasRest) : 0, diasRest, pctUsado: teto > 0 ? variaveis / teto : 1,
  };
}

// ---------- 2. O limite do cartão antes de lançar ----------
// c: motor (itau = fatura até agora, diasRest); nesta = o que entra nesta fatura (à vista: o valor; parcelado: a 1ª
// parcela); proxima = a compra vai para a fatura seguinte. fechamento = 'AAAA-MM-DD' em que a fatura fecha.
// a fatura que fecha no último dia do mês recomeça no dia 1º; a que fecha antes recomeça no próprio dia (v12.8)
const recomecaEm = iso => (!/^\d{4}-\d{2}-\d{2}$/.test(iso) ? '' : Number(iso.slice(8)) === ultimoDia(iso.slice(0, 7)) ? `01/${pad((Number(iso.slice(5, 7)) % 12) + 1)}` : ddmm(iso));
const fechaRecomeca = (fecha, recomeca, fim = '.') => (fecha === recomeca ? `A fatura fecha em ${fecha} e a meta recomeça nesse dia${fim}` : `A fatura fecha em ${fecha} e a meta recomeça em ${recomeca}${fim}`);
export function impactoNoLimite(c, limite, { nesta = 0, parcelas = 1, parcela = 0, proxima = false, fechamento = '' } = {}) {
  if (!limite || !(nesta > 0)) return null;
  const recomeca = recomecaEm(fechamento);
  const outras = parcelas > 1 ? { n: parcelas - 1, valor: parcela } : null;
  if (proxima) return { proxima: true, outras, recomeca };
  const antes = c?.itau || 0, depois = centavos(antes + nesta);
  const cabe = centavos(Math.max(0, limite - depois)), diasRest = Math.max(0, c?.diasRest || 0);
  return { proxima: false, ocupa: nesta / limite, usado: depois / limite, depois, cabe, passa: centavos(Math.max(0, depois - limite)), jaPassava: antes > limite,
    porDia: diasRest ? centavos(cabe / diasRest) : 0, fecha: fechamento ? ddmm(fechamento) : '', recomeca, outras };
}
// v12.9: o custo de verdade da compra: quanto ela tira do pior dia dos próximos 12 meses, que é o que sobra para investir.
// Só contam as parcelas pagas até esse dia. l: livreDeVerdade. → { custo, sobra (o que ainda fica), aportes } ou null
export function custoNoPlano(m, l, dados, { valor = 0, parcelas = 1, parcela = 0, proxima = false } = {}) {
  if (!(valor > 0) || l?.piso == null || !l.mesPior) return null;
  const i = (m?.p12?.meses || []).findIndex(x => x.label === l.mesPior), vence = Number(dados?.calendario?.faturaCartao) || 1;
  const faturas = i + 1 - (proxima ? 1 : 0) - (l.diaPior < vence ? 1 : 0); // a fatura deste mês é paga no mês seguinte (i = 0)
  if (i < 0 || faturas < 1) return null;
  const custo = centavos(parcelas > 1 ? valor + parcela * (Math.min(parcelas, faturas) - 1) : valor);
  return { custo, sobra: centavos(l.piso - l.aportes - l.folga - custo), aportes: l.aportes };
}
export function textoCusto(k) {
  if (!k || k.custo < 100) return ''; // compra pequena não precisa de aviso
  if (k.sobra >= 0) return ` No plano: o que sobra para investir cai ${brl(k.custo)} e fica em ${brl(k.sobra)}.`;
  const falta = Math.min(-k.sobra, k.custo);
  return k.aportes > 0 ? ` No plano: tira ${brl(falta)} dos aportes já marcados.` : ` No plano: falta ${brl(falta)} para manter a folga da conta no pior dia do ano.`;
}
export function textoImpacto(i, { proxNome = '' } = {}) {
  if (!i) return '';
  const resto = i.outras ? ` As outras ${i.outras.n} ${i.outras.n === 1 ? 'parcela' : 'parcelas'} de ${brl(i.outras.valor)} ocupam a meta das próximas faturas.` : '';
  if (i.proxima) return `Cai na fatura de ${proxNome || 'mês que vem'}: não ocupa a meta deste mês.${resto}`;
  const volta = i.recomeca ? ` ${fechaRecomeca(i.fecha, i.recomeca)}` : '';
  if (i.jaPassava) return `O cartão já passou da meta do mês; com esta compra fica ${brl(i.passa)} acima, e isso sai da sobra do mês.${volta}${resto}`;
  if (i.passa > 0) return `Passa ${brl(i.passa)} da meta do mês (fatura em ${brl(i.depois)}): o que passar sai da sobra do mês.${volta}${resto}`;
  return `Ocupa ${pct(i.ocupa)} da meta do mês (a fatura vai a ${pct(i.usado)}). Depois dela cabem ${brl(i.cabe)}${i.porDia ? ` (${brl(i.porDia)} por dia)` : ''} até a fatura fechar.${i.recomeca ? ` A meta recomeça em ${i.recomeca}.` : ''}${resto}`;
}

// ---------- 3. E se… ----------
// Refaz a projeção de 12 meses do painel com o que muda: salário por mês (trocar de emprego), sem PPR, sem 13º, aporte a
// mais e gasto a menos por mês. Não recalcula o painel (ele é o motor): soma a diferença de cada mês, acumulada, ao saldo
// que o painel projetou; o 13º muda junto com o salário. O patrimônio lá na frente (projeção longa do painel, que rende
// tudo à TAXA_MENSAL dele) recebe a mesma diferença mês a mês, com juros; o aporte a mais aparece à parte (o que ele vira).
export const ESE_VAZIO = { salario: null, semPPR: false, sem13: false, aporte: 0, corte: 0 };
const RE_PPR = /\bP[PL]R\b/i, RE_13 = /13º|13o\b|d[eé]cimo/i;
// v12.8: o salário de que o "e se" parte é o normal (o do meio entre os meses da projeção), não o do mês aberto: em mês de
// férias o de agora é menor e "trocar de emprego" começava de um salário que não existe.
export function salarioBase(m) {
  const porMes = (m?.p12?.meses || []).map(x => soma((x.porDia || []).flatMap(p => p.eventos || []).filter(e => e.valor > 0 && /^Sal[áa]rio/i.test(e.desc || '')).map(e => e.valor))).filter(v => v > 0).sort((a, b) => a - b);
  return porMes.length ? centavos(porMes[Math.floor(porMes.length / 2)]) : m?.c?.salario || 0;
}
export function simularESe(m, o = {}) {
  const meses = m?.p12?.meses || [], base = salarioBase(m);
  if (meses.length < 2 || !(base > 0)) return null;
  const op = { ...ESE_VAZIO, ...o };
  const novoSal = op.salario > 0 ? op.salario : base, fator = novoSal / base;
  // a diferença de cada evento do dia em que ele acontece: salário (× fator), 13º (× fator ou fora), PPR (fora); o aporte a
  // mais sai no dia 1 e o gasto a menos só conta no fim do mês (o pior dia fica do lado seguro)
  const efeito = e => {
    const d = e.desc || '';
    if (RE_PPR.test(d)) return { renda: op.semPPR ? -e.valor : 0 };
    if (RE_13.test(d)) return { renda: op.sem13 ? -e.valor : e.valor * (fator - 1) };
    if (/^Sal[áa]rio/i.test(d) && e.valor > 0) return { renda: e.valor * (fator - 1), salario: true };
    return { renda: 0 };
  };
  let acum = 0;
  const linhasMes = meses.map(x => {
    const dias = x.porDia || [];
    let intra = -(op.aporte || 0), renda = 0, temSalario = false, piso = Infinity, pisoNovo = Infinity, fim = x.abertura || 0;
    for (const p of dias) {
      for (const e of p.eventos || []) { const f = efeito(e); intra += f.renda; renda += f.renda; temSalario ||= !!f.salario; }
      if (!Number.isFinite(p.saldo)) continue;
      fim = p.saldo; piso = Math.min(piso, p.saldo); pisoNovo = Math.min(pisoNovo, p.saldo + acum + intra);
    }
    if (!temSalario && novoSal !== base) { intra += novoSal - base; renda += novoSal - base; } // mês sem salário na agenda
    intra += op.corte || 0; renda += op.corte || 0;
    acum += intra;
    if (!Number.isFinite(piso)) { piso = fim; pisoNovo = fim + acum; }
    return { label: x.label, mes: x.mes, fim: centavos(fim), piso: centavos(piso), fimNovo: centavos(fim + acum), pisoNovo: centavos(Math.min(pisoNovo, fim + acum)), delta: { renda, total: intra } };
  });
  const pior = l => l.reduce((a, b) => (b.v < a.v ? b : a));
  const piorBase = pior(linhasMes.map(x => ({ label: x.label, v: x.piso }))), piorNovo = pior(linhasMes.map(x => ({ label: x.label, v: x.pisoNovo })));
  const negativo = linhasMes.find(x => x.pisoNovo < 0);
  // o patrimônio no fim da projeção longa: a diferença de renda de cada mês (pelo mês do ano), rendendo até lá
  let patrimonio = null;
  const lp = m?.plp, r = Number(lp?.TAXA_MENSAL);
  if (lp?.meses?.length && Number.isFinite(r)) {
    const porMes = Object.fromEntries(linhasMes.map(x => [x.mes, x.delta.renda]));
    const n = lp.meses.length;
    const extra = soma(lp.meses.map((x, i) => (porMes[x.mes] || 0) * (1 + r) ** (n - 1 - i)));
    const ult = lp.meses[n - 1];
    const aportes = op.aporte > 0 ? centavos(op.aporte * (((1 + r) ** n - 1) / (r || 1e-9))) : 0;
    patrimonio = { label: `${String(ult.mesLabel || '').toLowerCase()}/${ult.ano}`, base: centavos(ult.patrimonio), novo: centavos(ult.patrimonio + extra), anos: Math.round(n / 12),
      aportes, aportado: centavos((op.aporte || 0) * n), taxaAno: (1 + r) ** 12 - 1 };
  }
  const ult = linhasMes[linhasMes.length - 1];
  return { meses: linhasMes, fimBase: ult.fim, fimNovo: ult.fimNovo, ultimo: ult.label, piorBase, piorNovo, negativo: negativo ? { label: negativo.label, valor: negativo.pisoNovo } : null, patrimonio, mudou: linhasMes.some(x => Math.abs(x.delta.total) >= 0.005) };
}

// ---------- 4. O resumo do mês ----------
// No começo de cada mês: o que foi bem, o que foi mal, os padrões que o app notou e uma ação só para o mês seguinte. O mês
// resumido é o que acabou: o do painel quando ele já passou (falta fechar com o Claude, pelo motor), senão o último fechado.
export function resumoDoMes(m, dados, cart, ctx) {
  const c = m?.c || {}, it = cartaoDo(dados);
  const fechados = (dados?.mesesFechados || []).filter(f => f.resultado && Number.isFinite(f.resultado.saldo));
  let mes;
  if (ctx?.mesPassou && Number.isFinite(c.saldo)) {
    mes = { periodo: dados.periodo, aberto: true, saldo: c.saldoProj ?? c.saldo, saldoSalario: c.saldoSalProj, variaveis: c.variaveisProj ?? c.variaveis, fixas: c.fixas, salario: c.salario, itau: c.itau, limite: limiteDoCartao(dados), categorias: it?.categorias || [] };
  } else {
    const f = fechados[fechados.length - 1];
    if (!f) return null;
    const r = f.resultado, nome = nomeDoPeriodo(f.periodo);
    const hi = [...(dados.historicoItau || [])].reverse().find(h => String(h.mes || '').toLowerCase() === nome);
    const sal = r.receitaSalario ?? (Number.isFinite(r.saldoSalario) ? r.saldoSalario + (r.fixasTotal || 0) + (r.variaveisTotal || 0) : null);
    mes = { periodo: f.periodo, aberto: false, saldo: r.saldo, saldoSalario: r.saldoSalario, variaveis: r.variaveisTotal, fixas: r.fixasTotal, salario: sal, itau: Number.isFinite(f.itau) ? f.itau : hi?.valor, limite: (l => l && l + (f.deOutros || 0))(f.metaCartao || dados?.regras?.limiteSaudavelItau || 0), categorias: hi?.categorias || [] };
  }
  const antes = fechados.filter(f => f.periodo < mes.periodo).slice(-5).map(f => f.resultado);
  const media = k => { const v = antes.map(r => r[k]).filter(Number.isFinite); return v.length ? soma(v) / v.length : null; };
  const nomeMes = nomeDoPeriodo(mes.periodo), seguinte = nomeDoPeriodo(somaMes(mes.periodo, 1));
  const bem = [], mal = [];
  if (Number.isFinite(mes.saldo)) (mes.saldo >= 0 ? bem : mal).push({ texto: mes.saldo >= 0 ? `Sobrou ${brl0(mes.saldo)} no mês` : `Faltaram ${brl0(-mes.saldo)} no mês`, valor: mes.saldo });
  const mSal = media('saldoSalario');
  if (Number.isFinite(mes.saldoSalario)) {
    if (mes.saldoSalario >= 0) bem.push({ texto: `O salário pagou o mês sozinho (sobraram ${brl0(mes.saldoSalario)})`, valor: mes.saldoSalario });
    else if (mSal != null && mes.saldoSalario - mSal >= 100) mal.push({ texto: `Só com o salário faltaram ${brl0(-mes.saldoSalario)}, menos que a média (${brl0(-mSal)})`, valor: mes.saldoSalario });
    else mal.push({ texto: `Só com o salário faltaram ${brl0(-mes.saldoSalario)}${mSal != null ? ` (média ${brl0(Math.abs(mSal))})` : ''}`, valor: mes.saldoSalario });
  }
  const { limite } = mes;
  if (limite && Number.isFinite(mes.itau)) (mes.itau <= limite ? bem : mal).push({ texto: mes.itau <= limite ? `Cartão dentro da meta (${brl0(mes.itau)} de ${brl0(limite)})` : `Cartão ${brl0(mes.itau - limite)} acima da meta (${brl0(mes.itau)})`, valor: mes.itau });
  const mVar = media('variaveisTotal');
  if (mVar != null && Number.isFinite(mes.variaveis) && Math.abs(mes.variaveis - mVar) >= 150) (mes.variaveis < mVar ? bem : mal).push({ texto: `Gastos variáveis ${brl0(Math.abs(mes.variaveis - mVar))} ${mes.variaveis < mVar ? 'abaixo' : 'acima'} da média (${brl0(mes.variaveis)})`, valor: mes.variaveis });
  // categorias do cartão contra a média delas nos meses de antes
  const idx = [...(dados?.historicoItau || [])].map((h, i) => ({ h, i })).reverse().find(x => String(x.h.mes || '').toLowerCase() === nomeMes)?.i;
  const hAntes = (dados?.historicoItau || []).slice(0, mes.aberto ? undefined : idx ?? 0).filter(h => Array.isArray(h.categorias) && h.categorias.length).slice(-5);
  const cats = [];
  if (hAntes.length >= 3) for (const x of mes.categorias || []) {
    const mc = soma(hAntes.map(h => valorCat(h.categorias, x.cat))) / hAntes.length, dif = (x.valor || 0) - mc;
    if (mc >= 100 && Math.abs(dif) >= 100 && Math.abs(dif) / mc >= 0.2) cats.push({ nome: nomeCategoria(x.cat), valor: x.valor, media: mc, dif });
  }
  cats.sort((a, b) => Math.abs(b.dif) - Math.abs(a.dif));
  for (const x of cats.filter(x => x.dif < 0).slice(0, 2)) bem.push({ texto: `${x.nome}: ${brl0(x.valor)}, ${brl0(-x.dif)} abaixo da média`, valor: x.valor });
  for (const x of cats.filter(x => x.dif > 0).slice(0, 2)) mal.push({ texto: `${x.nome}: ${brl0(x.valor)}, ${brl0(x.dif)} acima da média`, valor: x.valor });
  // o patrimônio no mês (a carteira): contra o mês anterior
  const hm = cart?.historico_mensal || {}, pv = k => hm[k]?.patrimonio_total ?? hm[k]?.patrimonio_parcial;
  const pa = pv(mes.periodo), pb = pv(somaMes(mes.periodo, -1));
  if (Number.isFinite(pa) && Number.isFinite(pb) && Math.abs(pa - pb) >= 100) (pa > pb ? bem : mal).push({ texto: `Patrimônio ${pa > pb ? 'subiu' : 'caiu'} ${brl0(Math.abs(pa - pb))} (${brl0(pa)})`, valor: pa - pb });
  // uma ação só: o salário, depois o cartão, depois a categoria que mais passou
  const ps = !mes.aberto && !ctx?.mesPassou ? planoSalario(m, dados) : null;
  // v12.8: o teto do mês seguinte sai do salário e das contas DELE (os valores já conhecidos), não dos do mês que acabou
  const ymSeg = somaMes(mes.periodo, 1), doSeg = dados?.periodo && ymSeg > dados.periodo ? centavos(salarioDoMes(dados, ymSeg) - somaPrevista(dados, 'despesasFixas', { mes: ymSeg })) : null;
  const tetoSeg = doSeg != null ? doSeg : ps ? ps.teto : Number.isFinite(mes.salario) && Number.isFinite(mes.fixas) ? centavos(mes.salario - mes.fixas) : null;
  const pior = cats.filter(x => x.dif > 0)[0];
  let acao;
  if (Number.isFinite(mes.saldoSalario) && mes.saldoSalario < 0 && tetoSeg > 0) acao = { titulo: `Em ${seguinte}: no máximo ${brl0(tetoSeg)} em gastos variáveis`, sub: `é o que o salário paga depois das contas fixas${ps?.cortes[0] ? `; o corte que mais ajuda: ${ps.cortes[0].nome} de ${brl0(ps.cortes[0].media)} para ${brl0(ps.cortes[0].alvo)}` : pior ? `; o que mais passou: ${pior.nome}` : ''}`, attr: 'data-ir-aba="mais/salario"' };
  else if (limite && mes.itau > limite) acao = { titulo: `Em ${seguinte}: segurar o cartão em ${brl0(metasDoCartao(dados, 2).find(x => x.ym === ymSeg)?.meta || limite)}`, sub: `${nomeMes} fechou ${brl0(mes.itau - limite)} acima`, attr: 'data-ir-aba="mais/cartao"' };
  else if (pior) acao = { titulo: `Em ${seguinte}: ${pior.nome} perto de ${brl0(pior.media)}`, sub: `em ${nomeMes} foram ${brl0(pior.valor)}`, attr: 'data-ir-aba="mes/padroes"' };
  else acao = { titulo: `Em ${seguinte}: pôr a sobra para render`, sub: 'o mês foi bem; veja onde aplicar', attr: 'data-ir-aba="mais/sobra"' };
  return { periodo: mes.periodo, nome: nomeMes, aberto: mes.aberto, bem, mal, acao };
}
// Hoje mostra o resumo do dia 1 ao 7 do mês seguinte (e enquanto o mês que acabou não foi fechado)
export const mostrarResumoNoHoje = (res, dados, ctx) => !!res && (ctx?.mesPassou || (res.periodo === somaMes(dados?.periodo || '', -1) && ctx?.diaHoje <= 7));

// ---------- 5. Onde pôr a sobra (a carteira ligada ao caixa) ----------
// A sobra de verdade (o pior dia dos próximos 12 meses menos os aportes do plano, livreDeVerdade) menos a folga do caixa vira
// destinos pela estratégia: primeiro a reserva (liquidez), depois a ordem dos aportes (sem os pausados) nas classes que
// estão abaixo do alvo. Se a conta fica negativa mesmo sem os aportes, o contrário: quanto resgatar e de onde (a ordem
// de resgate, o prazo de cada um). Cada destino diz o propósito que cumpre (diversificar, proteger, crescer, liquidez).
const PROPOSITO = {
  reserva: 'liquidez: imprevisto sem vender nada no prejuízo',
  dolar: 'proteção do cenário brasileiro (câmbio) e diversificação lá fora',
  ouro: 'proteção em crise e diversificação',
  cripto: 'crescimento, com peso pequeno',
  renda_fixa: 'proteção com juro alto e liquidez',
  fiis: 'crescimento e renda todo mês',
  acoes_br: 'crescimento',
  etfs: 'crescimento',
  etfs_fiis: 'crescimento e renda',
};
const CLASSE_ALVO = { renda_fixa: 'renda_fixa', fiis: 'fiis', etfs: 'acoes_br', ouro: 'ouro', dolar: 'dolar', cripto: 'cripto' };
function classeDoAtivo(cart, chave, ativos) {
  if ((cart?.meta_dolarizacao?.conta_como_dolar || []).includes(chave)) return 'dolar';
  const a = ativos.find(x => x.chave === chave);
  return a ? CLASSE_ALVO[a.classe] || a.classe : chave === 'cripto' ? 'cripto' : null;
}
export function ondeAplicar(m, dados, cart, ctx) {
  if (!cart || !m?.c) return null;
  const l = livreDeVerdade(m, dados, cart, ctx);
  if (l.piso == null) return null;
  const folga = l.folga; // v12.5: a mesma folga do aporte (folgaDoCaixa)
  let aloc = null, ativos = [];
  try { aloc = alocacaoVsAlvo(cart); ativos = listaAtivos(cart); } catch { /* carteira sem estratégia */ }
  const base = { piso: l.piso, aportes: l.aportes, folga, mesPior: l.mesPior };
  // a conta fica negativa no mês que vem mesmo sem os aportes do plano: resgatar (buraco mais longe só segura a sobra)
  if (l.piso < 0 && (l.piorProx || !l.mesPior)) {
    const precisa = Math.ceil((-l.piso + folga) / 100) * 100;
    const ordem = (cart.estrategia?.prioridade_resgate || []).map(i => (typeof i === 'object' && i.ativo ? i.ativo : null)).filter(Boolean);
    const cands = ordem.map(k => ativos.find(a => a.chave === k)).filter(a => a && a.valor > 0);
    const de = cands.find(a => a.valor >= precisa) || cands[0] || null;
    const prazo = de ? prazoResgate(cart, de.chave, de.classe) : null;
    return { ...base, modo: 'resgatar', valor: precisa, de: de ? { chave: de.chave, nome: de.nome || nomeAtivo(de.chave), prazo: prazo?.texto || '', valor: de.valor } : null, dia: l.diaPior, proposito: PROPOSITO.reserva };
  }
  // os aportes do plano já passam do caixa: a sobra já tem dono (o Plano sugere dividir)
  if (l.planoPassa > 0) return { ...base, modo: 'plano', valor: l.planoPassa };
  const sobra = Math.floor(Math.max(0, (l.caixa ?? 0) - folga) / 100) * 100;
  if (sobra < 100) return { ...base, modo: 'nada', valor: 0 };
  const destinos = [];
  let resta = sobra;
  const r = reserva(cart);
  if (r && r.alvo > r.atual) { // v12.5: sem reserva no perfil, quebrava e o Onde pôr a sobra sumia
    const v = Math.min(resta, Math.ceil((r.alvo - r.atual) / 100) * 100);
    destinos.push({ titulo: 'Reserva de emergência', classe: 'reserva', valor: v, porque: `faltam ${brl0(r.alvo - r.atual)} para ${brl0(r.alvo)}`, proposito: PROPOSITO.reserva });
    resta -= v;
  }
  const dado = {};
  const linhaDe = classe => aloc?.linhas.find(x => x.classe === classe) || aloc?.linhas.find(x => x.classe === 'etfs_fiis' && ['fiis', 'acoes_br', 'etfs'].includes(classe));
  for (const item of ordemAportes(cart.estrategia, ativos)) {
    if (resta < 100 || destinos.length >= 3) break;
    const chave = item.chaves[0], classe = chave ? classeDoAtivo(cart, chave, ativos) : null, ln = classe ? linhaDe(classe) : null;
    if (!ln) continue;
    const falta = Math.floor((ln.falta - (dado[ln.classe] || 0)) / 100) * 100;
    if (falta < 100) continue;
    const v = Math.min(resta, falta);
    dado[ln.classe] = (dado[ln.classe] || 0) + v;
    destinos.push({ titulo: textoItem(item.item), ativo: chave, classe: ln.classe, valor: v, porque: `${ln.nome}: ${pct(ln.pct / 100)} da carteira, alvo ${pct(ln.alvo / 100)}`, proposito: PROPOSITO[ln.classe] || PROPOSITO[classe] || 'diversificação' });
    resta -= v;
  }
  // tudo no alvo (ou sem estratégia): a sobra vai para o primeiro da ordem, ou fica na renda fixa
  if (resta >= 100) {
    if (destinos.length) destinos[destinos.length - 1].valor += resta;
    else destinos.push({ titulo: 'Renda fixa com liquidez diária', classe: 'renda_fixa', valor: resta, porque: 'nenhuma classe está abaixo do alvo', proposito: PROPOSITO.renda_fixa });
  }
  const claude = (Array.isArray(cart.analise_mercado?.o_que_fazer) ? cart.analise_mercado.o_que_fazer : []).find(t => typeof t === 'string' && /apor|invest|compr|resgat/i.test(t)) || '';
  return { ...base, modo: 'aplicar', valor: sobra, destinos, claude, claudeData: cart.analise_mercado?.data_geral || '' };
}

// ---------- 7. Antecipar parcelas do cartão (v12.1, ideia de 14/12) ----------
// O Itaú deixa antecipar as parcelas que faltam com um desconto (no print de 14/12: 9,5% ao ano). Antecipar = pagar hoje
// em vez de deixar o dinheiro rendendo até cada vencimento. Compensa só quando o desconto passa o que o dinheiro rende
// líquido (CDI de hoje menos o IR pelo prazo de cada parcela) e o caixa dos próximos 12 meses aguenta pagar de uma vez.
// Valor presente de cada parcela j meses à frente: no banco, parcela ÷ (1 + desconto)^j; rendendo, parcela ÷ (1 + CDI líquido)^j.
export const DESCONTO_ANTECIPAR = 9.5; // % ao ano, o que o Itaú mostrou em 14/12/2026 (o Bruno troca na própria tela)
const irDoPrazo = meses => (meses <= 6 ? 0.225 : meses <= 12 ? 0.2 : meses <= 24 ? 0.175 : 0.15);
const mesesEntre = (a, b) => { const [a1, m1] = a.split('-').map(Number), [a2, m2] = b.split('-').map(Number); return (a2 - a1) * 12 + (m2 - m1); };
export function anteciparParcelas(m, dados, cart, ctx, { cdiAnual = null, desconto = DESCONTO_ANTECIPAR } = {}) {
  const it = cartaoDo(dados), periodo = dados?.periodo;
  if (!it || !periodo) return null;
  const dm = (1 + desconto / 100) ** (1 / 12) - 1;
  const cdiMes = cdiAnual > 0 ? (1 + cdiAnual / 100) ** (1 / 12) - 1 : null;
  const itens = (it.parcelamentos || []).map((p, indice) => {
    const restam = p.ultimaParcela ? mesesEntre(periodo, p.ultimaParcela) : 0, parcela = valorParcela(p);
    if (!(restam > 0) || !(parcela > 0)) return null;
    let banco = 0, rende = 0;
    for (let j = 1; j <= restam; j++) {
      banco += parcela / (1 + dm) ** j;
      if (cdiMes != null) rende += parcela / (1 + cdiMes * (1 - irDoPrazo(j))) ** j;
    }
    const total = centavos(parcela * restam);
    return { indice, nome: nomeLoja(String(p.item || '').split(/ \(| — /)[0].trim()), cat: p.cat || '', parcela, restam, total, ate: p.ultimaParcela,
      pagaria: centavos(banco), economia: centavos(total - banco), ganho: cdiMes == null ? null : centavos(rende - banco) };
  }).filter(Boolean);
  if (!itens.length) return null;
  const somaDe = (l, k) => centavos(soma(l.map(x => x[k])));
  const folga = folgaDoCaixa(dados);
  let cabe = null, mesPior = '';
  try { const l = livreDeVerdade(m, dados, cart, ctx); if (l.caixa != null) cabe = centavos(Math.max(0, l.caixa - folga)); mesPior = l.mesPior; } catch { /* sem projeção */ }
  // o líquido do CDI de hoje no prazo de 6 meses (o IR mais alto): é o número que o desconto tem de passar
  const cdiLiquido = cdiAnual > 0 ? ((1 + cdiMes * (1 - 0.225)) ** 12 - 1) * 100 : null;
  const base = { itens: itens.sort((a, b) => (b.ganho ?? b.economia) - (a.ganho ?? a.economia)), desconto, cdiAnual, cdiLiquido, cabe, folga, mesPior,
    total: somaDe(itens, 'total'), pagaria: somaDe(itens, 'pagaria'), economia: somaDe(itens, 'economia'), ganho: cdiMes == null ? null : somaDe(itens, 'ganho') };
  if (base.ganho == null) return { ...base, modo: 'sem-cdi', escolhidas: [] };
  const valem = base.itens.filter(x => x.ganho > 0.5);
  if (!valem.length) return { ...base, modo: 'nao', escolhidas: [] };
  // compensa: as que mais ganham, até o que cabe no caixa
  const escolhidas = [];
  let resta = cabe ?? 0;
  for (const x of valem) if (x.pagaria <= resta) { escolhidas.push(x); resta -= x.pagaria; }
  return { ...base, modo: escolhidas.length ? 'sim' : 'sem-caixa', escolhidas, pagarEscolhidas: somaDe(escolhidas, 'pagaria'), ganhoEscolhidas: somaDe(escolhidas, 'ganho') };
}

// o desconto que o Bruno digitou fica neste aparelho (é a oferta do banco, muda pouco)
export const descontoGuardado = () => { try { const v = Number(localStorage.getItem('lastro-desconto-antecipar')); return v > 0 && v < 100 ? v : DESCONTO_ANTECIPAR; } catch { return DESCONTO_ANTECIPAR; } };
const pctTaxa = v => `${String(Math.round(v * 10) / 10).replace('.', ',')}%`;
export function htmlAntecipar(a) {
  if (!a) return '';
  const fim = ym => `${MESES[Number(ym.slice(5, 7)) - 1].slice(0, 3)}/${ym.slice(2, 4)}`;
  const linha = x => linhaCv({ titulo: x.nome, attr: `data-parcelamento="${x.indice}"`,
    sub: esc(`${x.restam}× ${brl(x.parcela)} até ${fim(x.ate)} · o banco cobraria ~${brl(x.pagaria)}${x.ganho == null ? '' : x.ganho > 0 ? ` · ganha ${brl(x.ganho)}` : ` · perde ${brl(-x.ganho)}`}`),
    valor: esc(brl(x.total)) });
  const conta = a.cdiAnual ? `Desconto do banco: ${pctTaxa(a.desconto)} ao ano. O dinheiro na renda fixa a 100% do CDI (${pctTaxa(a.cdiAnual)} ao ano) rende ~${pctTaxa(a.cdiLiquido)} já sem o IR de 6 meses.` : `Desconto do banco: ${pctTaxa(a.desconto)} ao ano.`;
  const topo = {
    nao: `<p class="cv-resumo"><span class="chip tom-bom">${icTom('bom')}Não antecipe agora</span></p><p class="cv-texto">Deixar o dinheiro rendendo até cada parcela vencer ganha mais que o desconto do Itaú. Antecipar tudo hoje custaria ${esc(brl(a.pagaria))} e você perderia ~${esc(brl(-a.ganho))} de rendimento. Só vale a pena se precisar liberar o limite do cartão para uma compra grande.</p>`,
    sim: `<p class="cv-resumo"><span class="chip tom-bom">${icTom('bom')}Vale antecipar ${a.escolhidas.length === 1 ? '1 compra' : `${a.escolhidas.length} compras`}</span></p><p class="cv-texto">O desconto passa o que o dinheiro rende. Antecipe ${esc(a.escolhidas.map(x => x.nome).join(', '))}: paga ~${esc(brl(a.pagarEscolhidas))} na fatura aberta e ganha ~${esc(brl(a.ganhoEscolhidas))} contra deixar rendendo. O caixa aguenta (sobram ${esc(brl0((a.cabe ?? 0) - a.pagarEscolhidas))} além da folga).</p>`,
    'sem-caixa': `<p class="cv-resumo"><span class="chip tom-atencao">${icTom('atencao')}Compensaria, mas o caixa não aguenta</span></p><p class="cv-texto">O desconto passa o que o dinheiro rende, mas o pior dia dos próximos 12 meses${a.mesPior ? ` (${esc(a.mesPior.toLowerCase())})` : ''} não tem folga para pagar de uma vez (cabem ${esc(brl0(a.cabe ?? 0))}). Espere a sobra do próximo salário.</p>`,
    'sem-cdi': `<p class="cv-texto">Sem o CDI de hoje o app não compara com o rendimento. Se antecipasse tudo, o desconto seria de ~${esc(brl(a.economia))} sobre ${esc(brl(a.total))}.</p>`,
  }[a.modo];
  const como = `<p class="gr11">Como fazer no Itaú</p><p class="cv-texto">No app do Itaú: cartão › Antecipar compras parceladas. Marque as compras, confira o desconto e toque em Continuar. Depois, aqui, toque na compra e em <b>Antecipei no banco</b> com o valor que o Itaú cobrou: as próximas faturas e a projeção já ficam certas.</p>`;
  const corpo = `${listaCv(a.itens.map(linha))}
    <label class="v12-campo-taxa">Desconto que o Itaú oferece (% ao ano)<input class="campo" data-antecipar-taxa inputmode="decimal" autocomplete="off" value="${esc(String(a.desconto).replace('.', ','))}"></label>
    <p class="cv-nota">${esc(conta)} O valor de cada compra é uma estimativa; o exato aparece no app do banco.</p>${a.modo === 'nao' ? '' : como}`;
  // v12.9: sem vantagem clara, a resposta basta; a lista abre no toque
  return `${secaoCv('Antecipar parcelas do cartão', { id: 'v10-mais-antecipar', link: `<span class="cv-nota">${esc(brl0(a.total))} a vencer</span>` })}${blocoCv(`${topo}
    ${a.modo !== 'sim' ? `<details class="feitos-cv"><summary>Ver as ${a.itens.length} compras e mudar o desconto</summary>${corpo}</details>` : corpo}`)}`;
}

// ---------- 6. A aba Mais ----------
// As ferramentas para agir (v12): o salário, a sobra, o e se, o resumo e o limite do cartão; e o menu de sempre.
const detalhe = (id, titulo, corpo) => `<template id="${id}"><h2 class="detalhe-titulo">${esc(titulo)}</h2>${corpo}</template>`;
const linhasDet = pares => listaCv(pares.filter(Boolean).map(([t, v, sub = '']) => linhaCv({ titulo: t, valor: v, sub })));
const tile = tom => `<span class="ic-tile tom-${tom}">${icTom(tom)}</span>`;
const barra = (fracao, tom = '') => `<i class="tr11 v12-barra ${tom}"><i style="width:${Math.max(2, Math.min(100, Math.round(fracao * 100)))}%"></i></i>`;

export function htmlSalario(ps, ctx, o = {}) {
  if (!ps) return '';
  const mes = MESES[ctx.mes - 1];
  const hist = ps.historico.map(h => [`${nomeDoPeriodo(h.periodo).slice(0, 3)}`, `<span class="${h.saldo < 0 ? 'cai' : 'sobe'}">${esc(brl0(h.saldo))}</span>`]);
  const det = detalhe('det-v12-salario', 'Como a meta é calculada', `${linhasDet([
    ['Salário do mês', esc(brl(ps.salario)), ps.ferias ? esc(`com ${brl(ps.ferias)} já pagos nas férias`) : ''], ['Contas fixas do mês', esc(brl(ps.fixas))],
    ['Teto dos gastos variáveis (salário − contas fixas)', esc(brl(ps.teto))],
    ['Variáveis até agora', esc(brl(ps.variaveis))],
    ['Variáveis no ritmo do mês', esc(brl(ps.proj))],
    ...hist.map(([r, v]) => [`Só com o salário em ${r}`, v]),
  ])}<p class="cv-texto">A meta é o salário pagar o mês sozinho: ele menos as contas fixas é o máximo para os gastos variáveis (cartão, Pix e o resto). 13º, PPR e dividendos ficam de fora de propósito: com eles a conta fecha, mas cada mês que depende deles come a reserva no resto do ano.</p>`);
  const aberto = !!o.abertos?.has('cortar'); // v14.1: a lista abre no toque
  const corte = !ps.cortes.length ? '' : !aberto ? linkCv(`Onde cortar (${ps.cortes.length} ${ps.cortes.length === 1 ? 'categoria' : 'categorias'})`, 'data-abrir="cortar"') : `<p class="cv-texto"><b>Onde cortar</b> (cada categoria cai até 40%, sem passar do melhor mês dela nos últimos meses):</p>${listaCv(ps.cortes.map(x => linhaCv({ titulo: x.nome, sub: esc(`média ${brl0(x.media)} → ${brl0(x.alvo)} (o melhor mês foi ${brl0(x.melhor)})`), valor: esc(`−${brl0(x.corte)}`) })))}${ps.resto > 0 ? `<p class="cv-nota">Os cortes acima cobrem ${esc(brl0(ps.cobre))}; os outros ${esc(brl0(ps.resto))} saem do Pix e do resto.</p>` : ''}${linkCv('Ver menos', 'data-fechar="cortar"')}`;
  const limite = ps.limite && ps.limiteBasta != null ? `<p class="sugestao11"><b>${ps.limiteBasta ? 'Basta o limite do cartão:' : 'Só o limite do cartão não basta:'}</b> ${ps.limiteBasta ? `com o cartão no seu limite saudável (${esc(brl0(ps.limite))}) e o resto no ritmo, o salário fecha o mês.` : `mesmo com o cartão no seu limite saudável (${esc(brl0(ps.limite))}), faltam ${esc(brl0(ps.limite + ps.foraDoCartao - ps.teto))}: o corte tem de vir também do Pix e do resto.`}</p>` : '';
  const topo = ps.fecha
    ? `<p class="cv-texto">No ritmo, o salário paga ${esc(mes)} sozinho. Continue até ${esc(brl0(ps.teto))} em gastos variáveis.</p>`
    : `<p class="cv-texto"><b>Meta de ${esc(mes)}:</b> no máximo ${esc(brl0(ps.teto))} em gastos variáveis${ps.porDia > 0 ? `; até a fatura fechar, ${esc(brl0(ps.porDia))} por dia` : ps.variaveis > ps.teto ? ', e já passou' : ''}.${ps.mesesNeg ? ` Nos últimos ${ps.historico.length} meses, ${ps.mesesNeg} não fecharam (faltaram ${esc(brl0(ps.mediaFalta))} em média).` : ''}</p>`;
  return `${secaoCv('O salário fecha o mês?', { id: 'v10-mais-salario', link: linkCv('Como calcula', 'data-detalhe="det-v12-salario"') })}${blocoCv(`${topo}
    <div class="v12-meta"><span>Variáveis até agora <b class="num">${esc(brl0(ps.variaveis))}</b></span><span>Meta <b class="num">${esc(brl0(ps.teto))}</b></span></div>${barra(ps.pctUsado, ps.proj > ps.teto ? 'acima' : '')}${limite}${corte}`)}${det}`;
}

export function htmlSobra(oa) {
  if (!oa) return '';
  const cab = secaoCv('Onde pôr a sobra', { id: 'v10-mais-sobra', link: oa.valor && oa.modo === 'aplicar' ? `<span class="cv-nota">${esc(brl0(oa.valor))}</span>` : '' });
  const nota = `<p class="cv-nota">Conta: o pior dia dos próximos 12 meses (${esc([oa.mesPior.toLowerCase(), brl0(oa.piso)].filter(Boolean).join(', '))}) menos os aportes do plano ainda por fazer (${esc(brl0(oa.aportes))}) e uma folga de ${esc(brl0(oa.folga))} na conta.</p>`;
  if (oa.modo === 'resgatar') return cab + blocoCv(`<p class="cv-resumo"><span class="chip tom-ruim">${icTom('ruim')}Resgatar ${esc(brl0(oa.valor))}</span></p><p class="cv-texto">A conta fica em ${esc(brl0(oa.piso))} no pior dia de ${esc(oa.mesPior.toLowerCase())}${oa.dia ? ` (dia ${oa.dia})` : ''}, mesmo sem os aportes do plano.${oa.de ? ` Pela ordem de resgate da estratégia: <b>${esc(oa.de.nome)}</b>${oa.de.prazo ? ` (cai na conta em ${esc(oa.de.prazo)})` : ''}.` : ''} Propósito: ${esc(oa.proposito)}.</p>${nota}`);
  if (oa.modo === 'plano') return cab + blocoCv(`<p class="cv-texto">A sobra já tem dono: os aportes do plano passam ${esc(brl0(oa.valor))} do que cabe no pior dia dos próximos 12 meses${oa.mesPior ? ` (${esc(oa.mesPior.toLowerCase())})` : ''}. A sugestão de como dividir está no Plano.</p>${linkCv('Ver no Plano', 'data-aba="analises"')}`);
  if (oa.modo === 'nada') return cab + blocoCv(`<p class="cv-texto">Este mês não sobra além do plano: o que fica na conta segura os próximos meses.</p>${nota}`);
  return cab + blocoCv(`${listaCv(oa.destinos.map(d => linhaCv({ icone: tile('info'), titulo: d.titulo, sub: esc(`${d.porque} · ${d.proposito}`), valor: esc(brl0(d.valor)) })))}
    ${oa.claude ? `<p class="sugestao11"><b>O Claude${oa.claudeData ? `, em ${esc(ddmm(oa.claudeData))}` : ''}:</b> ${esc(oa.claude)}</p>` : ''}${nota}
    <p class="cv-nota">Sugestão do app pela estratégia (ordem dos aportes e alvos). Para investir, use o + › Investir.</p>`);
}

// v14.1: depois do dia 10, só a ação; o que foi bem e mal abre no toque. O que o app notou está no Hoje e no Mês
export function htmlResumoMes(res, curto = false) {
  if (!res) return '';
  const lista = (itens, tom) => listaCv(itens.map(x => linhaCv({ icone: tile(tom), titulo: x.texto })));
  return `${secaoCv(`Resumo de ${res.nome}`, { id: 'v10-mais-resumo', link: res.aberto ? '<span class="cv-nota">falta fechar</span>' : '' })}${blocoCv(`
    <button type="button" class="aviso11 v12-acao" ${res.acao.attr}><span><b>${esc(res.acao.titulo)}</b><small>${esc(res.acao.sub)}</small></span><em>A ação do mês</em></button>
    ${curto ? linkCv(`O que foi bem e mal (${res.bem.length + res.mal.length})`, 'data-abrir="resumo-mes"') : `${res.bem.length ? `<p class="gr11">Foi bem</p>${lista(res.bem, 'bom')}` : ''}
    ${res.mal.length ? `<p class="gr11">Foi mal</p>${lista(res.mal, 'ruim')}` : ''}`}`)}`;
}

// v14.1: a meta do mês, como ela foi feita e os próximos degraus até o limite saudável
export function htmlLimite(m, dados, ctx, { github = false } = {}) {
  const c = m?.c || {}, limite = limiteDoCartao(dados), outros = totalDeOutros(dados);
  if (!limite || ctx.mesPassou) return '';
  const iso = dataQueFecha(dados), fecha = ddmm(iso), recomeca = recomecaEm(iso), metas = metasDoCartao(dados, 13), { meta, destino, comprometido, livre, mediaLivre, fixa } = metas[0];
  const usado = (c.itau || 0) / limite, proj = c.itauProjetado, dica = metaDoCartao(c, dados), mes = MESES[ctx.mes - 1];
  const chega = metas.findIndex(x => x.meta <= destino), degraus = metas.slice(1, chega > 0 ? Math.min(chega, 6) + 1 : 5), corte = mediaLivre ? 1 - livre / mediaLivre : 0;
  const como = fixa ? `Você fixou a meta em ${brl0(meta)}.` : meta <= destino ? `A meta já é o seu limite saudável, ${brl0(destino)}.`
    : `Já entram ${brl0(comprometido)} de parcelas e recorrentes; sobram ${brl0(livre)} para gastar${corte >= 0.03 ? `, ${Math.round(corte * 100)}% menos que a sua média de ${brl0(mediaLivre)}` : ''}.`;
  return `${secaoCv('Meta do cartão', { id: 'v10-mais-cartao', link: github ? linkCv('Mudar', 'data-meta-cartao') : '' })}${blocoCv(`
    <div class="v12-meta"><span>Fatura até agora <b class="num">${esc(brl0(c.itau || 0))}</b></span><span>Meta de ${esc(mes)} <b class="num">${esc(brl0(limite))}</b></span></div>${barra(usado, usado > 1 ? 'acima' : usado > 0.8 ? 'perto' : '')}
    <p class="cv-texto">${usado > 1 ? `Passou ${esc(brl0((c.itau || 0) - limite))} da meta.` : `Usado ${esc(pct(usado))}; cabem ${esc(brl0(limite - (c.itau || 0)))}${c.diasRest ? ` (${esc(brl0((limite - (c.itau || 0)) / c.diasRest))} por dia)` : ''}.`}${Number.isFinite(proj) && proj > 0 ? ` No ritmo, fecha em ${esc(brl0(proj))}.` : ''} ${esc(fechaRecomeca(fecha, recomeca))}</p>
    ${dica ? `<p class="sugestao11"><b>O que ainda dá:</b> gastar até ${esc(brl0(dica.porDia))} por dia e fechar em ${esc(brl0(dica.alvo))}${dica.ritmo > dica.alvo ? ` em vez de ${esc(brl0(dica.ritmo))}` : ''}.</p>` : ''}
    <p class="cv-texto">${esc(como)}${outros ? ` A meta já soma os ${esc(brl0(outros))} que outra pessoa paga.` : ''}</p>
    ${degraus.length && !fixa && meta > destino ? `<p class="gr11">Próximos degraus</p>${linhasDet(degraus.map(x => [maiuscula(nomeDoPeriodo(x.ym)), esc(brl0(x.meta)), x.meta <= destino ? 'o seu limite saudável' : esc(`${brl0(x.livre)} para gastar`)]))}
    <p class="cv-nota">Se cada meta for cumprida. A do mês seguinte é refeita quando a fatura fecha: passou da meta, o degrau recomeça de onde você está.</p>` : ''}`)}`;
}

// o "e se": os campos e o resultado (o resultado é redesenhado sozinho enquanto se digita: ligarV12)
export const estadoESe = { ...ESE_VAZIO };
export const limparESe = () => Object.assign(estadoESe, ESE_VAZIO); // ao trancar: nada do que foi digitado fica na memória
const fmtCampo = v => (v ? String(v).replace('.', ',') : '');
export function htmlResultadoESe(s) {
  if (!s) return '<p class="cv-nota">Sem a projeção de 12 meses do painel não dá para simular.</p>';
  if (!s.mudou) return '<p class="cv-nota">Mude um dos campos ou toque num atalho: a projeção é refeita na hora, sem gravar nada.</p>';
  const dif = s.fimNovo - s.fimBase;
  const graf = linhas([{ nome: 'Hoje', classe: 's1', valores: s.meses.map(x => x.fim) }, { nome: 'E se', classe: 's2', valores: s.meses.map(x => x.fimNovo) }],
    { dicas: s.meses.map(x => `${x.label}: hoje ${brl0(x.fim)} · e se ${brl0(x.fimNovo)}`), rotulosX: s.meses.map((x, i) => ({ i, texto: x.label })).filter((_, i, l) => i === 0 || i === l.length - 1 || i % 4 === 0) });
  const p = s.patrimonio;
  return `<div class="cdi11 v12-ese-num"><div><small>Conta em ${esc(s.ultimo)}</small><b class="num ${dif < 0 ? 'ruim' : ''}">${esc(brl0(s.fimNovo))}</b><small>${dif >= 0 ? '+' : '−'}${esc(brl0(Math.abs(dif)))} contra hoje</small></div>
    <div><small>Pior dia em 12 meses</small><b class="num ${s.piorNovo.v < 0 ? 'ruim' : ''}">${esc(brl0(s.piorNovo.v))}</b><small>${esc(s.piorNovo.label)} · hoje ${esc(brl0(s.piorBase.v))}</small></div>
    ${p ? `<div><small>Patrimônio em ${esc(p.label)}</small><b class="num">${esc(brl0(p.novo))}</b><small>${p.novo - p.base >= 0 ? '+' : '−'}${esc(brl0(Math.abs(p.novo - p.base)))} contra hoje</small></div>` : ''}</div>
    ${graf}<ul class="legenda horizontal"><li><i class="s1"></i>Projeção de hoje</li><li><i class="s2"></i>E se</li></ul>
    ${s.negativo ? `<p class="sugestao11"><b>Atenção:</b> a conta fica negativa em ${esc(s.negativo.label)} (${esc(brl0(s.negativo.valor))}).</p>` : ''}
    ${p?.aportes ? `<p class="cv-texto">Os aportes a mais (${esc(brl0(p.aportado))} em ${p.anos} anos) viram ${esc(brl0(p.aportes))} a ${esc(pct(p.taxaAno))} ao ano, a taxa da projeção do painel. Saem da conta: é a linha "e se" mais baixa.</p>` : ''}
    <p class="cv-nota">Simulação: soma a diferença de cada mês ao saldo que o painel projetou (o 13º acompanha o salário). Nada é gravado.</p>`;
}
export function htmlESe(m) {
  const s = simularESe(m, estadoESe);
  const base = salarioBase(m);
  if (!m?.p12?.meses?.length || !(base > 0)) return '';
  const e = estadoESe, sal = e.salario > 0 ? e.salario : base;
  return `${secaoCv('E se…', { id: 'v10-mais-ese' })}<section class="bloco-cv v12-ese" data-ese>
    <p class="selo-sim">Simulação — nada aqui muda os seus dados</p>
    <div class="v12-atalhos" role="group" aria-label="Perguntas prontas">
      <button type="button" data-ese-atalho="emprego">Trocar de emprego</button><button type="button" data-ese-atalho="ppr">E se não vier PPR?</button><button type="button" data-ese-atalho="aporte">Aportar R$ 500 a mais</button><button type="button" data-ese-atalho="limpar">Limpar</button>
    </div>
    <div class="v12-campos">
      <label>Salário por mês (líquido)<input class="campo" data-ese-campo="salario" inputmode="decimal" autocomplete="off" value="${esc(fmtCampo(centavos(sal)))}"></label>
      <label>Aportar a mais por mês<input class="campo" data-ese-campo="aporte" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(fmtCampo(e.aporte))}"></label>
      <label>Gastar a menos por mês<input class="campo" data-ese-campo="corte" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(fmtCampo(e.corte))}"></label>
      <label class="marcar"><input type="checkbox" data-ese-campo="semPPR"${e.semPPR ? ' checked' : ''}> <span>Sem PPR</span></label>
      <label class="marcar"><input type="checkbox" data-ese-campo="sem13"${e.sem13 ? ' checked' : ''}> <span>Sem 13º</span></label>
    </div>
    <div data-ese-resultado>${htmlResultadoESe(s)}</div>
  </section>`;
}

// a tela inteira (cada seção é filha direta de .app-aba: as duas colunas do computador se encaixam sozinhas)
export function maisCv(m, dados, ctx, o = {}) {
  const cart = o.carteira, partes = [];
  const um = f => { try { return f() || ''; } catch (e) { console.warn('Mais:', e); return ''; } };
  partes.push(um(() => (ctx.mesPassou ? '' : htmlSalario(planoSalario(m, dados), ctx, o)))); // mês que passou: vale o resumo
  partes.push(um(() => htmlSobra(ondeAplicar(m, dados, cart, ctx))));
  partes.push(um(() => htmlESe(m)));
  partes.push(um(() => htmlResumoMes(resumoDoMes(m, dados, cart, ctx), !ctx.mesPassou && ctx.diaHoje > 10 && !o.abertos?.has('resumo-mes'))));
  partes.push(um(() => htmlLimite(m, dados, ctx, o)));
  partes.push(um(() => htmlRetro(retrospectiva(m, dados, cart), o.abertos?.has('retro'))));
  partes.push(um(() => htmlAntecipar(anteciparParcelas(m, dados, cart, ctx, { cdiAnual: o.gatilhos?.cdi ?? null, desconto: descontoGuardado() }))));
  return partes.join('');
}

// os toques da aba Mais: o "e se" redesenha só o resultado (o campo em digitação fica), e o menu
export function ligarV12(raiz, { motor, aoMudar } = {}) {
  const redesenhar = () => {
    const m = motor?.(), alvo = raiz.querySelector('[data-ese-resultado]');
    if (!alvo || !m) return;
    alvo.innerHTML = htmlResultadoESe(simularESe(m, estadoESe));
    encaixarColunas(raiz);
  };
  const ler = el => {
    const k = el.dataset.eseCampo;
    if (el.type === 'checkbox') estadoESe[k] = el.checked;
    else { const v = lerNumero(el.value); estadoESe[k] = Number.isFinite(v) && v >= 0 ? v : k === 'salario' ? null : 0; }
  };
  raiz.addEventListener('input', e => { if (e.target.matches?.('[data-ese-campo]')) { ler(e.target); redesenhar(); } });
  raiz.addEventListener('change', e => { if (e.target.matches?.('[data-ese-campo]')) { ler(e.target); redesenhar(); } });
  // v12.1: a taxa do Itaú mudou → guarda e redesenha a tela (o veredito depende dela)
  raiz.addEventListener('change', e => {
    if (!e.target.matches?.('[data-antecipar-taxa]')) return;
    const v = lerNumero(e.target.value);
    if (!(v > 0 && v < 100)) { e.target.value = String(descontoGuardado()).replace('.', ','); return; }
    try { localStorage.setItem('lastro-desconto-antecipar', String(v)); } catch { /* sem armazenamento */ }
    aoMudar?.();
  });
  raiz.addEventListener('click', e => {
    const b = e.target.closest?.('[data-ese-atalho]');
    if (!b) return;
    const caixa = b.closest('[data-ese]'), m = motor?.();
    const q = k => caixa.querySelector(`[data-ese-campo="${k}"]`);
    const sal = salarioBase(m);
    if (b.dataset.eseAtalho === 'limpar') Object.assign(estadoESe, ESE_VAZIO);
    // trocar de emprego: o PPR é desta empresa; o salário fica para o Bruno digitar (começa no de hoje)
    if (b.dataset.eseAtalho === 'emprego') Object.assign(estadoESe, { semPPR: true });
    if (b.dataset.eseAtalho === 'ppr') Object.assign(estadoESe, { semPPR: true });
    if (b.dataset.eseAtalho === 'aporte') Object.assign(estadoESe, { aporte: 500 });
    q('salario').value = fmtCampo(centavos(estadoESe.salario > 0 ? estadoESe.salario : sal));
    q('aporte').value = fmtCampo(estadoESe.aporte);
    q('corte').value = fmtCampo(estadoESe.corte);
    q('semPPR').checked = !!estadoESe.semPPR;
    q('sem13').checked = !!estadoESe.sem13;
    if (b.dataset.eseAtalho === 'emprego') q('salario').focus();
    redesenhar();
  });
}
