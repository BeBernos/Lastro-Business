// O mês vira sozinho (v14.0): fecha o mês que acabou e abre o seguinte, no caixa e na carteira. Funções puras.
//
// Até a v13.1 quem fazia isso era o Claude, numa conversa; o app só esperava. As regras são as que ele seguia (projeto.txt):
// o que se repete volta ao valor e ao dia de sempre, o que não se repete não passa, a fatura que fechou vira conta a pagar
// e a nova já nasce com as parcelas e as recorrentes. O mês que abre é o que a projeção já mostrava (teste-v140 confere).
// O Claude revisa depois (`fechadoApp` no mês fechado): análises, ajustes e a 360 da carteira.
import { acharItem, anotar, caixaHoje, conhecidosNaProjecao, conhecidosQueValem, concluirPassosPagos, LISTAS_CAIXA, mediaDasContas, paraEm, seRepete, somaMeses, tickerDividendo } from './lancamentos.js';
import { copiarPatrimonio, mesAberto, recalcular, resultadoDoMes, sincronizar } from './investimentos.js';
import { entradasDoMes, faturaCartao, irDoMes } from './motor.js';
import { conciliar, diaPagamento } from './conciliar.js';
import { brlTexto as brl } from './formato.js';
import { acertarCaixa, deOutros, metasDoCartao, totalDeOutros } from './cartao.js';
import { itensDaFatura, refazerFatura } from './fatura.js';
import { juntarTres } from './parcial.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const centavos = v => Math.round(v * 100) / 100;
const pad = n => String(n).padStart(2, '0');
const soma = (l, f = x => x.valor) => centavos((l || []).reduce((s, x) => s + (Number(f(x)) || 0), 0));
const nomeDo = ym => MESES[Number(ym.slice(5)) - 1];
const diasDo = ym => { const [a, m] = ym.split('-').map(Number); return new Date(a, m, 0).getDate(); };
const mesesEntre = (a, b) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5)) - Number(a.slice(5));
const confirmado = x => x.status === 'confirmado';
const cartao = d => (d.despesasVariaveis || []).find(x => x.id === 'var-itau');
const semCampos = (o, campos) => Object.fromEntries(Object.entries(o).filter(([k]) => !campos.includes(k)));
// o que o app marca num item e só vale para o mês em que foi marcado
const SO_DO_MES = ['statusAntesApp', 'confirmadoApp', 'editadoApp', 'valorBase', 'valorProximos', 'diaBase', 'diaProximos', 'diaAntesApp', 'puladoApp', 'encerradoApp', 'agendadoApp', 'comecaEm', 'feitoEm'];

// O que ficou sem confirmar no mês que acabou. `foi` = o palpite: venceu nos últimos 5 dias, deve ter acontecido no dia; o
// que está vencido há mais tempo e ninguém marcou continua a pagar (ou a receber), para não sumir uma dívida.
export function pendentesDaVirada(d) {
  const fim = diasDo(d.periodo);
  return LISTAS_CAIXA.flatMap(lista => (d[lista] || []).filter(x => x.id !== 'var-itau' && !confirmado(x) && Math.abs(x.valor) >= 0.005)
    .map(x => ({ lista, id: x.id, descricao: x.descricao, valor: Math.abs(x.valor), entra: ['receitas', 'resgates'].includes(lista) || (lista === 'ajustesCaixa' && x.valor > 0), dia: x.dia ?? null, foi: (x.dia ?? fim) > fim - 5 })))
    .sort((a, b) => (a.dia ?? 99) - (b.dia ?? 99));
}

