// v15.7 — o Imposto de Renda do ano inteiro: a conta, as fichas da declaração, as vendas na bolsa e o que ainda falta juntar. Funções
// puras. O que só a pessoa sabe mora em `ir`, no JSON do caixa (contrato em REGRAS.ir, worker/mcp.js); o resto vem da carteira e do
// imóvel. Nenhum dado de ninguém aqui. `ano` é sempre o do dinheiro (ano-calendário): a declaração é entregue no ano seguinte.
import { posicao } from './carteira.js';
import { brlTexto as brl } from './formato.js';
import { TIPOS_PAGAMENTO } from './imovel.js';
import { listaAtivos, nomeAtivo } from './investimentos.js';
import { registrar, validar } from './lancamentos.js';
import { diaUtil } from './liquidez.js';

const centavos = v => Math.round(v * 100) / 100;
const pad = n => String(n).padStart(2, '0');
const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
const soma = (l, f = x => x) => centavos(l.reduce((s, x) => s + num(f(x)), 0));
const DIA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, MES = /^\d{4}-(0[1-9]|1[0-2])$/;
const ddmmaa = d => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

// ---------- as regras de cada ano ----------
// faixas: [até, alíquota, parcela a deduzir]. Fonte: Receita Federal, tabelas anuais dos exercícios 2026 e 2027; redução: Lei 15.270/2025.
// Ano novo = uma linha nova aqui, quando a Receita publicar; até lá vale a última e a tela avisa.
export const TABELAS = {
  2025: { faixas: [[28467.2, 0, 0], [33919.8, 0.075, 2135.04], [45012.6, 0.15, 4679.03], [55976.16, 0.225, 8054.97], [Infinity, 0.275, 10853.78]], simplificado: 16754.34, dependente: 2275.08, instrucao: 3561.5 },
  2026: { faixas: [[29145.6, 0, 0], [33919.8, 0.075, 2185.92], [45012.6, 0.15, 4729.91], [55976.16, 0.225, 8105.85], [Infinity, 0.275, 10904.66]], simplificado: 17640, dependente: 2275.08, instrucao: 3561.5,
    reducao: { zero: 60000, max: 2694.15, ate: 88200, base: 8429.73, fator: 0.095575 } },
};
export const tabelaDe = ano => (TABELAS[ano] ? { ...TABELAS[ano], provisoria: false } : { ...TABELAS[Math.max(...Object.keys(TABELAS))], provisoria: true });
export function impostoAnual(base, renda, t) {
  const [, aliquota, deduzir] = t.faixas.find(([ate]) => base <= ate), cheio = Math.max(0, base * aliquota - deduzir), r = t.reducao;
  const reducao = !r || renda > r.ate ? 0 : renda <= r.zero ? r.max : Math.max(0, r.base - r.fator * renda);
  return Math.floor(Math.max(0, cheio - reducao) * 100 + 1e-6) / 100; // o programa da Receita corta o centavo, não arredonda
}
// De janeiro a maio a declaração em jogo é a do ano que passou; depois, a do ano que corre
export const anoDoIR = hoje => Number(hoje.slice(0, 4)) - (Number(hoje.slice(5, 7)) <= 5 ? 1 : 0);

// Pagamentos que a declaração pede: [nome, o que faz na conta]. Os códigos são os da ficha Pagamentos Efetuados.
export const PAGAMENTOS = {
  21: ['Clínica, hospital ou laboratório', 'saude'], 10: ['Médico', 'saude'], 11: ['Dentista', 'saude'], 12: ['Psicólogo', 'saude'], 13: ['Fisioterapeuta', 'saude'], 14: ['Terapeuta ocupacional', 'saude'], '09': ['Fonoaudiólogo', 'saude'],
  26: ['Plano de saúde', 'saude'], '01': ['Escola ou faculdade', 'instrucao'], 36: ['Previdência PGBL', 'previdencia'], 70: ['Aluguel', ''], 72: ['Corretor de imóveis', ''], 99: ['Outro', ''],
};
export const TIPOS_RENDA = { mensal: 'Salário do mês', ferias: 'Férias', 13: '13º salário', ppr: 'PPR ou PLR' };
export const TIPOS_VENDA = { etf: 'ETF', fii: 'Fundo imobiliário', acao: 'Ação' };
export const FICHAS_RENDA = { tributavel: 'Tributável', isento: 'Isento', exclusivo: 'Tributado só na fonte', exterior: 'Aplicação no exterior' };
// Os números do informe da empresa: quando vêm, valem mais que a soma dos holerites
export const INFORME = { renda: 'Total dos rendimentos', inss: 'INSS', irrf: 'Imposto retido', decimo: '13º salário, líquido', ppr: 'PPR ou PLR, líquido' };
const PARENTESCO = { 11: 'Cônjuge ou companheiro(a)', 21: 'Filho ou enteado', 22: 'Filho ou enteado universitário', 31: 'Pai, mãe ou avô', 99: 'Outro' };
export { PARENTESCO };

