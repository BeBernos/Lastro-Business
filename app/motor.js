// O motor de cálculo do caixa (v13.0): saldo de hoje, linha do tempo do mês, fatura, projeção de 12 meses e de 5 anos.
//
// Até a v12.9 estas contas vinham no HTML do agente, rodavam num iframe escondido e o app remendava trechos do código
// delas. Aqui são as mesmas contas (conferidas número a número com o painel de 07/12/2026, com os remendos já dentro).
// Funções puras: entra o JSON do caixa, já com o que o app conhece dos próximos meses (conhecidosNaProjecao,
// lancamentos.js), e sai { c, tl, p12, plp, cf, alertas }. "Hoje" é a data dos dados (ultimaAtualizacao).
import { brlTexto } from './formato.js';
import { foraDoRitmo, limiteDoCartao, totalDeOutros } from './cartao.js';
import { itensDaFatura, valorParcela } from './fatura.js';

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const MESES_LONGOS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const TAXA_MENSAL = 1.08 ** (1 / 12) - 1; // 8% a.a. nominal, a mesma premissa da carteira: suposição, não garantia
const pad = n => String(n).padStart(2, '0');
const cent = v => Math.round(v * 100) / 100;
const soma = (l, f = x => Number(x.valor) || 0) => (l || []).reduce((s, x) => s + f(x), 0);
const confirmado = x => x.status === 'confirmado';
const ehMesada = x => /^fix-mesada-/.test(x.id || '');

// o mês `k` meses depois do período dos dados
const maisMeses = (ym, k) => { const [a, m] = ym.split('-').map(Number), n = a * 12 + m - 1 + k; return `${Math.floor(n / 12)}-${pad((n % 12) + 1)}`; };
function mesDepois(d, k) {
  const ym = maisMeses(d.periodo, k), [ano, mes] = ym.split('-').map(Number);
  return { ano, mes, ym };
}
function calendario(d) {
  const { ano, mes } = mesDepois(d, 0);
  const dias = new Date(ano, mes, 0).getDate();
  const [a, m, dia] = (d.ultimaAtualizacao || '').split('-').map(Number);
  return { ano, mes, dias, hoje: a === ano && m === mes && dia ? Math.min(dia, dias) : 1 };
}

// Salário antecipa para o dia útil anterior; cobrança posterga para o próximo (fim de semana e feriado). Pix cai em
// qualquer dia e o que já foi pago fica na data real.
function ajustaDia(d, ano, mes, dia, tipo, status, metodo) {
  const ultimo = new Date(ano, mes, 0).getDate(), util = n => {
    const semana = new Date(ano, mes - 1, n).getDay();
    return semana !== 0 && semana !== 6 && !d.feriados?.datas?.[`${ano}-${pad(mes)}-${pad(n)}`];
  };
  let n = Math.min(dia, ultimo);
  if (metodo === 'pix' || status === 'confirmado') return n;
  if (tipo === 'receita') while (n > 1 && !util(n)) n--;
  else while (n < ultimo && !util(n)) n++;
  return n;
}

// ---------- cartão ----------
const itau = d => (d.despesasVariaveis || []).find(x => x.id === 'var-itau');

// A fatura sai da cópia guardada, que só fatura.js escreve a partir da lista de compras (refazerFatura). Três blocos:
// parcelas de compras antigas, recorrentes do mês (`agendado`) e o gasto livre, que é o que resta. `recorrentes` = todas as
// recorrentes, também as que ficam fora só deste mês (foraDoMes): é o que as próximas faturas levam.
export function faturaCartao(d) {
  const it = itau(d);
  if (!it) return { valor: 0, parcelas: 0, agendado: 0, recorrentes: 0, gastoLivre: 0, comprometido: 0 };
  const comp = it.composicao || {}, assin = it.assinaturas || [];
  const valor = it.categorias?.length ? cent(soma(it.categorias, x => x.valor)) : it.valor || 0;
  const doMes = itensDaFatura(d).filter(i => i.bloco === 'agendado');
  const agendado = assin.length || doMes.length ? cent(soma(doMes)) : comp.agendado || 0;
  const recorrentes = assin.length ? cent(soma(assin, a => a.valor)) : agendado;
  const parcelas = comp.parcelas || 0;
  return { valor, parcelas, agendado, recorrentes, gastoLivre: cent(valor - parcelas - agendado), comprometido: parcelas + agendado };
}