function fecharMes(d, hoje) {
  const it = cartao(d), feitos = k => (d[k] || []).filter(confirmado), fat = faturaCartao(d);
  const meta = metasDoCartao(d)[0]?.meta; // v14.1: a de cada mês fica com ele
  const outros = totalDeOutros(d), livres = soma(deOutros(d).filter(x => x.livre)); // v14.1: o que outra pessoa paga
  const resumo = l => l.map(x => ({ ...(x.id ? { id: x.id } : {}), ...(x.categoria ? { categoria: x.categoria } : {}), descricao: x.descricao, dia: x.dia, valor: x.valor, ...(x.nota ? { nota: x.nota } : {}) }));
  const aportes = feitos('ajustesCaixa').filter(a => a.ativo && a.valor < 0), ajustes = feitos('ajustesCaixa').filter(a => !aportes.includes(a));
  const variaveis = feitos('despesasVariaveis').filter(x => x.id !== 'var-itau'), receitas = [...feitos('receitas'), ...ajustes];
  const salario = soma(receitas.filter(r => r.categoria === 'salario')), total = soma(receitas), fixas = soma(feitos('despesasFixas')), vars = centavos(soma(variaveis) + fat.valor);
  const mes = {
    periodo: d.periodo, periodoLabel: d.periodoLabel, fechadoEm: hoje, fechadoApp: hoje, caixaInicial: d.caixaInicial, caixaFinal: caixaHoje(semCampos(d, ['entradasFuturasApp', 'parcelamentosExternos']), `${somaMeses(d.periodo, 1)}-01`),
    receitas: resumo(receitas), despesasFixas: resumo(feitos('despesasFixas')),
    despesasVariaveis: [...(it ? [{ descricao: it.descricao, valor: fat.valor, categorias: it.categorias || [], composicao: { parcelas: fat.parcelas, agendado: fat.agendado, gastoLivre: fat.gastoLivre } }] : []), ...resumo(variaveis)],
    obrigacoesCaixa: resumo(feitos('obrigacoesCaixa')),
    aportes: soma(aportes, a => -a.valor), aportesDetalhe: aportes.map(a => ({ ativo: a.ativo, dia: a.dia, valor: -a.valor })),
    resgates: soma(feitos('resgates')), resgatesCaixa: soma(feitos('resgates').filter(r => (r.motivo || 'necessidade_caixa') === 'necessidade_caixa')),
    resgatesDetalhe: feitos('resgates').map(r => ({ ativo: r.ativo, dia: r.dia, motivo: r.motivo, valor: r.valor })),
    itau: fat.valor, ...(meta ? { metaCartao: meta } : {}), ...(outros ? { deOutros: outros } : {}), lancamentosApp: (it?.lancamentosApp || []).filter(r => !r.proximaFatura), ...(it?.compras?.length ? { compras: it.compras } : {}),
    patrimonio: d.patrimonio, patrimonioFechamento: soma(Object.values(d.patrimonio || {}), v => v),
    resultado: { receitaSalario: salario, receitaExtraordinaria: centavos(total - salario), receitaTotal: total, fixasTotal: fixas, variaveisTotal: vars, saldo: centavos(total - fixas - vars), saldoSalario: centavos(salario - fixas - vars + totalDeOutros(d)) },
    notas: `Fechado pelo app em ${hoje.split('-').reverse().join('/')}.`,
  };
  // a fatura entra no histórico do cartão (um registro aberto deste mês, se houver, é trocado)
  const nome = MESES[Number(d.periodo.slice(5)) - 1], hist = d.historicoItau || [], ult = hist.at(-1);
  const novo = { mes: nome[0].toUpperCase() + nome.slice(1), valor: fat.valor, status: 'fechado', categorias: it?.categorias || [], composicao: { parcelas: centavos(fat.parcelas), agendado: centavos(fat.agendado), ...(livres ? { outros: livres } : {}) }, ...(meta ? { meta } : {}), ...(outros ? { deOutros: outros } : {}) };
  const aberto = ult && String(ult.mes || '').toLowerCase().startsWith(nome) && ult.status !== 'fechado';
  return { mes, historicoItau: it ? [...(aberto ? hist.slice(0, -1) : hist), novo] : hist };
}