// ---------- a renda ----------
// Os 12 meses. Mês sem holerite usa o mais perto do ano (ou a folha do caixa) e vem marcado: estimado = já passou e falta o papel;
// previsto = ainda não caiu. A folha serve ao ano do
// caixa e ao anterior (em janeiro o caixa já virou, e a declaração em jogo é a do ano que passou); mais velho que isso não inventa renda.
export function mesesDoAno(dados, ano, hoje) {
  const l = (dados?.ir?.holerites || []).filter(h => h.mes.startsWith(`${ano}-`) && ['mensal', 'ferias'].includes(h.tipo)), f = dados?.folha;
  const de = mes => { const x = l.filter(h => h.mes === mes); return x.length ? { bruto: soma(x, h => h.bruto), inss: soma(x, h => h.inss), irrf: soma(x, h => h.irrf) } : null; };
  const temos = Array.from({ length: 12 }, (_, i) => de(`${ano}-${pad(i + 1)}`)), soMensal = l.filter(h => h.tipo === 'mensal').sort((a, b) => a.mes.localeCompare(b.mes));
  const bruto = num(f?.salarioBruto) + num(f?.trienio), inss = num(f?.inssTeto);
  const daFolha = bruto > 0 && [0, 1].includes(Number((dados?.periodo || '').slice(0, 4)) - ano) ? { bruto, inss, irrf: Math.max(0, centavos((bruto - inss - num(f.dependentes) * num(f.deducaoPorDependente)) * num(f.aliquotaIRRF) - num(f.parcelaDeduzirIRRF))) } : null;
  return temos.map((x, i) => {
    const mes = `${ano}-${pad(i + 1)}`, perto = soMensal.findLast(h => h.mes < mes) || soMensal[0] || daFolha;
    return x ? { mes, ...x, origem: 'holerite' } : perto ? { mes, bruto: num(perto.bruto), inss: num(perto.inss), irrf: num(perto.irrf), origem: mes < hoje.slice(0, 7) ? 'estimado' : 'previsto' } : { mes, bruto: 0, inss: 0, irrf: 0, origem: 'vazio' };
  });
}
const liquido = h => num(h.bruto) - num(h.inss) - num(h.irrf);

// ---------- o custo na bolsa ----------
const DA_BOLSA = { fiis: ['07', '03', 'fii'], etfs: ['07', '06', 'etf'] };
// Cotas e preço médio no fim do dia `ate`: o de agora, desfazendo compras e vendas de depois. Compra sem o número de cotas
// ou mês de antes do app (sem os ativos) não dá para desfazer → null (aí quem diz é o informe).
export function custoEm(cart, ativo, ate) {
  const cm = cart?.custo_medio?.ativos?.[ativo], hm = Object.entries(cart?.historico_mensal || {}), mes = ate.slice(0, 7);
  if (!cm || !hm.some(([m]) => m <= mes) || hm.some(([m, h]) => m > mes && !h.ativos)) return null;
  let qtd = num(cm.qtd), pm = num(cm.pm);
  const fluxos = hm.flatMap(([m, h]) => (h.fluxos || []).map(f => ({ ...f, data: f.data || `${m}-01` }))).filter(f => f.ativo === ativo && f.data > ate).sort((a, b) => b.data.localeCompare(a.data));
  for (const f of fluxos) {
    if (!f.cotas) return null;
    if (f.tipo === 'resgate') { qtd += f.cotas; continue; } // vender não muda o preço médio
    const antes = qtd - f.cotas;
    pm = antes > 0 ? (pm * qtd - f.valor) / antes : 0;
    qtd = antes;
  }
  return qtd < 0 ? null : { qtd, pm: centavos(pm), custo: centavos(qtd * pm) };
}