// "Samsung — parcela R$169,90" → nome, valor, parcela atual e a partir de quando sai da fatura
const parcelamentos = d => (itau(d)?.parcelamentos || []).map(p => {
  const n = Number((/\/(\d+)/.exec(p.atual || '') || [])[1]); // "3/10": a 1ª caiu 9 meses antes da última
  return { nome: (p.item || '').split(' — ')[0], valor: valorParcela(p), atual: p.atual, saiA_partir: p.saiDaFaturaA_partir_de, ultimaParcela: p.ultimaParcela,
    inicio: n && p.ultimaParcela ? maisMeses(p.ultimaParcela, 1 - n) : '' };
});
const ativasEm = (lista, ym) => lista.filter(p => !p.saiA_partir || ym < p.saiA_partir);

// As faturas fechadas, cada uma com o gasto livre DELA (v13.1). Até a v13.0 o app descontava de todas as parcelas e
// assinaturas de hoje: bastava parcelar muito num mês para os meses passados parecerem baratos e a projeção dos próximos
// 12 meses sobrar dinheiro que não existe. `composicao` { parcelas, agendado } é gravada na virada do mês
// (guardarComposicao, lancamentos.js) ou veio no fechamento do Claude (mesesFechados); sem ela, a conta é refeita pelo mês
// em que cada parcelamento e assinatura começou.
export function faturasFechadas(d) {
  const lista = parcelamentos(d), assin = itau(d)?.assinaturas || [], atual = faturaCartao(d);
  const semCatalogo = Math.max(0, atual.parcelas - soma(lista.filter(p => !p.inicio || p.inicio < d.periodo), p => p.valor));
  let k = 1; // o histórico só diz o nome do mês: da mais nova para trás, o mês anterior com esse nome
  return (d.historicoItau || []).filter(h => h.status === 'fechado' && h.valor > 0).reverse().map(h => {
    const nome = String(h.mes || '').toLowerCase();
    const n = Array.from({ length: 12 }, (_, i) => k - 1 - i).find(x => nome.startsWith(MESES_LONGOS[mesDepois(d, x).mes - 1].toLowerCase()));
    k = n ?? k - 1;
    const { ym } = mesDepois(d, k), comp = h.composicao || (d.mesesFechados || []).find(m => m.periodo === ym)?.despesasVariaveis?.find?.(x => x.composicao)?.composicao;
    const fixo = comp ? (comp.parcelas || 0) + (comp.agendado || 0) + (comp.outros || 0)
      : semCatalogo + soma(lista.filter(p => (!p.inicio || p.inicio < ym) && (!p.ultimaParcela || ym <= p.ultimaParcela)), p => p.valor) // a 1ª parcela é gasto do mês da compra
        + (assin.length ? soma(assin.filter(a => !(a.desde > ym)), a => a.valor) : atual.recorrentes);
    return { ym, valor: h.valor, meta: h.meta, casa: cent(h.valor - (h.deOutros || 0)), livre: Math.max(0, h.valor - fixo), categorias: h.categorias };
  }).reverse();
}

// Gasto livre de um mês típico: a média dos últimos meses fechados. Sem mês fechado, o valor de projecaoConfig.
function gastoLivreReferencia(d) {
  const cfg = d.projecaoConfig || {}, ultimas = faturasFechadas(d).slice(-(cfg.mesesBaseGastoLivre || 3));
  return ultimas.length ? cent(soma(ultimas, x => x.livre) / ultimas.length) : cfg.gastoLivreReferencia || 0;
}

// O que já está comprometido nas próximas faturas: parcelas ativas, assinaturas e as compras já lançadas no ciclo.
export function compromissosFuturos(d, quantos) {
  const parcelas = parcelamentos(d), fpc = d.faturaProximoCiclo;
  const recorrentes = (itau(d)?.assinaturas || []).map(a => ({ cat: a.nome, media: a.valor, dia: a.dia }));
  return { recorrentes, meses: Array.from({ length: quantos }, (_, i) => {
    const { ano, mes, ym } = mesDepois(d, i + 1), ativas = ativasEm(parcelas, ym);
    const lancado = fpc?.ciclo === ym ? soma(fpc.comprasNovas, x => x.valor) : 0;
    return { ano, mes, chave: ym, lancado, ativas, queEncerraram: parcelas.filter(p => p.ultimaParcela === ym), total: soma(ativas, p => p.valor) + soma(recorrentes, r => r.media) + lancado };
  }) };
}