// conta ou salário que se repete, no mês novo: o valor já conhecido daquele mês; senão, o de sempre
function repetir(it, ym, conhecido) {
  const base = it.valorProximos ?? it.valorBase ?? it.valorBaseFuturo ?? Math.abs(it.valor);
  const pula = (it.pularMeses || []).includes(ym) || it.comecaEm > ym, valor = pula ? 0 : conhecido ?? base;
  if (!(base > 0) && !(valor > 0)) return null; // encerrada
  const dia = it.diaProximos ?? it.diaBase ?? it.dia, cabe = dia == null ? dia : Math.min(dia, diasDo(ym));
  const pagos = confirmado(it) && it.valor > 0 && it.valoresPagos ? { valoresPagos: Object.fromEntries(Object.entries({ ...it.valoresPagos, [somaMeses(ym, -1)]: it.valor }).sort().slice(-6)) } : {};
  return { ...semCampos(it, [...SO_DO_MES, 'valorBaseFuturo']), ...pagos, valor: centavos(valor), dia: cabe, status: 'pendente',
    ...(Math.abs(valor - base) > 0.004 ? { valorBase: centavos(base) } : {}), ...(cabe !== dia ? { diaBase: dia } : {}), ...(pula ? { puladoApp: ym } : {}), ...(it.comecaEm > ym ? { comecaEm: it.comecaEm } : {}) };
}

function faturaNova(d, ym) {
  const it = cartao(d);
  const naoLancada = (d.faturaProximoCiclo?.ciclo === ym ? d.faturaProximoCiclo.comprasNovas : []) || [];
  const parcelamentos = (it.parcelamentos || []).filter(p => !p.saiDaFaturaA_partir_de || ym < p.saiDaFaturaA_partir_de).map(p => {
    const [k, n] = String(p.atual || '').split('/').map(Number);
    p = semCampos(p, ['valorNoMes']); // o valor só do mês que fechou
    return n ? { ...p, atual: `${p.ultimaParcela ? Math.max(1, n - mesesEntre(ym, p.ultimaParcela)) : Math.min(n, k + 1)}/${n}` } : p;
  });
  const assinaturas = (it.assinaturas || []).map(a => semCampos(a, a.foraDoMes && a.foraDoMes < ym ? ['valorNoMes', 'foraDoMes'] : ['valorNoMes']));
  const lancamentosApp = (it.lancamentosApp || []).filter(r => r.proximaFatura === ym).map(r => semCampos(r, ['proximaFatura']));
  // compra que só está em comprasNovas (o Claude lançou): vira compra da fatura nova também
  const livres = [...lancamentosApp];
  for (const c of naoLancada) {
    const i = livres.findIndex(r => r.descricao === c.descricao && r.valor === c.valor && r.data === c.data);
    if (i >= 0) livres.splice(i, 1);
    else lancamentosApp.push({ data: c.data, descricao: c.descricao, valor: c.valor, cat: c.cat, origem: c.origem || 'app' });
  }
  // os totais saem da lista (fatura.js); o que era parcela na fatura sem estar na lista de parcelamentos continua contando,
  // como na projeção
  const semLista = Math.max(0, centavos(faturaCartao(d).parcelas - soma(itensDaFatura(d).filter(i => i.bloco === 'parcelas'))));
  const nova = { ...semCampos(it, ['compras', 'composicaoNota', 'categoriasDesatualizadas', 'nota']), descricao: `Cartão Itaú — ciclo de ${nomeDo(ym)}`, dia: null, status: 'parcial', cicloSeguinte: true, atualizadoDia: 1,
    assinaturas, parcelamentos, lancamentosApp, pontuaisGrandes: [], reembolsos: [], categorias: [], valor: 0, composicao: {} };
  refazerFatura({ ...d, periodo: ym, despesasVariaveis: [nova] }, { categorias: semLista ? [{ cat: 'Others', valor: semLista }] : [], parcelas: semLista, agendado: 0 });
  return nova;
}