// As vendas na bolsa: as que o app lançou (fluxos da carteira) e as registradas à mão. A registrada com `de` troca a do app.
export function vendasNaBolsa(cart, ir) {
  const maos = ir?.vendas || [], classe = Object.fromEntries(Object.values(cart?.historico_mensal || {}).flatMap(h => Object.entries(h.ativos || {}).flatMap(([c, v]) => (v && typeof v === 'object' ? Object.keys(v).map(k => [k, c]) : []))));
  const doApp = Object.entries(cart?.historico_mensal || {}).flatMap(([m, h]) => (h.fluxos || []).filter(f => f.tipo === 'resgate' && cart.custo_medio?.ativos?.[f.ativo]).map(f => {
    const data = f.data || `${m}-01`, id = f.idCaixa || `${f.ativo}-${data}-${f.valor}`, custo = f.custo ?? (f.cotas ? centavos(f.cotas * (custoEm(cart, f.ativo, data)?.pm ?? NaN)) : null);
    return { id, doApp: true, data, ativo: f.ativo, tipo: DA_BOLSA[classe[f.ativo]]?.[2] || 'etf', cotas: f.cotas || null, valor: f.valor, custo: Number.isFinite(custo) ? custo : null };
  }));
  return [...doApp.filter(v => !maos.some(x => x.de === v.id)), ...maos].sort((a, b) => a.data.localeCompare(b.data));
}
// Mês a mês: 15% sobre o lucro com ETF e ação, 20% com FII; ação é isenta se vendeu até R$ 20 mil no mês. Prejuízo abate o lucro dos meses
// seguintes, cada um no seu tipo. Menos de R$ 10 não gera guia: passa para o mês seguinte. A guia (DARF 6015) vence no último dia útil
// do mês depois da venda.
// shortcut: não cobre day trade, opções nem BDR, tratar quando alguém da família operar isso
export function bolsaMesAMes(vendas, { darfs = {}, feriados = {} } = {}) {
  let perdaComum = 0, perdaFii = 0, guardado = 0;
  const comCusto = vendas.filter(v => v.custo != null);
  return [...new Set(comCusto.map(v => v.data.slice(0, 7)))].sort().map(mes => {
    const l = comCusto.filter(v => v.data.startsWith(mes)), ganho = t => soma(l.filter(v => v.tipo === t), v => v.valor - v.custo);
    const acao = ganho('acao'), isento = acao > 0 && soma(l.filter(v => v.tipo === 'acao'), v => v.valor) <= 20000 ? acao : 0;
    const comum = centavos(ganho('etf') + acao - isento), fii = ganho('fii');
    const baseComum = Math.max(0, centavos(comum - perdaComum)), baseFii = Math.max(0, centavos(fii - perdaFii));
    perdaComum = Math.max(0, centavos(perdaComum - comum)); perdaFii = Math.max(0, centavos(perdaFii - fii));
    const devido = Math.max(0, centavos(baseComum * 0.15 + baseFii * 0.2 - soma(l, v => v.irrf) + guardado)), darf = devido >= 10 ? devido : 0;
    guardado = darf ? 0 : devido;
    const [a, m] = mes.split('-').map(Number), d = new Date(Date.UTC(a, m + 1, 0, 12));
    while (!diaUtil(d.toISOString().slice(0, 10), feriados)) d.setUTCDate(d.getUTCDate() - 1);
    return { mes, comum, fii, isento, darf, vence: d.toISOString().slice(0, 10), pago: darfs[mes] || null, perdaComum, perdaFii };
  });
}

// ---------- as fichas ----------
const codigoDe = (classe, chave, naBolsa) => (DA_BOLSA[classe] ? DA_BOLSA[classe].slice(0, 2) : classe === 'ouro' && naBolsa ? ['07', '06'] : classe === 'cripto' ? ['08', '02'] : classe !== 'renda_fixa' ? ['07', '01']
  : /^(tesouro|cdb|rdb|lc)(_|$)/.test(chave) ? ['04', '02'] : /^(lci|lca|cri|cra|lig|deb)/.test(chave) ? ['04', '03'] : ['07', '01']);
const CODIGO_IMOVEL = { Apartamento: '11', Casa: '12', Terreno: '13' };
const pagoAte = (im, ano) => soma((im?.pagamentos || []).filter(p => p.data.slice(0, 4) <= String(ano)), p => p.valor);