// ---------- o mês ----------
export function calc(d) {
  const { dias, hoje } = calendario(d);
  // confirmado só entra na conta de hoje se a data já passou (resgate que ainda vai liquidar não é dinheiro disponível)
  const naConta = l => soma((l || []).filter(x => confirmado(x) && (x.dia == null || x.dia <= hoje)));
  const caixa = d.caixaInicial + naConta(d.receitas) - naConta(d.despesasFixas) - naConta(d.despesasVariaveis) - naConta(d.obrigacoesCaixa) + naConta(d.resgates) + naConta(d.ajustesCaixa);
  const receitas = soma(d.receitas), fixas = soma(d.despesasFixas), variaveis = soma(d.despesasVariaveis);
  const daCategoria = cat => soma(d.receitas.filter(r => r.categoria === cat));
  const salario = daCategoria('salario');

  // fatura: só o gasto livre anda por ritmo diário (parcelas e assinaturas já entraram inteiras)
  const it = itau(d), regras = d.regras || {};
  const { valor: fatura, parcelas, agendado, gastoLivre, comprometido } = faturaCartao(d);
  const itauDia = it?.atualizadoDia || hoje, desde = Math.max(itauDia, hoje);
  const fimCiclo = d.cartaoFechaDia ? Math.min(dias, d.cartaoFechaDia - 1) : dias; // v12.8: o cartão fecha antes do fim do mês
  const diasRest = Math.max(0, fimCiclo - desde);
  // compra de outra pessoa e compra pontual grande não são ritmo que se repete; com poucos dias de dado, vale o ritmo do mês passado
  const livreDoRitmo = Math.max(0, gastoLivre - foraDoRitmo(d)), limite = limiteDoCartao(d) || NaN; // sem limite cadastrado, nada a comparar
  const taxaAtualLivre = itauDia >= (regras.diasMinimosRitmo || 5) ? livreDoRitmo / itauDia : 0;
  const taxaPassada = (faturasFechadas(d).at(-1)?.livre || 0) / dias;
  const itauProjetado = Math.max(fatura + taxaAtualLivre * diasRest, fatura + taxaPassada * diasRest); // o maior dos dois ritmos
  const acimaProj = Math.max(0, itauProjetado - limite);
  const margemAteLimite = limite - fatura, limiteJaRompido = margemAteLimite <= 0;
  const tetoPorDia = diasRest > 0 && !limiteJaRompido ? margemAteLimite / diasRest : 0;
  const cruza = taxaAtualLivre > 0 ? desde + Math.ceil(margemAteLimite / taxaAtualLivre) : Infinity;
  const diaEstouro = limiteJaRompido ? itauDia : cruza <= fimCiclo ? cruza : null;

  const variaveisProj = variaveis - fatura + itauProjetado;
  const saldoProj = receitas - fixas - variaveisProj;
  const patInvest = soma(Object.values(d.patrimonio || {}), v => v);
  return { caixa, receitas, fixas, variaveis, variaveisProj, salario, saldo: receitas - fixas - variaveis, saldoProj, saldoSalProj: salario - fixas - variaveisProj + totalDeOutros(d),
    itau: fatura, itauDia, itauProjetado, acimaProj, tetoPorDia, limiteJaRompido, diasRest, taxaAtualLivre, margemAteLimite, diaEstouro,
    parcelas, agendado, gastoLivre, comprometido, patInvest, patTotal: patInvest + caixa,
    resgatado: soma((d.resgates || []).filter(confirmado)), metaAporte: regras.metaSalario + daCategoria('bonus') + daCategoria('extraordinaria') };
}

// O saldo de cada dia do mês. `key` e `idx` dizem de onde o evento veio no JSON (para "Paguei"/"Recebi").
export function timeline(d) {
  const { ano, mes, dias, hoje } = calendario(d);
  const evs = [];
  const add = (lista, sinal, tipo, key) => (lista || []).forEach((it, idx) => {
    if (it.dia == null || it.cicloSeguinte) return;
    evs.push({ dia: ajustaDia(d, ano, mes, it.dia, tipo(it), it.status, it.metodo), desc: it.descricao, valor: sinal * it.valor, status: it.status, ...(key ? { key, idx } : {}) });
  });
  const entra = () => 'receita', sai = () => 'despesa';
  add(d.receitas, 1, entra, 'receitas');
  add(d.despesasFixas, -1, sai, 'despesasFixas');
  add(d.despesasVariaveis, -1, sai, 'despesasVariaveis');
  add(d.obrigacoesCaixa, -1, sai, 'obrigacoesCaixa');
  add(d.resgates, 1, entra, 'resgates');
  add(d.ajustesCaixa, 1, x => (x.valor >= 0 ? 'receita' : 'despesa'));
  evs.sort((a, b) => a.dia - b.dia || b.valor - a.valor);
  let saldo = d.caixaInicial;
  const porDia = Array.from({ length: dias }, (_, i) => {
    const eventos = evs.filter(e => e.dia === i + 1);
    for (const e of eventos) saldo += e.valor;
    return { dia: i + 1, saldo, eventos };
  });
  return { porDia, hoje, final: saldo };
}