// Vira um mês. `foram` = os pendentes que aconteceram ("lista|id"); os outros passam para o mês novo como estão: a pagar.
function virarUm(dados, carteira, hoje, foram) {
  dados = semCampos(dados, ['antesDeFechar']);
  const antes = structuredClone(dados), old = acertarCaixa(structuredClone(dados)), ym = somaMeses(old.periodo, 1), nomeAntigo = nomeDo(old.periodo);
  const atrasados = [];
  for (const p of pendentesDaVirada(old)) {
    const it = acharItem(old, p.lista, p.id);
    if (foram.has(`${p.lista}|${p.id}`)) { Object.assign(it, { status: 'confirmado', confirmadoApp: hoje }); it.dia ??= diasDo(old.periodo); }
    else atrasados.push({ lista: p.lista, it });
  }
  // o que acabou de ser confirmado conclui o passo do plano e, se for dividendo ou aporte, entra na carteira do mês que acabou
  let cart = concluirPassosPagos(antes, old, carteira, hoje);
  if (cart) cart = sincronizar(antes, old, cart, hoje).cart;

  const { mes, historicoItau } = fecharMes(old, hoje), proj = conhecidosNaProjecao(old), conhecidos = conhecidosQueValem(old).filter(v => v.mes === ym);
  const conhecido = (lista, id) => conhecidos.find(v => v.lista === lista && v.id === id)?.valor;
  const d = structuredClone(old), novoItem = (id, descricao, categoria, valor, dia, x = {}) => ({ id, descricao, categoria, valor: centavos(valor), dia: dia == null ? dia : Math.min(dia, diasDo(ym)), status: 'pendente', origem: 'app', ...x });
  Object.assign(d, { periodo: ym, periodoLabel: `${nomeDo(ym).toUpperCase()}/${ym.slice(0, 4)}`, ultimaAtualizacao: `${ym}-01`, caixaInicial: mes.caixaFinal,
    caixaInicialNota: `Saldo do fim de ${nomeAntigo}, calculado pelo app na virada do mês.`, historicoItau, mesesFechados: [...(old.mesesFechados || []), mes], resgates: [], ajustesCaixa: [] });

  // entradas: o salário (e o que mais se repete), o que foi agendado, 13º e PPR, e o bônus estimado
  d.receitas = (old.receitas || []).filter(r => seRepete('receitas', r)).map(r => repetir(r, ym, conhecido('receitas', r.id))).filter(Boolean);
  for (const e of (old.entradasFuturasApp || []).filter(x => x.mes === ym)) d.receitas.push(novoItem(e.id, e.descricao, e.categoria || 'extraordinaria', e.valor, e.dia, { ...(e.feitoEm ? { status: 'confirmado', confirmadoApp: e.feitoEm } : {}), ...(e.faturaDe ? { quemPaga: e.quemPaga, faturaDe: e.faturaDe } : {}) }));
  entradasDoMes(old, ym).forEach((e, i) => d.receitas.push(novoItem(`rec-previsto-${ym}-${i}`, e.desc, /b[ôo]nus/i.test(e.desc) ? 'bonus' : 'extraordinaria', e.valor, e.dia, { nota: 'Estimado: confirme o valor quando cair.' })));

  // contas: as fixas; Pix e boletos parcelados, contas agendadas e gastos grandes de uma meta; IR; a fatura que fechou
  d.despesasFixas = (old.despesasFixas || []).filter(x => !paraEm(old, x.id) || paraEm(old, x.id) > ym).map(x => repetir(x, ym, conhecido('despesasFixas', x.id))).filter(Boolean);
  d.despesasVariaveis = cartao(old) ? [faturaNova(old, ym)] : [];
  const doMes = e => e.primeiraParcela <= ym && ym <= e.ultimaParcela;
  (proj.parcelamentosExternos || []).filter(doMes).forEach((e, i) => {
    const [k, n] = String(e.atual || '').split('/').map(Number), id = `var-ext-${ym}-${i}`, pix = { pix: 'Pix — ', debito: 'Débito — ' }[e.metodo] || '';
    d.despesasVariaveis.push(novoItem(id, `${pix}${e.descricao}${n > 1 ? ` (${k}/${n})` : ''}`, e.categoria || 'Others', e.valor, e.dia, { ...(e.metodo ? { metodo: e.metodo } : {}), ...(n > 1 ? { parcelas: `${k}/${n} de ${brl(e.valor * n)}` } : {}), ...(e.feitoEm && ym === e.primeiraParcela ? { status: 'confirmado', confirmadoApp: e.feitoEm } : {}) }));
    const real = (d.parcelamentosExternos || []).find(x => x.item === e.item && x.descricao === e.descricao && x.primeiraParcela === e.primeiraParcela && x.valor === e.valor && !x.passou);
    if (real) Object.assign(semFeito(real), { passou: true, primeiraParcela: somaMeses(ym, 1), idCaixa: id, ...(n > 1 ? { atual: `${k + 1}/${n}` } : {}) });
  });
  if (d.parcelamentosExternos) d.parcelamentosExternos = d.parcelamentosExternos.map(x => semCampos(x, ['passou'])).filter(x => x.primeiraParcela <= x.ultimaParcela);
  const ir = irDoMes(old, ym);
  if (ir) d.despesasVariaveis.push(novoItem(`var-ir-${ym}`, 'IR — parcela', 'impostos', ir, diasDo(ym)));
  const paga = (old.obrigacoesCaixa || []).find(x => /fatura/i.test(x.descricao || '')), fatura = conhecidos.find(v => v.lista === 'obrigacoesCaixa' && v.id === paga?.id)?.valor ?? mes.itau;
  d.obrigacoesCaixa = fatura > 0 ? [novoItem(`pag-fatura-itau-${old.periodo}`, `Pagamento fatura Itaú — ciclo de ${nomeAntigo}`, 'cartao', fatura, old.calendario?.faturaCartao || 7, { nota: 'Total lançado no app: confira com a fatura do banco antes de pagar.' })] : [];

  // o que ficou sem acontecer passa como atrasado: não se repete e não some
  for (const { lista, it } of atrasados) {
    const destino = lista === 'despesasFixas' ? 'despesasVariaveis' : lista;
    const nome = tickerDividendo(it.descricao) ? `De ${nomeAntigo}: ${it.descricao[0].toLowerCase()}${it.descricao.slice(1)}` : `${it.descricao} (de ${nomeAntigo})`;
    (d[destino] ||= []).push({ ...semCampos(it, [...SO_DO_MES, 'valorBaseFuturo', 'valoresPagos', 'recorrenteApp']), id: `${it.id}-de-${old.periodo}`, descricao: / \(de [a-zç]+\)$/.test(it.descricao) ? it.descricao : nome, dia: 1, status: 'pendente', ...(lista === 'receitas' ? { categoria: 'extraordinaria' } : {}) });
  }

  d.entradasFuturasApp = (old.entradasFuturasApp || []).filter(x => x.mes > ym);
  d.valoresConhecidos = (old.valoresConhecidos || []).filter(v => v.mes > ym && (v.lista === 'obrigacoesCaixa' || acharItem(d, v.lista, v.id)));
  if (cartao(old)) d.faturaProximoCiclo = old.faturaProximoCiclo?.ciclo > ym ? old.faturaProximoCiclo : { ciclo: somaMeses(ym, 1), comprasNovas: [] };
  const l = cartao(d);
  if (l) l.lancamentosApp.push(...(cartao(old).lancamentosApp || []).filter(r => r.proximaFatura > ym));

  // contas de consumo: a média dos 3 últimos meses pagos, agora com o que fechou; é ela o previsto deste mês
  const cf = mediaDasContas(old, d);
  for (const it of cf.despesasFixas) if (it.valorBaseFuturo !== undefined && conhecido('despesasFixas', it.id) === undefined && !it.puladoApp) it.valor = it.valorBaseFuturo;
  const sobrou = mes.resultado.saldo;
  anotar(cf, hoje, `[app] ${nomeAntigo[0].toUpperCase()}${nomeAntigo.slice(1)} fechado e ${nomeDo(ym)} aberto pelo app: ${sobrou < 0 ? `faltaram ${brl(-sobrou)}` : `sobraram ${brl(sobrou)}`} no mês, ${brl(mes.caixaFinal)} na conta${atrasados.length ? `, ${atrasados.length} a acertar de ${nomeAntigo}` : ''}.`);
  cf.antesDeFechar = guardarAntes(antes, cf, [...foram]);
  return { cf, cart: cart && virarCarteira(cart, old.periodo, hoje) };
}
const semFeito = o => { delete o.feitoEm; return o; };