// Bens e Direitos: { id, grupo, codigo, nome, cnpj, texto, antes, agora, ajuste (o que a pessoa ou o informe disse), estimado, falta }
// O app sabe o imóvel e a bolsa pelo custo. Fundo e Tesouro ele só sabe o valor de mercado: serve de estimativa até o informe chegar.
export function bensDoAno(dados, cart, ano, hoje) {
  const ir = dados?.ir || {}, im = dados?.imovel, hm = cart?.historico_mensal || {}, fim = `${ano}-12-31`, correndo = hoje <= fim, out = [];
  const posicaoDe = a => hm[`${a}-12`]?.ativos ? hm[`${a}-12`] : a === ano && correndo && cart ? posicao(cart).h : null;
  if (im?.pagamentos?.length) {
    const partes = Object.entries(TIPOS_PAGAMENTO).map(([t, nome]) => [nome, soma(im.pagamentos.filter(p => p.tipo === t && p.data.slice(0, 4) <= String(ano)), p => p.valor)]).filter(([, v]) => v > 0);
    out.push({ id: 'imovel', grupo: '01', codigo: CODIGO_IMOVEL[im.tipo] || '99', nome: im.nome || 'Imóvel', antes: pagoAte(im, ano - 1), agora: pagoAte(im, ano),
      texto: `${im.tipo || 'Imóvel'} ${im.nome || ''}, comprado${im.compradoEm ? ` em ${ddmmaa(im.compradoEm)}` : ''} por ${brl(im.preco)}. Pago até 31/12/${ano}: ${partes.map(([n, v]) => `${n.toLowerCase().replace(/^(itbi|fgts)$/, x => x.toUpperCase())} ${brl(v)}`).join(', ') || 'nada'}.` });
  }
  const agora = posicaoDe(ano), antes = posicaoDe(ano - 1), lista = h => (h ? listaAtivos(cart, h) : []), todos = new Map([...lista(antes), ...lista(agora)].map(a => [a.chave, a]));
  for (const a of todos.values()) {
    const naBolsa = !!cart.custo_medio?.ativos?.[a.chave], [grupo, codigo] = codigoDe(a.classe, a.chave, naBolsa), valorEm = h => (h ? centavos(lista(h).find(x => x.chave === a.chave)?.valor || 0) : null);
    const c1 = naBolsa ? custoEm(cart, a.chave, correndo ? hoje : fim) : null, c0 = naBolsa ? custoEm(cart, a.chave, `${ano - 1}-12-31`) : null;
    const b = { id: a.chave, grupo, codigo, nome: a.nome, antes: naBolsa ? c0?.custo ?? null : valorEm(antes), agora: naBolsa ? c1?.custo ?? null : valorEm(agora), estimado: !naBolsa,
      texto: naBolsa ? (c1 ? `${c1.qtd} cotas de ${a.nome}, preço médio de ${brl(c1.pm)}.` : `Cotas de ${a.nome}.`) : `Aplicação em ${a.nome}.` };
    // cripto só entra na declaração se custou R$ 5 mil ou mais; o resto, acima de R$ 140
    if (Math.max(num(b.antes), num(b.agora)) > (a.classe === 'cripto' ? 4999.99 : 140) || (naBolsa && (b.antes == null || b.agora == null))) out.push(b);
  }
  for (const x of ir.bens || []) {
    const i = out.findIndex(b => b.id === x.id), v = a => x.valores?.[a];
    const b = { ...(i >= 0 ? out[i] : { id: x.id, grupo: '99', codigo: '99', nome: x.id, antes: 0, agora: 0, texto: '', manual: true }), ...Object.fromEntries(['grupo', 'codigo', 'nome', 'cnpj', 'texto'].filter(k => x[k]).map(k => [k, x[k]])) };
    if (v(ano - 1) != null) b.antes = v(ano - 1);
    if (v(ano) != null) Object.assign(b, { calculado: i >= 0 ? b.agora : null, agora: v(ano), ajuste: true, estimado: false });
    if (x.ignorar) { if (i >= 0) out.splice(i, 1); } else if (i >= 0) out[i] = b; else if (b.antes || b.agora) out.push(b);
  }
  return out.sort((a, b) => (a.grupo + a.codigo).localeCompare(b.grupo + b.codigo) || a.nome.localeCompare(b.nome));
}

// Rendimentos que não são salário: os dividendos dos FIIs (pela carteira), as doações (quem pagou parcelas do imóvel) e os registrados
export function rendimentosDoAno(dados, cart, ano) {
  const ir = dados?.ir || {}, maos = (ir.rendimentos || []).filter(r => String(r.ano) === String(ano)), hm = cart?.historico_mensal || {}, porAtivo = {}, doacoes = {};
  const meses = Object.keys(hm).filter(m => m.startsWith(`${ano}-`)), cnpj = id => (ir.bens || []).find(b => b.id === id)?.cnpj || '';
  for (const m of meses) for (const [t, v] of Object.entries(hm[m].dividendos_detalhe || {})) porAtivo[t] = centavos((porAtivo[t] || 0) + num(v));
  for (const p of dados?.imovel?.pagamentos || []) if (p.quemPaga && p.data.startsWith(`${ano}-`)) doacoes[p.quemPaga] = centavos((doacoes[p.quemPaga] || 0) + p.valor);
  const doApp = [...Object.entries(porAtivo).filter(([, v]) => v > 0).map(([t, v]) => ({ id: `div-${t}`, ficha: 'isento', codigo: '99', nome: nomeAtivo(t), cnpj: cnpj(t), valor: v, descricao: 'Rendimentos de fundo imobiliário' })),
    ...Object.entries(doacoes).map(([q, v]) => ({ id: `doa-${q}`, ficha: 'isento', codigo: '14', nome: q, valor: v, descricao: `Doação: parcelas do imóvel pagas por ${q}` }))];
  return [...doApp.filter(r => !maos.some(x => x.de === r.id)), ...maos].sort((a, b) => a.ficha.localeCompare(b.ficha) || b.valor - a.valor);
}