// ---------- os próximos meses ----------
const valorNoMes = (x, ym) => x.valoresPorMes?.[ym] ?? x.valorBaseFuturo ?? x.valor; // o valor já conhecido daquele mês; senão, o mais novo
const diaNoMes = x => x.diaBaseFuturo ?? x.dia; // o dia de sempre, quando neste mês foi outro (conhecidosNaProjecao)
const contaNoMes = ym => x => !(x.pularMeses || []).includes(ym);
const valeNoMes = ym => v => !v.aPartirDe || ym >= v.aPartirDe;
const externoNoMes = ym => e => ym >= e.primeiraParcela && ym <= e.ultimaParcela;
export const irDoMes = (d, ym) => { const c = d.projecaoConfig || {}; return !c.irUltimoMes || ym > c.irUltimoMes ? 0 : c.irParcelas?.[ym] ?? (c.irValor || 0); };
const bonusLiquido = d => cent((d.projecaoConfig?.bonusBrutoMensal || 0) * (1 - (d.folha?.aliquotaIRRF || 0.275))); // no teto do INSS só paga IR
// v11.24: 13º e PPR todo ano, no mesmo mês, com os valores de hoje
function extrasDoMes(d, ym) {
  const x = d.projecaoDecimoTerceiroEPPR || {}, d13 = x.decimoTerceiro || {};
  return [[d13.parcela1, '13º — 1ª parcela', 'valor'], [d13.parcela2, '13º — 2ª parcela', 'valor'], [x.ppr, 'PPR (líquido)', 'liquido']]
    .filter(([p]) => p?.dia && ym >= p.dia.slice(0, 7) && p.dia.slice(5, 7) === ym.slice(5, 7))
    .map(([p, desc, k]) => ({ desc, valor: p[k] || 0, dia: Number(p.dia.slice(8, 10)) }));
}
// o que entra naquele mês sem ser salário: o bônus estimado (no dia do último salário), o 13º e o PPR
export function entradasDoMes(d, ym) {
  const bonus = bonusLiquido(d), dias = (d.receitas || []).filter(r => r.categoria === 'salario').map(diaNoMes);
  return [...(bonus > 0 ? [{ desc: 'Bônus (estimado)', valor: bonus, dia: dias.length ? Math.max(...dias) : 31 }] : []), ...extrasDoMes(d, ym)];
}
// parcela que está na fatura sem estar catalogada continua contando (melhor sobrar do que sumir)
const parcelasNoMes = (d, lista, ym) => Math.max(0, faturaCartao(d).parcelas - soma(lista, p => p.valor)) + soma(ativasEm(lista, ym), p => p.valor);