// A carteira: fecha o mês com o que ela já tem (o Claude faz a 360 depois), abre o seguinte e repete a previsão de
// dividendos do mês que fechou, até o Claude trazer os comunicados dos fundos (a conciliação põe no caixa sozinha).
function virarCarteira(carteira, periodo, hoje) {
  const h = carteira.historico_mensal?.[periodo], ym = somaMeses(periodo, 1);
  if (!h || Object.keys(carteira.historico_mensal).some(k => k > periodo)) return carteira;
  const c = structuredClone(carteira), mes = c.historico_mensal[periodo];
  if (mes.status === 'em_andamento') Object.assign(mes, { status: 'fechado', fechado_app: hoje, resultado_mercado: resultadoDoMes(c).mercado == null ? null : centavos(resultadoDoMes(c).mercado) });
  mesAberto(c, `${ym}-${pad(ym === hoje.slice(0, 7) ? Number(hoje.slice(8)) : diasDo(ym))}`);
  const pj = c.projecao_dividendos, ult = pj?.[periodo]?.ativos;
  if (ult && !pj[ym]) {
    const ativos = {};
    for (const [t, p] of Object.entries(ult)) {
      const cotas = c.custo_medio?.ativos?.[t]?.qtd ?? p.cotas, total = centavos(p.valor_cota && cotas ? p.valor_cota * cotas : p.total);
      if (total > 0) ativos[t] = { ...(cotas ? { cotas } : {}), ...(p.valor_cota ? { valor_cota: p.valor_cota } : {}), total, confirmado: false, pago: false, pagamento: `${pad(Math.min(diaPagamento(p.pagamento, periodo) || 15, 28))}/${ym.slice(5)}/${ym.slice(0, 4)}`, fonte: `estimado pelo app: repete ${nomeDo(periodo)}` };
    }
    pj[ym] = { status: 'previsto', atualizado_em: hoje, nota: `Estimado pelo app na virada do mês: repete ${nomeDo(periodo)}.`, ativos, total_projetado: soma(Object.values(ativos), a => a.total) };
  }
  return c;
}