// ---------- a conta ----------
export function contaDoIR(dados, cart, ano, hoje) {
  const ir = dados?.ir || {}, t = tabelaDe(ano), informe = ir.informes?.[ano] || {}, meses = mesesDoAno(dados, ano, hoje), deQue = tipo => (ir.holerites || []).filter(h => h.tipo === tipo && h.mes.startsWith(`${ano}-`));
  const rendimentos = rendimentosDoAno(dados, cart, ano), ficha = f => rendimentos.filter(r => r.ficha === f);
  const somado = { renda: soma(meses, m => m.bruto), inss: soma(meses, m => m.inss), irrf: soma(meses, m => m.irrf), decimo: soma(deQue('13'), liquido), ppr: soma(deQue('ppr'), liquido) };
  const salario = Object.fromEntries(Object.keys(INFORME).map(k => [k, informe[k] ?? somado[k]]));
  const renda = centavos(salario.renda + soma(ficha('tributavel'), r => r.valor)), retido = centavos(salario.irrf + soma(ficha('tributavel'), r => r.imposto));
  const pagamentos = (ir.pagamentos || []).filter(p => p.data.startsWith(`${ano}-`)).sort((a, b) => a.data.localeCompare(b.data)), util = p => Math.max(0, num(p.valor) - num(p.reembolso));
  const tipo = q => pagamentos.filter(p => PAGAMENTOS[p.codigo]?.[1] === q), porPessoa = {};
  for (const p of tipo('instrucao')) porPessoa[p.quem || ''] = num(porPessoa[p.quem || '']) + util(p);
  const ded = { inss: salario.inss, dependentes: centavos((ir.dependentes || []).length * t.dependente), saude: soma(tipo('saude'), util), instrucao: soma(Object.values(porPessoa), v => Math.min(v, t.instrucao)), previdencia: Math.min(soma(tipo('previdencia'), util), centavos(renda * 0.12)) };
  const deducoes = soma(Object.values(ded)), desconto = Math.min(centavos(renda * 0.2), t.simplificado);
  const completa = { deducoes, base: Math.max(0, centavos(renda - deducoes)) }, simplificada = { deducoes: desconto, base: centavos(renda - desconto) };
  for (const x of [completa, simplificada]) x.imposto = impostoAnual(x.base, renda, t);
  const melhor = completa.imposto <= simplificada.imposto ? 'completa' : 'simplificada';
  const exterior = Math.max(0, centavos(soma(ficha('exterior'), r => r.valor) * 0.15 - soma(ficha('exterior'), r => r.imposto))), devido = centavos({ completa, simplificada }[melhor].imposto + exterior);
  const todas = vendasNaBolsa(cart, ir), bolsa = bolsaMesAMes(todas, { darfs: ir.darfs, feriados: dados?.feriados?.datas });
  return { ano, provisoria: t.provisoria, meses, informe, somado, salario, renda, retido, pagamentos, deducoes: ded, completa, simplificada, melhor, vantagem: centavos(Math.abs(completa.imposto - simplificada.imposto)), exterior, devido, resultado: centavos(devido - retido),
    rendimentos, bens: bensDoAno(dados, cart, ano, hoje), vendas: todas.filter(v => v.data.startsWith(`${ano}-`)), bolsa: bolsa.filter(b => b.mes.startsWith(`${ano}-`)), entregue: ir.entregues?.[ano] || null };
}
// As guias das vendas que ainda não foram pagas, de qualquer ano (a lista Para fazer também lê daqui)
// O app cobra a guia até 60 dias depois do vencimento; a mais velha só aparece em Vendas na bolsa (o Bruno, 01/01/2027: "passado é passado")
const cobraGuia = (b, hoje) => b.darf && !b.pago && Date.parse(hoje) - Date.parse(b.vence) <= 60 * 864e5;
export const darfsAbertos = (dados, cart, hoje) => (cart ? bolsaMesAMes(vendasNaBolsa(cart, dados?.ir), { darfs: dados?.ir?.darfs, feriados: dados?.feriados?.datas }).filter(b => cobraGuia(b, hoje)) : []);