// 12 meses, dia a dia: o que entra e sai em cada um e o saldo que passa para o seguinte. A fatura do ciclo que fecha num
// mês é paga no mês seguinte.
export function projecao12(d, c, tl, quantos = 12) {
  const lista = parcelamentos(d), { recorrentes } = faturaCartao(d), livre = gastoLivreReferencia(d), fpc = d.faturaProximoCiclo;
  const salarios = (d.receitas || []).filter(r => r.categoria === 'salario');
  const faturaDoCiclo = ym => cent(parcelasNoMes(d, lista, ym) + recorrentes + (fpc?.ciclo === ym ? Math.max(livre, soma(fpc.comprasNovas, x => x.valor)) : livre));
  let abertura = tl.final, faturaAPagar = c.itauProjetado;
  return { meses: Array.from({ length: quantos }, (_, i) => {
    const { ano, mes, ym } = mesDepois(d, i + 1), ultimo = new Date(ano, mes, 0).getDate();
    const evs = [];
    const add = (desc, valor, dia, tipo, metodo, est, feito) => evs.push({ dia: ajustaDia(d, ano, mes, dia, tipo, feito ? 'confirmado' : 'pendente', metodo), valor, desc, est: !!est, ...(feito ? { status: 'confirmado' } : {}) });
    for (const r of salarios) { const v = valorNoMes(r, ym); if (v) add(r.descricao, v, diaNoMes(r), 'receita'); }
    for (const e of (d.entradasFuturasApp || []).filter(x => x.mes === ym)) add(e.descricao, e.valor, e.dia, 'receita', null, false, e.feitoEm);
    for (const e of entradasDoMes(d, ym)) add(e.desc, e.valor, e.dia, 'receita', null, true);
    for (const x of (d.despesasFixas || []).filter(contaNoMes(ym))) add(x.descricao, -valorNoMes(x, ym), diaNoMes(x), 'despesa', x.metodo);
    for (const e of (d.parcelamentosExternos || []).filter(externoNoMes(ym))) add(e.descricao, -e.valor, e.dia, 'despesa', e.metodo, false, e.feitoEm && ym === e.primeiraParcela);
    // gasto que se repete fora do cartão (ex.: metrô por Pix), dividido nos dias informados
    for (const v of (d.projecaoConfig?.variaveisForaCartao || []).filter(valeNoMes(ym))) {
      const dias = v.dias?.length ? v.dias : [1], parte = cent(v.valorMensal / dias.length);
      dias.forEach((dia, k) => add(v.descricao, -(k === dias.length - 1 ? cent(v.valorMensal - parte * (dias.length - 1)) : parte), dia, 'despesa', 'pix'));
    }
    const ir = irDoMes(d, ym);
    if (ir) add('IR — parcela', -ir, ultimo, 'despesa');
    add(`Fatura do cartão (ciclo ${MESES_LONGOS[(mes + 10) % 12].toLowerCase()})`, -faturaAPagar, d.calendario?.faturaCartao || 7, 'despesa');
    evs.sort((a, b) => a.dia - b.dia || b.valor - a.valor);

    let saldo = abertura, min = abertura, minDia = 0;
    const porDia = []; // só os dias em que algo entra ou sai
    for (let dia = 1; dia <= ultimo; dia++) {
      const eventos = evs.filter(e => e.dia === dia);
      if (!eventos.length) continue;
      for (const e of eventos) saldo += e.valor;
      porDia.push({ dia, eventos, saldo });
      if (saldo < min) { min = saldo; minDia = dia; }
    }
    const x = { ano, mes, label: `${MESES[mes - 1]}/${String(ano).slice(2)}`, labelLongo: `${MESES_LONGOS[mes - 1]} de ${ano}`, abertura, evs, porDia, resultado: cent(soma(evs)), final: saldo, min, minDia };
    abertura = saldo;
    faturaAPagar = faturaDoCiclo(ym);
    return x;
  }) };
}

// 5 anos, mês a mês: o que é conhecido (parcelas, IR, 13º e PPR) muda; salário, contas e gasto livre ficam como hoje. É
// uma bússola, não previsão de centavo.
export function projecaoLongoPrazo(d, caixa) {
  const lista = parcelamentos(d), { recorrentes } = faturaCartao(d), livre = gastoLivreReferencia(d);
  const renda = soma((d.receitas || []).filter(r => r.categoria === 'salario'), r => r.valorBaseFuturo ?? r.valor) + bonusLiquido(d);
  const fixas = (d.despesasFixas || []).filter(x => !ehMesada(x)), mesadas = soma(mesadaObrigatoria(d), v => v);
  let patrimonio = soma(Object.values(d.patrimonio || {}), v => v) + (caixa || 0);
  return { TAXA_MENSAL, meses: Array.from({ length: 60 }, (_, i) => {
    const { ano, mes, ym } = mesDepois(d, i + 1);
    const receita = renda + soma(extrasDoMes(d, ym));
    const parcelas = parcelasNoMes(d, lista, ym) + soma((d.parcelamentosExternos || []).filter(externoNoMes(ym)), e => e.valor);
    const despesa = soma(fixas.filter(contaNoMes(ym)), x => valorNoMes(x, ym)) + mesadas + parcelas + recorrentes + livre + irDoMes(d, ym)
      + soma((d.projecaoConfig?.variaveisForaCartao || []).filter(valeNoMes(ym)), v => v.valorMensal);
    patrimonio = patrimonio * (1 + TAXA_MENSAL) + receita - despesa;
    return { ano, mes, mesLabel: MESES[mes - 1], chave: ym, resultado: receita - despesa, patrimonio };
  }) };
}
// as mesadas (contas "fix-mesada-<nome>") entram na projeção longa pelo piso combinado, regras.mesadaObrigatoria { nome: valor }
const mesadaObrigatoria = d => Object.values(d.regras?.mesadaObrigatoria || {}).filter(v => typeof v === 'number');

