// v15.6 — a compra de um imóvel: da construtora ao financiamento. Funções puras. Tudo mora em `imovel`, no JSON do caixa (o contrato
// está no projeto.txt); aqui só a conta, sem nenhum dado de ninguém. Serve a qualquer imóvel, banco e cidade: as taxas, o ITBI e os
// seguros são campos. Dinheiro em R$, taxas em % ao ano (0,0225 no seguro é % ao mês), meses em AAAA-MM.
import { posicao, valoresAtivos } from './carteira.js';
import { brlTexto as brl } from './formato.js';
import { registrar, validar } from './lancamentos.js';

export const TIPOS_PAGAMENTO = { entrada: 'Entrada', obra: 'Parcela da construtora', fgts: 'FGTS', banco: 'Parcela do banco', amortizacao: 'Amortização extra', itbi: 'ITBI', registro: 'Registro e escritura', corretagem: 'Corretagem', reforma: 'Reforma', outro: 'Outro' };
const AO_VENDEDOR = ['entrada', 'obra'];
// usados quando o campo não veio: seguro de morte e invalidez para 31 a 40 anos, seguro do imóvel e a tarifa mensal
export const SEGUROS = { mip: 0.0225, dfi: 0.006, tarifa: 25 };
const centavos = v => Math.round(v * 100) / 100;
const pad = n => String(n).padStart(2, '0');
const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
const soma = l => l.reduce((s, v) => s + num(v), 0);
const MES = /^\d{4}-(0[1-9]|1[0-2])$/, DIA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
export const maisMeses = (ym, n) => { const [a, m] = ym.split('-').map(Number), t = a * 12 + m - 1 + n; return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`; };
const entre = (a, b) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7));
const aoMes = anual => (1 + num(anual) / 100) ** (1 / 12) - 1;

// ---------- o financiamento, mês a mês ----------
// SAC ou Price com a TR (o saldo e a parcela são corrigidos por ela todo mês), os seguros e a tarifa. extraMes e extraCada (a cada
// `cada` meses, ex.: o FGTS de 2 em 2 anos) abatem o saldo e encurtam o prazo, com a parcela igual.
export function simular({ valor, taxa, prazo, sistema = 'sac', tr = 0, imovel = 0, seguros = {}, extraMes = 0, extraCada = 0, cada = 24 }) {
  const s = { ...SEGUROS, ...seguros }, i = aoMes(taxa), r = aoMes(tr), price = i > 0 ? i / (1 - (1 + i) ** -prazo) : 1 / prazo;
  let saldo = num(valor), base = sistema === 'price' ? saldo * price : saldo / prazo, juros = 0, correcao = 0, taxas = 0, pago = 0, primeira = 0, ultima = 0, meses = 0;
  const saldos = [saldo], parcelas = [];
  for (let k = 1; k <= prazo && saldo > 0.005; k++) {
    const c = saldo * r; saldo += c; correcao += c; base *= 1 + r;
    const j = saldo * i, a = Math.min(saldo, k === prazo ? saldo : sistema === 'price' ? base - j : base), t = saldo * s.mip / 100 + num(imovel) * s.dfi / 100 + s.tarifa, parcela = a + j + t;
    saldo -= a;
    const extra = Math.min(saldo, num(extraMes) + (k % cada ? 0 : num(extraCada)));
    saldo -= extra; juros += j; taxas += t; pago += parcela + extra; meses = k; ultima = parcela;
    if (k === 1) primeira = parcela;
    saldos.push(saldo); parcelas.push(parcela);
  }
  return { primeira: centavos(primeira), ultima: centavos(ultima), juros: centavos(juros), correcao: centavos(correcao), taxas: centavos(taxas), pago: centavos(pago), custo: centavos(juros + correcao + taxas), meses, saldos, parcelas };
}
const umaParcela = (valor, b) => simular({ ...b, valor }).parcelas[0] || 0;
// Até quanto a renda deixa financiar: a 1ª parcela não passa de `pct` % da renda bruta (ela cresce em linha reta com o valor)
export function tetoDaRenda(renda, pct, b) {
  const fixo = umaParcela(1, b), porReal = (umaParcela(100001, b) - fixo) / 100000;
  return porReal > 0 ? Math.max(0, centavos((renda * pct / 100 - fixo) / porReal)) : 0;
}

// ---------- a conta da compra ----------
export const bancoDe = im => (im?.bancos || []).find(b => b.id === im.banco) || im?.bancos?.[0] || null;
const doBanco = (b, im) => ({ taxa: b.taxa, prazo: b.prazo || 420, sistema: b.sistema || 'sac', tr: im.tr, imovel: im.avaliacao || im.preco, seguros: im.seguros });
export const fundoDoImovel = (im, cart) => { if (!im?.fundo?.length || !cart?.historico_mensal) return 0; const v = valoresAtivos(posicao(cart).h); return centavos(soma(im.fundo.map(k => v[k]))); };
// O FGTS recebe 8% do salário bruto por mês (com 13º e o terço das férias, 13,33 salários por ano)
export const fgtsPorMes = im => centavos(num(im?.renda) * 0.08 * (13 + 1 / 3) / 12);
export const pagoAoVendedor = im => centavos(soma((im?.pagamentos || []).filter(p => AO_VENDEDOR.includes(p.tipo)).map(p => p.valor)));

// O que ainda se deve à construtora no mês das chaves: o saldo de hoje corrigido pelo índice, menos as parcelas até lá
export function saldoNasChaves(im, hoje) {
  const de = im.saldo?.em?.slice(0, 7) || hoje.slice(0, 7), ate = im.chaves || de, r = aoMes(im.indice?.aoAno), p = im.parcelaObra || {};
  let v = im.saldo?.valor ?? Math.max(0, num(im.preco) - pagoAoVendedor(im));
  const inicio = v;
  for (let m = maisMeses(de, 1), corr = 0; m <= ate; m = maisMeses(m, 1)) {
    corr = v * r; v += corr;
    if (p.valor && (!p.ate || m <= p.ate)) v -= Math.min(v, p.valor * (1 + r) ** entre(de, m));
  }
  return { hoje: centavos(inicio), chaves: centavos(v), correcao: centavos(v - inicio) };
}
// ITBI: uma alíquota sobre o valor e, onde a lei dá, outra menor sobre a parte financiada pelo SFH, até um teto
export function itbiDe(im, financiado) {
  const t = im.itbi || {}, base = Math.max(num(im.preco), num(im.avaliacao)), menor = t.reduzido == null ? 0 : Math.min(num(financiado), num(t.teto) || Infinity, base);
  return t.valor != null ? centavos(t.valor) : centavos((base - menor) * num(t.pct) / 100 + menor * num(t.reduzido) / 100);
}

// A conta inteira com um banco: quanto financiar, o que limita, o que falta em dinheiro e o que muda por mês.
// Quanto financiar = o que falta depois do FGTS, até onde o banco vai: a cota do valor, a renda e, se o dono quiser, um valor menor.
export function contaDaCompra(im, { hoje, fundo = 0, banco = bancoDe(im), dados = null } = {}) {
  const saldo = saldoNasChaves(im, hoje), b = banco && doBanco(banco, im), valorDoBanco = Math.min(num(im.preco), num(im.avaliacao) || Infinity);
  const fgtsEm = im.fgts?.em?.slice(0, 7) || hoje.slice(0, 7);
  const fgts = im.fgts?.valor > 0 ? centavos(im.fgts.valor + fgtsPorMes(im) * Math.max(0, im.chaves ? entre(fgtsEm, im.chaves) : 0)) : 0;
  const usado = Math.min(fgts, saldo.chaves), precisa = centavos(saldo.chaves - usado);
  const limites = !b ? {} : { cota: centavos(valorDoBanco * num(banco.cota || 80) / 100), ...(im.renda > 0 ? { renda: tetoDaRenda(im.renda, im.comprometer || 30, b) } : {}), ...(banco.maximo > 0 ? { linha: banco.maximo } : {}), ...(im.financiar > 0 ? { escolha: im.financiar } : {}) };
  const financiar = b ? Math.min(precisa, ...Object.values(limites)) : 0, limite = Object.entries(limites).filter(([, v]) => v < precisa).sort((x, y) => x[1] - y[1])[0]?.[0] || null;
  const falta = centavos(precisa - financiar), itbi = itbiDe(im, financiar), custos = centavos(itbi + soma((im.custos || []).map(c => c.valor)));
  const obraAntes = centavos(soma((im.obra || []).filter(o => o.antes).map(o => o.valor))), obraDepois = centavos(soma((im.obra || []).filter(o => !o.antes).map(o => o.valor)));
  const sim = b && financiar > 0 ? simular({ ...b, valor: financiar }) : null, morar = centavos(num(im.condominio) + num(im.iptu) / 12);
  const saem = (dados?.despesasFixas || []).filter(x => (im.saem || []).includes(x.id)), antes = centavos(soma(saem.map(x => x.valorBaseFuturo ?? x.valorBase ?? Math.abs(x.valor))));
  const precisaTer = centavos(falta + custos + obraAntes);
  return { banco, saldo, fgts, usado, precisa, limites, limite, financiar, falta, itbi, custos, obraAntes, obraDepois, fundo, precisaTer, juntar: centavos(Math.max(0, precisaTer - fundo)), sim, morar, saem, antes, depois: centavos((sim?.primeira || 0) + morar) };
}
// Todas as linhas, com a mesma conta. A primeira é a que exige menos dinheiro; com empate, a de menor custo
export const compararBancos = (im, o) => (im?.bancos || []).map(b => contaDaCompra(im, { ...o, banco: b })).filter(c => c.sim).sort((x, y) => x.falta - y.falta || x.sim.custo - y.sim.custo);

// O que ainda é estimativa: sem isto a conta muda. Cada item leva à folha que o resolve
export function aConfirmar(im, hoje) {
  const l = [], velho = d => !d || (Date.parse(hoje) - Date.parse(d)) / 864e5 > 60;
  if (!im.financiamento) {
    if (!im.saldo) l.push(['compra', 'O saldo devedor da construtora', 'sem ele, a conta é o preço menos o que foi pago']);
    else if (im.saldo.estimado) l.push(['compra', 'O saldo devedor da construtora', 'o de agora é uma estimativa']);
    else if (velho(im.saldo.em)) l.push(['compra', 'O saldo devedor da construtora', 'o informado tem mais de 60 dias']);
    if (!im.chaves) l.push(['compra', 'O mês das chaves', 'sem ele, nada é corrigido até lá']);
    if (!im.fgts) l.push(['dinheiro', 'O saldo do FGTS', 'sem ele, a conta fica sem FGTS']);
    if (!(im.renda > 0)) l.push(['dinheiro', 'A renda bruta', 'é ela que diz até quanto o banco financia']);
    if (!im.bancos?.length) l.push(['banco:novo', 'A taxa de um banco', 'sem ela não há parcela']);
    if (!im.itbi) l.push(['custos', 'O ITBI da cidade', '']);
    if (!(im.custos || []).some(c => c.valor > 0)) l.push(['custos', 'O custo do registro', '']);
  }
  if (!(im.condominio > 0) || !(im.iptu > 0)) l.push(['dinheiro', im.condominio > 0 ? 'O IPTU do imóvel' : im.iptu > 0 ? 'O condomínio do imóvel' : 'O condomínio e o IPTU', 'entram no custo por mês']);
  return l.map(([folha, titulo, porque]) => ({ folha, titulo, porque }));
}

// ---------- depois de assinar com o banco ----------
// financiamento: { valor, taxa, prazo, sistema, primeira: 'AAAA-MM', banco, saldo?: {valor, em} (do extrato do banco: vale mais que a conta) }
export function financiado(im, hoje) {
  const f = im?.financiamento;
  if (!f) return null;
  const mes = hoje.slice(0, 7), de = f.saldo?.em ? maisMeses(f.saldo.em.slice(0, 7), 1) : f.primeira, feitas = f.saldo?.em ? Math.max(0, entre(f.primeira, de)) : 0;
  const valor = f.saldo?.valor ?? f.valor, sim = simular({ ...doBanco(f, im), prazo: Math.max(1, f.prazo - feitas), valor }), k = Math.max(0, Math.min(sim.meses, entre(de, mes) + 1));
  // shortcut: a amortização extra sai do saldo sem refazer os juros do meio do caminho; o saldo do extrato do banco acerta
  const abatido = soma((im.pagamentos || []).filter(p => p.tipo === 'amortizacao' && p.data > (f.saldo?.em || `${f.primeira}-00`)).map(p => p.valor));
  const saldo = centavos(Math.max(0, sim.saldos[k] - abatido));
  return { saldo, valor: f.valor, pagas: feitas + k, faltam: sim.meses - k, parcela: centavos(sim.parcelas[Math.min(k, sim.parcelas.length - 1)] || 0), quita: maisMeses(de, sim.meses - 1), sim, k };
}
// Amortizar: quanto tempo e quanto dinheiro cada real a mais tira do financiamento
export function amortizar(im, conta, hoje, { mes = 0, fgts = 0 } = {}) {
  const f = financiado(im, hoje), b = f ? { ...doBanco(im.financiamento, im), prazo: Math.max(1, f.faltam), valor: f.saldo } : conta?.sim && { ...doBanco(conta.banco, im), valor: conta.financiar };
  if (!b || !(b.valor > 0)) return null;
  const sem = simular(b), com = simular({ ...b, extraMes: mes, extraCada: fgts });
  return { sem, com, meses: sem.meses - com.meses, economia: centavos(sem.custo - com.custo) };
}

// ---------- o que já foi pago ----------
// Por ano, com o acumulado: é o que o Imposto de Renda pede (a soma do que foi pago até 31/12 de cada ano)
export function pagoPorAno(im) {
  const anos = new Map();
  for (const p of im?.pagamentos || []) { const a = p.data.slice(0, 4), x = anos.get(a) || { ano: a, valor: 0, semComprovante: 0 }; x.valor = centavos(x.valor + p.valor); if (!p.comprovante) x.semComprovante++; anos.set(a, x); }
  let acumulado = 0;
  return [...anos.values()].sort((x, y) => x.ano.localeCompare(y.ano)).map(x => ({ ...x, acumulado: acumulado = centavos(acumulado + x.valor) }));
}

// ---------- na projeção do caixa ----------
// Só com `naProjecao` ligado pelo dono. Vira o mesmo que as metas já espelham (gastosGrandes): o que sai de uma vez no mês das chaves
// (já sem o que está guardado), o que passa a sair por mês e as contas de hoje que param depois da mudança.
// shortcut: a parcela entra pelo valor da 1ª (no SAC ela cai devagar): a projeção erra para o lado seguro
export function gastosDoImovel(im, { hoje, fundo = 0 } = {}) {
  if (!im?.naProjecao) return [];
  const nome = im.nome || 'Imóvel', l = [], f = im.financiamento, chaves = im.chaves, por = (id, x) => l.push({ id: `imovel-${id}`, ...x });
  if (!f && !chaves) return [];
  const c = f ? null : contaDaCompra(im, { hoje, fundo }), muda = im.mudanca || chaves, morar = centavos(num(im.condominio) + num(im.iptu) / 12), parcela = f ? financiado(im, hoje)?.parcela : c.sim?.primeira;
  if (c) {
    if (im.parcelaObra?.daConta && im.parcelaObra.valor > 0) por('obra', { nome: `${nome}: parcela da construtora`, mes: (im.saldo?.em || hoje).slice(0, 7), ate: im.parcelaObra.ate || chaves, mensal: im.parcelaObra.valor });
    if (c.juntar > 0) por('chaves', { nome: `${nome}: entrada, ITBI, registro e obra`, mes: chaves, valor: c.juntar });
  }
  for (const o of im.obra || []) if (!o.antes && o.mes && o.valor > 0) por(`obra-${o.id}`, { nome: `${nome}: ${o.nome}`, mes: o.mes, valor: centavos(o.valor) });
  if (parcela > 0) por('parcela', { nome: `${nome}: parcela do banco`, mes: f ? f.primeira : maisMeses(chaves, 1), mensal: parcela });
  if (morar > 0 && chaves) por('morar', { nome: `${nome}: condomínio e IPTU`, mes: maisMeses(chaves, 1), mensal: morar });
  if (im.saem?.length && muda) por('sai', { nome: `${nome}: contas que param`, mes: maisMeses(muda, 1), deixa: im.saem });
  return l;
}

// ---------- conferir e gravar ----------
export function errosDoImovel(im) {
  if (im == null) return [];
  if (typeof im !== 'object' || Array.isArray(im)) return ['imovel tem de ser um objeto'];
  const e = [], n = (v, onde, min = 0) => { if (v != null && !(typeof v === 'number' && Number.isFinite(v) && v >= min)) e.push(`imovel: ${onde} tem de ser um número de ${min} para cima (veio ${JSON.stringify(v)})`); };
  const ym = (v, onde) => { if (v != null && !MES.test(v)) e.push(`imovel: ${onde} tem de ser AAAA-MM (veio ${JSON.stringify(v)})`); }, dia = (v, onde) => { if (v != null && !DIA.test(v)) e.push(`imovel: ${onde} tem de ser AAAA-MM-DD (veio ${JSON.stringify(v)})`); };
  if (!(im.preco > 0)) e.push('imovel: falta o preço do contrato');
  for (const k of ['preco', 'avaliacao', 'renda', 'comprometer', 'condominio', 'iptu', 'tr', 'financiar']) n(im[k], k);
  for (const k of ['chaves', 'mudanca']) ym(im[k], k);
  dia(im.compradoEm, 'compradoEm');
  for (const k of ['saldo', 'fgts']) if (im[k] != null) { n(im[k].valor ?? NaN, `${k}.valor`); dia(im[k].em ?? '', `${k}.em`); }
  n(im.indice?.aoAno, 'indice.aoAno'); n(im.parcelaObra?.valor, 'parcelaObra.valor'); ym(im.parcelaObra?.ate, 'parcelaObra.ate');
  for (const k of ['pct', 'reduzido', 'teto', 'valor']) n(im.itbi?.[k], `itbi.${k}`);
  for (const k of ['mip', 'dfi', 'tarifa']) n(im.seguros?.[k], `seguros.${k}`);
  for (const k of ['fundo', 'saem']) if (im[k] != null && !(Array.isArray(im[k]) && im[k].every(x => typeof x === 'string'))) e.push(`imovel: ${k} tem de ser uma lista de chaves`);
  const linha = (b, onde) => { n(b.taxa ?? NaN, `${onde}: taxa`); if (b.prazo != null && !(Number.isInteger(b.prazo) && b.prazo >= 1 && b.prazo <= 600)) e.push(`imovel: ${onde}: prazo é em meses, de 1 a 600`); if (b.sistema != null && !['sac', 'price'].includes(b.sistema)) e.push(`imovel: ${onde}: sistema é "sac" ou "price"`); n(b.cota, `${onde}: cota`); };
  const listas = { bancos: b => linha(b, `banco ${b.nome || b.id}`), custos: c => n(c.valor ?? NaN, `custo ${c.nome}`), obra: o => { n(o.valor ?? NaN, `obra ${o.nome}`); ym(o.mes, `obra ${o.nome}: mes`); },
    pagamentos: p => { dia(p.data ?? '', `pagamento ${p.id}: data`); n(p.valor ?? NaN, `pagamento ${p.id}: valor`, 0.01); n(p.juros, `pagamento ${p.id}: juros`); if (!(p.tipo in TIPOS_PAGAMENTO)) e.push(`imovel: pagamento ${p.id}: tipo "${p.tipo}" não existe (use ${Object.keys(TIPOS_PAGAMENTO).join(', ')})`); } };
  for (const [k, ver] of Object.entries(listas)) {
    if (im[k] == null) continue;
    if (!Array.isArray(im[k]) || im[k].some(x => !x || typeof x !== 'object' || !x.id)) { e.push(`imovel: ${k} tem de ser uma lista de itens com id`); continue; }
    if (new Set(im[k].map(x => x.id)).size < im[k].length) e.push(`imovel: ${k} com id repetido`);
    im[k].forEach(ver);
  }
  if (im.financiamento != null) { linha(im.financiamento, 'financiamento'); n(im.financiamento.valor ?? NaN, 'financiamento.valor', 1); ym(im.financiamento.primeira ?? '', 'financiamento.primeira'); if (!im.financiamento.prazo) e.push('imovel: financiamento sem prazo'); }
  return e;
}
// Grava só os campos que vieram; null tira o campo
export function salvarImovel(dados, campos, rotulo, hoje) {
  const d = structuredClone(dados);
  validar(d, hoje);
  const im = Object.fromEntries(Object.entries({ ...d.imovel, ...campos }).filter(([, v]) => v != null));
  const erros = errosDoImovel(im);
  if (erros.length) throw new Error(erros[0].replace(/^imovel: /, '').replace(/^./, c => c.toUpperCase()));
  d.imovel = im;
  return registrar(d, hoje, rotulo);
}
// Põe, troca ou tira um item de uma das listas (bancos, custos, obra, pagamentos)
export function mudarItemImovel(dados, lista, item, { tirar = false } = {}, rotulo, hoje) {
  const l = dados.imovel?.[lista] || [], i = l.findIndex(x => x.id === item.id);
  if (tirar && i < 0) throw new Error('Esse item não está mais no painel: busque a atualização.');
  return salvarImovel(dados, { [lista]: tirar ? l.filter(x => x.id !== item.id) : i < 0 ? [...l, item] : l.map((x, k) => (k === i ? item : x)) }, rotulo, hoje);
}
// Um pagamento, ou o mesmo pagamento em vários meses seguidos (os boletos da construtora que já foram pagos)
export function registrarPagamento(dados, p, hoje, { vezes = 1, agora = Date.now() } = {}) {
  if (!DIA.test(p.data || '')) throw new Error('Confira a data.');
  if (!(Number.isInteger(vezes) && vezes >= 1 && vezes <= 120)) throw new Error('Confira por quantos meses repetir (de 1 a 120).');
  const fim = ym => new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5)), 0)).getUTCDate();
  const novos = Array.from({ length: vezes }, (_, i) => { const ym = maisMeses(p.data.slice(0, 7), i); return { ...p, id: p.id && !i ? p.id : `pg-${agora}-${i}`, data: `${ym}-${pad(Math.min(Number(p.data.slice(8)), fim(ym)))}`, valor: centavos(p.valor) }; });
  if (novos.at(-1).data > hoje) throw new Error('Só entra aqui o que já foi pago: confira a data.');
  const resto = (dados.imovel?.pagamentos || []).filter(x => x.id !== p.id);
  return salvarImovel(dados, { pagamentos: [...resto, ...novos].sort((a, b) => a.data.localeCompare(b.data)) }, `${dados.imovel?.nome || 'Imóvel'}: ${TIPOS_PAGAMENTO[p.tipo]} de ${brl(p.valor)}${vezes > 1 ? ` em ${vezes} meses` : ''} registrada como paga.`, hoje);
}