// v15.3: as três versões que o envio junta (de onde partiu, a deste aparelho, a publicada) no mesmo mês. Quem ficou no
// mês anterior vira do mesmo jeito que o outro virou: no mesmo dia, com as mesmas contas dadas como feitas. Assim o que foi
// lançado no mês velho entra na fatura e nas contas certas do novo. null = não dá (o mês não foi virado pelo app).
export function noMesmoMes(versoes) {
  const ym = versoes.map(v => v.periodo).sort().at(-1), velho = somaMeses(ym, -1);
  if (versoes.every(v => v.periodo === ym)) return versoes;
  const ref = versoes.findLast(v => v.periodo === ym), fechado = (ref.mesesFechados || []).find(m => m.periodo === velho);
  if (!fechado?.fechadoApp || versoes.some(v => v.periodo < velho)) return null;
  const tem = (listas, id) => listas.some(l => Array.isArray(l) && l.some(x => x?.id === id));
  const foi = p => !tem(Object.values(ref), `${p.id}-de-${velho}`) && (tem(Object.values(fechado), p.id) || p.foi);
  return versoes.map(v => (v.periodo === ym ? v : virarMes(v, null, fechado.fechadoApp, pendentesDaVirada(v).filter(foi).map(p => `${p.lista}|${p.id}`)).cf));
}