// ---------- o que falta ----------
const MESES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const nomes = l => l.map(m => MESES3[Number(m.slice(5)) - 1]).join(', ');
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
// → [{ id, titulo, porque, folha (a folha que resolve), urgente }]
export function faltasDoIR(c, dados, cart, hoje) {
  const { ano } = c, ir = dados?.ir || {}, out = [], f = (id, titulo, porque, folha = '', urgente = false) => out.push({ id, titulo, porque, folha, urgente }), passou = hoje > `${ano}-12-31`, entrega = passou && hoje >= `${ano + 1}-02-15`;
  if (c.entregue || ano < anoDoIR(hoje)) return out; // declaração de um ano que já passou não cobra nada
  for (const b of c.bolsa.filter(x => cobraGuia(x, hoje))) f(`darf-${b.mes}`, `Pagar a guia da venda de ${nomes([b.mes])}`, `DARF 6015 de ${brl(b.darf)}, ${hoje > b.vence ? 'venceu' : 'vence'} em ${ddmmaa(b.vence)}${hoje > b.vence ? ': gere no Sicalc, que já soma a multa e os juros' : ''}`, `darf:${b.mes}`, true);
  const semCusto = c.vendas.filter(v => v.custo == null);
  if (semCusto.length) f('custo', `${plural(semCusto.length, 'venda sem', 'vendas sem')} o preço de compra`, 'sem ele não dá para saber se houve lucro', `venda:${semCusto[0].id}`, true);
  const semHolerite = c.meses.filter(m => m.origem !== 'holerite' && m.origem !== 'previsto').map(m => m.mes).filter(m => m < hoje.slice(0, 7));
  if (semHolerite.length && c.informe.renda == null) f('holerites', `${plural(semHolerite.length, 'mês sem', 'meses sem')} holerite`, `${nomes(semHolerite)}${c.renda ? ': por enquanto a conta usa uma estimativa' : ''}`, `holerite:novo:${semHolerite[0]}`);
  if (entrega && c.informe.renda == null) f('informe', 'O informe de rendimentos da empresa', 'sai até o fim de fevereiro: os números dele valem mais que a soma dos holerites', 'informe');
  const semPapel = c.pagamentos.filter(p => !p.comprovante && PAGAMENTOS[p.codigo]?.[1]);
  if (semPapel.length) f('comprovantes', `${plural(semPapel.length, 'pagamento sem', 'pagamentos sem')} recibo ou nota`, `${brl(soma(semPapel, p => p.valor))}: a Receita pode pedir por 5 anos`, `pagamento:${semPapel[0].id}`);
  const doImovel = (dados?.imovel?.pagamentos || []).filter(p => p.data.slice(0, 4) <= String(ano) && !p.comprovante);
  if (doImovel.length) f('imovel', `${plural(doImovel.length, 'pagamento do imóvel sem', 'pagamentos do imóvel sem')} comprovante`, `${brl(soma(doImovel, p => p.valor))}: só entra no custo o que tiver papel`, 'ir:mais/imovel-pagos');
  const semDetalhe = Object.entries(cart?.historico_mensal || {}).filter(([m, h]) => m.startsWith(`${ano}-`) && m < hoje.slice(0, 7) && !Object.keys(h.dividendos_detalhe || {}).length).map(([m]) => m);
  const fiis = c.bens.filter(b => b.grupo === '07' && b.codigo === '03');
  if (fiis.length && semDetalhe.length && !fiis.every(b => (ir.rendimentos || []).some(r => r.de === `div-${b.id}` && String(r.ano) === String(ano)))) f('dividendos', `Dividendos de ${plural(semDetalhe.length, 'mês', 'meses')} fora do app`, `${nomes(semDetalhe)}: o relatório anual da B3 traz o total do ano de cada fundo`);
  if (passou) {
    const semCusto31 = c.bens.filter(b => b.agora == null || b.antes == null), estimados = c.bens.filter(b => b.estimado), semCnpj = c.bens.filter(b => ['03', '04', '07'].includes(b.grupo) && !b.cnpj);
    if (semCusto31.length) f('bens-custo', `${plural(semCusto31.length, 'bem sem', 'bens sem')} o valor de 31/12/${ano - 1} ou ${ano}`, semCusto31.map(b => b.nome).join(', '), `bem:${semCusto31[0].id}`);
    if (estimados.length) f('bens-informe', `${plural(estimados.length, 'aplicação espera', 'aplicações esperam')} o informe do banco`, 'o app só sabe o valor de mercado; a declaração pede o do informe', `bem:${estimados[0].id}`);
    if (semCnpj.length) f('bens-cnpj', `${plural(semCnpj.length, 'bem sem', 'bens sem')} CNPJ`, 'está no informe do banco ou no relatório da B3', `bem:${semCnpj[0].id}`);
  }
  return out.sort((a, b) => b.urgente - a.urgente);
}