// ---------- alertas ----------
function alertas(d, c, { porDia, hoje }) {
  const out = [], alerta = (tom, titulo, texto) => out.push({ tom, titulo, texto });
  const aFrente = porDia.filter(p => p.dia >= hoje), vermelho = aFrente.filter(p => p.saldo < 0);
  const dias = n => `${n} dia${n > 1 ? 's' : ''}`;
  if (vermelho.length) {
    const pior = aFrente.reduce((a, b) => (b.saldo < a.saldo ? b : a)), volta = porDia.find(p => p.dia >= pior.dia && p.saldo >= 0);
    if (volta) {
      // cada janela no vermelho tem a sua carência de juros, contada do dia em que começou
      const carencia = d.regras?.diasCarenciaJuros, janelas = [];
      for (const p of porDia.filter(x => x.saldo < 0)) { const j = janelas.at(-1); if (j && p.dia === j.fim + 1) j.fim = p.dia; else janelas.push({ inicio: p.dia, fim: p.dia }); }
      const semJuros = !!carencia && janelas.every(j => j.fim + 1 <= j.inicio + carencia);
      alerta('atencao', `Caixa negativo por mais ${dias(vermelho.length)}`, `Mínima de ${brlTexto(pior.saldo)}, volta ao positivo no dia ${volta.dia} com o adiantamento. ${semJuros ? 'Dentro da carência — não exige resgate, só não gastar no débito/Pix até lá.' : 'Atenção: passa da carência de juros do banco — mesmo recuperando sozinho, juros de limite tendem a ser cobrados.'}`);
    } else alerta('ruim', `Caixa negativo por ${dias(vermelho.length)}`, `Mínima de ${brlTexto(pior.saldo)} no dia ${pior.dia}, sem recuperação prevista. Sem resgate adicional, vira juros de limite.`);
  }
  if (c.acimaProj > 0) alerta('ruim', 'Cartão projetado acima da meta', `${brlTexto(c.itauProjetado)} contra a meta de ${brlTexto(limiteDoCartao(d))}.`);
  if (c.saldoSalProj < 0) alerta('atencao', 'Salário não cobre o mês projetado', `Faltam ${brlTexto(-c.saldoSalProj)} considerando salário e bônus contra a despesa projetada.`);
  if (c.resgatado > 0) alerta('atencao', 'Patrimônio consumido', `${brlTexto(c.resgatado)} resgatados este mês.`);
  const meta = c.metaAporte ? (Math.max(0, c.saldoProj) / c.metaAporte) * 100 : 100; // sem meta combinada, nada a cobrar
  if (meta < 100) alerta(meta < 50 ? 'ruim' : 'atencao', 'Meta de poupança abaixo do alvo', `${meta.toFixed(0)}% de ${brlTexto(c.metaAporte)}.`);
  out.sort((a, b) => (a.tom === 'ruim' ? 0 : 1) - (b.tom === 'ruim' ? 0 : 1));
  const ir = (d.despesasVariaveis || []).find(x => x.id === 'var-ir-atrasada' && !confirmado(x));
  if (ir) out.unshift({ tom: 'ruim', titulo: `IR em atraso${ir.dia ? ` desde dia ${ir.dia}` : ''}`, texto: `Parcela de ${brlTexto(ir.valor)} vencida — pode acumular juros Selic quanto mais tempo ficar sem pagar. Pagar assim que possível.` });
  return out;
}

// Tudo de uma vez: é o `m` das telas. calc e timeline são obrigatórios; o resto, se um dado torto quebrar, some só da tela dele.
export function rodarMotor(d) {
  const c = calc(d), tl = timeline(d);
  if (!Number.isFinite(c.caixa) || !Number.isFinite(c.itau) || !Number.isFinite(tl.final)) throw new Error('o saldo não fecha num número');
  const m = { c, tl };
  const tenta = (nome, fn) => { try { m[nome] = fn(); } catch (e) { console.warn(`Motor, ${nome}:`, e); } };
  tenta('p12', () => projecao12(d, c, tl));
  tenta('plp', () => projecaoLongoPrazo(d, c.caixa));
  tenta('cf', () => compromissosFuturos(d, 6));
  tenta('alertas', () => alertas(d, c, tl));
  return m;
}