// ---------- v15.5: fechar no último dia, reabrir, e lançar no mês que já fechou ----------
// O caixa leva junto o mês como estava antes de fechar (`antesDeFechar`: só os campos que a virada muda). Com ele dá para
// reabrir em qualquer aparelho, e um Pix de dezembro lançado depois entra em dezembro: o app lança no mês reaberto, vira de
// novo do mesmo jeito e leva só a diferença para o mês novo. Nenhum total é acertado à mão.
const DIAS_PARA_LANCAR = 5; // do mês novo; depois a cópia sai, e mês fechado se corrige pelo total (editarMesFechado)
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// o que é do mês vai sempre, mesmo igual no dia de fechar (os ajustes de dezembro e os de janeiro podem nascer vazios)
const DO_MES = [...LISTAS_CAIXA, 'caixaInicial', 'caixaInicialNota', 'patrimonio', 'entradasFuturasApp', 'parcelamentosExternos', 'valoresConhecidos', 'faturaProximoCiclo'];
const guardarAntes = (antes, cf, foram) => ({ periodo: antes.periodo, foram,
  dados: Object.fromEntries(Object.entries(antes).filter(([k, v]) => !['antesDeFechar', 'mesesFechados', 'atualizacoes'].includes(k) && (DO_MES.includes(k) || !igual(v, cf[k])))) });
// O mês que fechou e ainda aceita lançamento ('' = nenhum)
export const mesQueAceita = cf => (cf?.antesDeFechar?.periodo === somaMeses(cf?.periodo || '2000-01', -1) ? cf.antesDeFechar.periodo : '');
export function soltarAntes(cf, hoje) { if (cf.antesDeFechar && (!mesQueAceita(cf) || hoje > `${cf.periodo}-${pad(DIAS_PARA_LANCAR)}`)) delete cf.antesDeFechar; return cf; }

// O caixa e a carteira com o último mês aberto de novo. O que a virada não muda (análises, plano, orçamento) fica como está hoje.
export function mesReaberto(cf, cart) {
  const velho = mesQueAceita(cf);
  if (!velho) throw new Error('Esse mês já não dá para reabrir.');
  const d = structuredClone({ ...semCampos(cf, ['antesDeFechar', ...DO_MES]), ...cf.antesDeFechar.dados, mesesFechados: (cf.mesesFechados || []).filter(m => m.periodo < velho), atualizacoes: [] });
  if (!cart?.historico_mensal?.[velho] || !cart.historico_mensal[cf.periodo]) return { cf: d, cart };
  const c = structuredClone(cart);
  delete c.historico_mensal[cf.periodo];
  Object.assign(c.historico_mensal[velho], { status: 'em_andamento', resultado_mercado: null });
  delete c.historico_mensal[velho].fechado_app;
  return { cf: d, cart: c };
}