// As fichas como o programa da Receita pede, campo por campo e prontas para copiar: [{ id, titulo, itens: [{ titulo, mudar, campos }] }]
const br = v => (v == null ? '' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
export function fichasDoIR(c, dados) {
  const ir = dados?.ir || {}, { ano } = c, pessoa = id => (ir.dependentes || []).find(d => d.id === id)?.nome || 'Titular', campos = l => l.filter(([, v]) => v !== '' && v != null);
  const porFicha = f => c.rendimentos.filter(r => r.ficha === f).map(r => ({ titulo: r.nome, mudar: `rendimento:${r.id}`, campos: campos([['Código', r.codigo], ['CNPJ ou CPF da fonte', r.cnpj], ['Nome da fonte', r.nome], ['Descrição', r.descricao], ['Valor', br(r.valor)], ['Imposto retido ou pago', r.imposto ? br(r.imposto) : '']]) }));
  const pagos = new Map();
  for (const p of c.pagamentos) { const k = `${p.codigo}|${p.doc || p.nome}|${p.quem || ''}`, x = pagos.get(k) || { p, valor: 0, reembolso: 0 }; x.valor = centavos(x.valor + p.valor); x.reembolso = centavos(x.reembolso + num(p.reembolso)); pagos.set(k, x); }
  const s = c.salario;
  return [
    { id: 'dependentes', titulo: 'Dependentes', itens: (ir.dependentes || []).map(d => ({ titulo: d.nome, mudar: `dependente:${d.id}`, campos: campos([['Código', String(d.codigo)], ['Nome', d.nome], ['Data de nascimento', d.nascimento ? ddmmaa(d.nascimento) : '']]) })) },
    { id: 'empresa', titulo: 'Rendimentos de pessoa jurídica', itens: s.renda ? [{ titulo: ir.empresa?.nome || 'Empresa', mudar: 'informe', campos: campos([['CNPJ', ir.empresa?.cnpj], ['Nome da fonte pagadora', ir.empresa?.nome], ['Rendimentos recebidos', br(s.renda)], ['Contribuição previdenciária oficial', br(s.inss)], ['Imposto retido na fonte', br(s.irrf)], ['13º salário', br(s.decimo)]]) }, ...porFicha('tributavel')] : porFicha('tributavel') },
    { id: 'isentos', titulo: 'Rendimentos isentos', itens: porFicha('isento') },
    { id: 'exclusivos', titulo: 'Tributação exclusiva', itens: [...(s.ppr ? [{ titulo: 'PPR ou PLR', mudar: 'informe', campos: campos([['Código', '11'], ['CNPJ da fonte', ir.empresa?.cnpj], ['Nome da fonte', ir.empresa?.nome], ['Valor', br(s.ppr)]]) }] : []), ...porFicha('exclusivo')] },
    { id: 'exterior', titulo: 'Aplicações no exterior', itens: porFicha('exterior') },
    { id: 'pagamentos', titulo: 'Pagamentos efetuados', itens: [...pagos.values()].map(({ p, valor, reembolso }) => ({ titulo: p.nome || PAGAMENTOS[p.codigo][0], mudar: `pagamento:${p.id}`, campos: campos([['Código', String(p.codigo)], ['Quem usou', pessoa(p.quem)], ['CNPJ ou CPF', p.doc], ['Nome', p.nome], ['Valor pago', br(valor)], ['Parcela não dedutível', reembolso ? br(reembolso) : '']]) })) },
    { id: 'bens', titulo: 'Bens e direitos', itens: c.bens.map(b => ({ titulo: b.nome, mudar: b.id === 'imovel' ? 'ir:mais/imovel-pagos' : `bem:${b.id}`, estimado: b.estimado, campos: campos([['Grupo', b.grupo], ['Código', b.codigo], ['CNPJ', b.cnpj], ['Discriminação', b.texto], [`Em 31/12/${ano - 1}`, br(b.antes)], [`Em 31/12/${ano}`, br(b.agora)]]) })) },
    { id: 'bolsa', titulo: 'Renda variável', itens: c.bolsa.map(b => ({ titulo: `${nomes([b.mes])[0].toUpperCase()}${nomes([b.mes]).slice(1)} de ${ano}`, mudar: '', campos: campos([['Operações comuns, resultado', b.comum ? br(b.comum) : ''], ['Fundos imobiliários, resultado', b.fii ? br(b.fii) : ''], ['Ações, lucro isento', b.isento ? br(b.isento) : ''], ['Imposto pago em DARF', b.darf ? br(b.darf) : '']]) })) },
  ].filter(f => f.itens.length);
}

// ---------- conferir e gravar ----------
const LISTAS = ['dependentes', 'holerites', 'pagamentos', 'bens', 'rendimentos', 'vendas'];
export function errosDoIR(ir) {
  if (ir == null) return [];
  if (typeof ir !== 'object' || Array.isArray(ir)) return ['ir tem de ser um objeto'];
  const e = [], n = (v, onde, { falta = false, min = 0 } = {}) => { if (v == null ? falta : !(typeof v === 'number' && Number.isFinite(v) && v >= min)) e.push(`ir: ${onde} tem de ser um número${min === 0 ? ' de 0 para cima' : ''} (veio ${JSON.stringify(v)})`); };
  const casa = (v, re, onde, forma) => { if (!re.test(v ?? '')) e.push(`ir: ${onde} tem de ser ${forma} (veio ${JSON.stringify(v)})`); }, um = (v, de, onde) => { if (!(String(v) in de)) e.push(`ir: ${onde}: "${v}" não existe (use ${Object.keys(de).join(', ')})`); };
  const ver = {
    dependentes: (x, o) => { if (!x.nome) e.push(`ir: ${o}: falta o nome`); um(x.codigo, PARENTESCO, `${o}: codigo`); },
    holerites: (x, o) => { casa(x.mes, MES, `${o}: mes`, 'AAAA-MM'); um(x.tipo, TIPOS_RENDA, `${o}: tipo`); n(x.bruto, `${o}: bruto`, { falta: true }); n(x.inss, `${o}: inss`); n(x.irrf, `${o}: irrf`); if (num(x.inss) + num(x.irrf) > num(x.bruto)) e.push(`ir: ${o}: INSS e imposto somam mais que o bruto`); },
    pagamentos: (x, o) => { casa(x.data, DIA, `${o}: data`, 'AAAA-MM-DD'); um(x.codigo, PAGAMENTOS, `${o}: codigo`); n(x.valor, `${o}: valor`, { falta: true }); n(x.reembolso, `${o}: reembolso`); if (num(x.reembolso) > num(x.valor)) e.push(`ir: ${o}: o reembolso é maior que o valor pago`); },
    bens: (x, o) => { for (const k of ['grupo', 'codigo']) if (x[k] != null) casa(x[k], /^\d{2}$/, `${o}: ${k}`, 'texto de 2 números, como "07"'); for (const [a, v] of Object.entries(x.valores || {})) { casa(a, /^\d{4}$/, `${o}: ano em valores`, 'AAAA'); n(v, `${o}: valor de ${a}`); } },
    rendimentos: (x, o) => { casa(String(x.ano), /^\d{4}$/, `${o}: ano`, 'AAAA'); um(x.ficha, FICHAS_RENDA, `${o}: ficha`); n(x.valor, `${o}: valor`, { falta: true, min: x.ficha === 'exterior' ? -Infinity : 0 }); n(x.imposto, `${o}: imposto`); },
    vendas: (x, o) => { casa(x.data, DIA, `${o}: data`, 'AAAA-MM-DD'); um(x.tipo, TIPOS_VENDA, `${o}: tipo`); n(x.valor, `${o}: valor`, { falta: true }); n(x.custo, `${o}: custo`, { falta: true }); n(x.irrf, `${o}: irrf`); if (!x.ativo) e.push(`ir: ${o}: falta o ativo`); },
  };
  for (const k of LISTAS) {
    if (ir[k] == null) continue;
    if (!Array.isArray(ir[k]) || ir[k].some(x => !x || typeof x !== 'object' || !x.id)) { e.push(`ir: ${k} tem de ser uma lista de itens com id`); continue; }
    if (new Set(ir[k].map(x => x.id)).size < ir[k].length) e.push(`ir: ${k} com id repetido`);
    ir[k].forEach(x => ver[k](x, `${k} ${x.id}`));
  }
  for (const k of ['informes', 'darfs', 'entregues', 'empresa']) if (ir[k] != null && (typeof ir[k] !== 'object' || Array.isArray(ir[k]))) { e.push(`ir: ${k} tem de ser um objeto`); return e; }
  for (const [a, x] of Object.entries(ir.informes || {})) { casa(a, /^\d{4}$/, 'ano em informes', 'AAAA'); for (const [k, v] of Object.entries(x || {})) { um(k, INFORME, `informe de ${a}`); n(v, `informe de ${a}: ${k}`); } }
  for (const [m, d] of Object.entries(ir.darfs || {})) { casa(m, MES, 'mês em darfs', 'AAAA-MM'); casa(d, DIA, `darf de ${m}`, 'o dia em que foi pago, AAAA-MM-DD'); }
  for (const [a, d] of Object.entries(ir.entregues || {})) { casa(a, /^\d{4}$/, 'ano em entregues', 'AAAA'); casa(d, DIA, `entregue de ${a}`, 'AAAA-MM-DD'); }
  return e;
}
// Junta o que veio com o que já existe: listas item a item, pelo id ({ id, tirar: true } tira); objetos campo a campo; null tira o campo.
// Assim ninguém precisa mandar de volta o ano inteiro para pôr um holerite (o conector usa a mesma).
const limpo = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null));
export function juntarIR(ir = {}, novo = {}) {
  const r = { ...ir };
  for (const [k, v] of Object.entries(novo)) {
    if (LISTAS.includes(k) && Array.isArray(v)) { const m = new Map((r[k] || []).map(x => [x.id, x])); for (const x of v) if (x?.tirar) m.delete(x.id); else m.set(x?.id, x); r[k] = [...m.values()]; }
    else if (k === 'informes' && v) r[k] = limpo({ ...r[k], ...Object.fromEntries(Object.entries(v).map(([a, x]) => [a, x && limpo({ ...r[k]?.[a], ...x })])) });
    else r[k] = v && typeof v === 'object' && !Array.isArray(v) ? limpo({ ...r[k], ...v }) : v;
  }
  return limpo(r);
}
export function salvarIR(dados, novo, rotulo, hoje) {
  const d = structuredClone(dados);
  validar(d, hoje);
  const ir = juntarIR(d.ir, novo), erros = errosDoIR(ir);
  if (erros.length) throw new Error(erros[0].replace(/^ir: (\w+ [\w-]+: )?/, '').replace(/^./, c => c.toUpperCase()));
  d.ir = ir;
  return registrar(d, hoje, `Imposto de Renda: ${rotulo}`);
}