// Lança no mês que fechou. `lancar(cf, cart)` → { cf, cart } é o lançamento de sempre, feito no mês reaberto.
export function lancarNoFechado(cf, cart, lancar) {
  const em = cf.mesesFechados.at(-1).fechadoApp, { foram } = cf.antesDeFechar, aberto = mesReaberto(cf, cart);
  const com = lancar(structuredClone(aberto.cf), structuredClone(aberto.cart));
  const [A, B] = [virarMes(aberto.cf, aberto.cart, em, foram), virarMes(com.cf, com.cart, em, foram)];
  const juntar = (a, b, c, arq) => juntarTres(a, b, c, arq, () => 'outra', { somar: true }).dados;
  const novo = juntar(semCampos(A.cf, ['antesDeFechar']), semCampos(B.cf, ['antesDeFechar']), semCampos(cf, ['antesDeFechar']), 'caixa');
  // o que já foi pago ou recebido no mês novo fica com o valor de verdade
  for (const k of LISTAS_CAIXA) novo[k] = (novo[k] || []).map(x => (cf[k] || []).find(y => y.id === x.id && confirmado(y)) || x);
  // o histórico na ordem: a linha da virada com os números novos, e o lançamento no fim
  const linha = A.cf.atualizacoes.at(-1).acao;
  novo.atualizacoes = [...(cf.atualizacoes || []).map(a => (a.acao === linha ? { ...a, acao: B.cf.atualizacoes.at(-1).acao } : a)), ...(com.cf.atualizacoes || [])];
  novo.antesDeFechar = guardarAntes(com.cf, novo, foram);
  if (!cart || igual(A.cart, B.cart)) return { cf: novo, cart };
  const c = juntar(A.cart, B.cart, cart, 'carteira');
  for (const [k, h] of Object.entries(c.historico_mensal)) if (k >= aberto.cf.periodo) recalcular(h);
  // comprado nos dois meses: o preço médio é o custo de tudo dividido pelas cotas, não a soma das diferenças
  for (const [t, cm] of Object.entries(c.custo_medio?.ativos || {})) for (const k of ['pm', 'pm_prov']) {
    const [a, b, x] = [A.cart, B.cart, cart].map(z => z.custo_medio.ativos[t] || {});
    if (a[k] !== b[k] && a[k] !== x[k] && b[k] !== x[k] && cm.qtd > 0) cm[k] = centavos(((x[k] || 0) * (x.qtd || 0) + (b[k] || 0) * (b.qtd || 0) - (a[k] || 0) * (a.qtd || 0)) / cm.qtd);
  }
  return { cf: novo, cart: c };
}

// O que se perde ao reabrir: o que entrou ou mudou no mês novo depois de fechar (os dividendos previstos o app refaz)
export function mudouDepois(cf, cart) {
  const a = mesReaberto(cf, cart), v = virarMes(a.cf, a.cart, cf.mesesFechados.at(-1).fechadoApp, cf.antesDeFechar.foram), A = conciliar(v.cf, v.cart);
  const novos = (era, e, chave) => (e || []).filter(x => !(era || []).some(y => chave(y) === chave(x))).map(x => x.descricao || `${x.tipo} de ${x.ativo}`);
  const conta = x => JSON.stringify([x.id, x.valor, x.dia, x.status, x.descricao]), compra = x => JSON.stringify([x.data, x.descricao, x.valor, x.ativo]), futuro = x => JSON.stringify([x.descricao, x.valor, x.primeiraParcela || x.mes]);
  return [...new Set([...LISTAS_CAIXA.flatMap(k => novos(A.cf[k], (cf[k] || []).filter(x => x.id !== 'var-itau' && x.origem !== 'conciliacao'), conta)),
    ...['parcelamentosExternos', 'entradasFuturasApp'].flatMap(k => novos(A.cf[k], cf[k], futuro)), ...novos(cartao(A.cf)?.lancamentosApp, cartao(cf)?.lancamentosApp, compra), ...novos([], cart?.historico_mensal?.[cf.periodo]?.fluxos, compra)])];
}

// Vira um mês. Se passou mais de um, cada um tem a sua vez, porque cada um pode ter ficado com contas a conferir.
export function virarMes(dados, carteira, hoje, foram = pendentesDaVirada(dados).filter(p => p.foi).map(p => `${p.lista}|${p.id}`)) {
  if (!(hoje.slice(0, 7) > dados.periodo)) throw new Error('O mês já virou.');
  const r = virarUm(dados, carteira, hoje, new Set(foram)), it = cartao(r.cf);
  const ate = hoje.startsWith(r.cf.periodo) ? hoje : `${r.cf.periodo}-${diasDo(r.cf.periodo)}`;
  r.cf.ultimaAtualizacao = ate;
  if (it) it.atualizadoDia = Number(ate.slice(8));
  if (r.cart) copiarPatrimonio(r.cf, r.cart, hoje);
  return r;
}
