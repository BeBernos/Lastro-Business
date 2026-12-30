// Telas do app (Hoje, Mês, Patrimônio, Plano e o "Tudo do painel" de cada uma), montadas a partir do motor (resumo.js).
// Funções puras: recebem os números e devolvem HTML. Cada seção é isolada — se faltar algum
// dado nesta versão do painel, a seção simplesmente não aparece.

import { brl, brl0, colunas, compacto, esc, icTom, linhas, svgIcone } from './graficos.js';
import { contexto, mesDeHoje, proximasContas } from './resumo.js';
import { htmlComposicaoV10, numerosDoTopo } from './v10.js';
import { automaticosParados, htmlHojeV11, resumoHoje } from './hoje.js';
import { linhasDoPadrao, padroesDoMes } from './padroes.js';
import { maisCv, mostrarResumoNoHoje, ondeAplicar, planoSalario, resumoDoMes } from './v12.js';
import { treemap, acoesCv, areaCv, barrasAlvoCv, blocoCv, carrosselCv, CHECK, colunasCv, cartaoCv, codigoAtivo, diaCv, linhaCv, linkCv, listaCv, secaoCv, variacaoCv } from './carvao.js';


import { posicao, reserva } from './carteira.js';
import { adivinharCategoria, categoriaDoItem, iconeCategoria, nomeCategoria, nomeLoja } from './categorias.js';
import { listaAtivos, nomeAtivo, planoDoMes, resultadoDoMes } from './investimentos.js';
import { CATEGORIAS_RECEITA, hojeBrasil, LISTAS_CAIXA, tickerDividendo } from './lancamentos.js';
import { cobrancasEmDobro, textoDobro, composicaoFatura, dataDaCompra, quandoCompra, resumoSemana } from './extrato.js';
import { alocacaoVsAlvo } from './estrategia.js';
import { conferirNumeros } from './conferencia.js';
import { gatilhos, textoItem } from './ficha.js';
import { PROPOSITOS, TEMAS_360, VEREDITOS } from './parcial.js';
import { aLiquidar } from './liquidez.js';
import { ABAS_DETALHES, assuntosDetalhes, chaveDetalhes, htmlDetalhesDaAba } from './detalhes.js';

import { pendentesDaVirada } from './virada.js';
import { paraFazer } from './fazer.js';
import { cartaoDoMes, deOutros, limiteDoCartao, parecemDeOutros } from './cartao.js';
import { compraDaRecorrente, valorNoMes } from './fatura.js';
import { rentabilidadeVsCdi, agendaClaude, aportePlanejado, comeCotas, descasamento, livreDeVerdade, mesCurto, mesARevisar, orcamentoDoMes, progressoMetas, rendaPassiva, resumoMeses, revisaoDoMes, sobraComDestino } from './indicadores.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MES3 = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const pad = n => String(n).padStart(2, '0');
const maiuscula = s => s.charAt(0).toUpperCase() + s.slice(1);
// "Salário — 1ª parcela (adiantamento)" -> "Salário — 1ª parcela"
const nomeCurto = d => String(d).replace(/\s*\([^)]*\)/g, '').trim();

export const ABAS = [
  { id: 'inicio', nome: 'Início', icone: '<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>' },
  { id: 'mes', nome: 'Caixa', icone: '<path d="M5 7.5V6.5A2 2 0 0 1 7 4.5h10"/><rect x="3.5" y="7.5" width="17" height="12" rx="2.5"/><path d="M15.5 13.5h2"/>' },
  { id: 'cartao', nome: 'Cartão', icone: '<rect x="2.5" y="5.5" width="19" height="13" rx="3"/><path d="M2.5 10h19M6.5 15h4"/>' },
  { id: 'carteira', nome: 'Carteira', icone: '<path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5H12z"/><path d="M15 3.6a8.5 8.5 0 0 1 5.4 5.4H15z"/>' },
  { id: 'analises', nome: 'Análises', icone: '<path d="M12 3.5l2.3 5.2 5.2 2.3-5.2 2.3L12 18.5l-2.3-5.2L4.5 11l5.2-2.3z"/>' },
];

const ICONE_IDEIA = '<path d="M9 18h6M10 21h4M8 14.5a5.5 5.5 0 1 1 8 0c-.9.9-1.4 1.7-1.4 2.7H9.4c0-1-.5-1.8-1.4-2.7z"/>';
const svg = (d, cls = '') => svgIcone(d, cls);

const secao = fn => {
  try {
    return fn() || '';
  } catch (e) {
    console.warn('Seção do app indisponível:', e);
    return '';
  }
};
const linha = (rotulo, valor, cls = '') => `<li><span>${rotulo}</span><b class="${cls}">${valor}</b></li>`;
const chip = (tom, texto) => `<span class="chip tom-${tom}">${icTom(tom)}${texto}</span>`;

// v9.15: o gráfico conta o previsto; o destaque, só o confirmado. O que ficou para trás sem confirmar explica a diferença.
export function pendentesAteHoje(tl, diaHoje) {
  return tl.porDia.filter(p => p.dia <= diaHoje)
    .flatMap(p => p.eventos.filter(e => e.status !== 'confirmado' && Math.abs(e.valor) >= 0.5).map(e => ({ dia: p.dia, desc: e.desc, valor: e.valor })));
}

// ---------- Próximas faturas (v6.2): o que já está comprometido no cartão nos próximos meses ----------
// Vem do painel (compromissosFuturos): parcelas ativas em cada mês, assinaturas que se repetem e compras já feitas
// para a fatura seguinte (depois do fechamento, em faturaProximoCiclo). O gasto do dia a dia ainda vai somar.
// v9.30: o número da parcela num mês futuro (o painel manda o "atual" de hoje, que não muda de mês para mês)
export function parcelaNoMes(p, chave) {
  const [, tot] = String(p.atual || '').split('/').map(Number);
  return tot && p.ultimaParcela ? { num: tot - mesesEntre(chave, p.ultimaParcela), tot } : null;
}
const mesesEntre = (a, b) => { const [a1, m1] = a.split('-').map(Number), [a2, m2] = b.split('-').map(Number); return (a2 - a1) * 12 + (m2 - m1); };
// v9.5: Carteira › Ativos — cada investimento é uma linha tocável (abre o ativo: aporte, resgate, dividendo, valor).
// Substitui a tabela do painel (Ativo · valor · % · Δ), que só dava para ler.
// v9.9.8: variação = valor de agora × fechamento do mês anterior (o Bruno: "o bom é comparar com o fechamento do mês
// anterior"), sem os aportes e resgates do mês — senão um aporte pareceria alta e um resgate, queda.
export function baseMesAnterior(cart) {
  const pos = posicao(cart);
  const meses = Object.keys(cart.historico_mensal || {}).sort();
  const ant = meses[meses.indexOf(pos.mes) - 1];
  if (!ant) return null;
  const antes = Object.fromEntries(listaAtivos(cart, cart.historico_mensal[ant]).map(a => [a.chave, a.valor]));
  const fluxo = {};
  for (const f of pos.h.fluxos || []) if (f.ativo) fluxo[f.ativo] = (fluxo[f.ativo] || 0) + (f.tipo === 'resgate' ? -1 : 1) * (f.valor || 0);
  const totalAntes = Object.values(antes).reduce((t, v) => t + (v || 0), 0);
  return {
    mes: ant,
    var: (k, hoje) => (antes[k] > 0 ? (hoje - (fluxo[k] || 0)) / antes[k] - 1 : null),
    // total: aportes e resgates do mês inteiro (os sem ativo também)
    noMes: hoje => (totalAntes > 0 ? { valor: hoje - ((pos.h.aportes || 0) - (pos.h.resgates || 0)) - totalAntes, base: totalAntes } : null),
  };
}
// v12.9: o valor de um ativo que ficou para trás (mais de 7 dias antes do mais novo da carteira) sai com a data: "valor de 19/11"
export function valorVelho(cart, chave) {
  const hm = cart?.historico_mensal || {}, datas = hm[Object.keys(hm).sort().at(-1)]?.ativos_atualizado_em || {}, d = String(datas[chave] || '').slice(0, 10);
  const nova = Object.values(datas).map(x => String(x || '').slice(0, 10)).sort().at(-1);
  return d && nova && Date.parse(nova) - Date.parse(d) > 7 * 864e5 ? `valor de ${d.slice(8, 10)}/${d.slice(5, 7)}` : '';
}
export function variacaoAtivos(cart) {
  const base = baseMesAnterior(cart);
  const lista = listaAtivos(cart);
  const total = lista.reduce((t, a) => t + (a.valor || 0), 0) || 1;
  return lista.map(a => ({ ...a, pct: (a.valor || 0) / total, var: base ? base.var(a.chave, a.valor || 0) : null }));
}

function proximasFaturas({ cf }, dados, abertos = new Set(), gh = false) {
  if (!cf?.meses?.length) return '';
  const lista = (dados.despesasVariaveis || []).find(x => x.id === 'var-itau')?.parcelamentos || [];
  // v9.5: a parcela do agente abre o editor (o nome que o painel mostra é o começo do texto do parcelamento)
  const indiceDe = (nome, valor) => indiceParcelamento(lista, nome, valor);
  const fpc = dados.faturaProximoCiclo;
  const venc = (dados.obrigacoesCaixa || []).find(o => /fatura/i.test(`${o.id} ${o.descricao}`))?.dia;
  const itens = cf.meses.map(m => ({ rotulo: MES3[m.mes - 1], valor: m.total, dica: `${MES3[m.mes - 1]}/${String(m.ano).slice(2)}: ${brl(m.total)} já comprometidos` }));
  const primeiro = cf.meses[0];
  const meses = cf.meses.map((m, i) => {
    const chave = `fatura:${m.chave}`;
    const compras = fpc?.ciclo === m.chave ? fpc.comprasNovas || [] : [];
    const ultimo = new Date(m.ano, m.mes, 0).getDate();
    const pag = new Date(m.ano, m.mes, 1);
    const parcelas = [...m.ativas].map(p => {
      const ipD = indiceDe(p.nome, p.valor), orig = ipD >= 0 ? lista[ipD] : null;
      return { p, data: orig ? orig.dataCompra || dataDaCompra(orig.item, dados.periodo, orig.atual) : '' };
    }).sort((a, b) => (b.data || '').localeCompare(a.data || '') || b.p.valor - a.p.valor).map(({ p, data }) => {
      const { num, tot } = parcelaNoMes(p, m.chave) || {};
      const ultima = p.ultimaParcela === m.chave;
      const dentro = `<span>${esc(nomeCurto(p.nome))} ${num ? `<small class="suave">${num}/${tot}</small>` : ''}${data ? ` <small class="suave">compra ${esc(quandoCompra(data))}</small>` : ''}${ultima ? ' <small class="selo-ultima">última</small>' : ''}</span><b>${brl(p.valor)}</b>`;
      const ip = gh ? indiceDe(p.nome, p.valor) : -1;
      return { data, html: ip >= 0 ? `<li class="tocavel"><button type="button" class="linha-botao" data-parcelamento="${ip}">${dentro}</button></li>` : `<li>${dentro}</li>` };
    });
    // v11.12 (o Bruno: "como na planilha, da compra mais recente até as mais antigas"): compras e parcelas juntas, por data
    const itensMes = [...compras.map(c => ({ data: c.data || '', html: `<li><span class="com-ic">${iconeCategoria(c.cat, 'peq')}${esc(c.descricao)} <small class="suave">${esc(c.data.slice(8, 10))}/${esc(c.data.slice(5, 7))}</small></span><b>${brl(c.valor)}</b></li>` })), ...parcelas]
      .sort((a, b) => (b.data || '').localeCompare(a.data || ''));
    return `<details class="dobra fatura-mes" data-chave="${chave}"${abertos.has(chave) || i === 0 ? ' open' : ''}>
      <summary><div><h3>${maiuscula(MESES[m.mes - 1])}${m.ano !== primeiro.ano || i === 0 ? ` <small class="suave">${m.ano}</small>` : ''}</h3>
        <p class="cartao-sub">fecha ${ultimo}/${String(m.mes).padStart(2, '0')}${venc ? ` · vence ${venc}/${String(pag.getMonth() + 1).padStart(2, '0')}` : ''}</p></div><b class="fatura-total">${brl(m.total)}</b></summary>
      <ul class="linhas fatura-itens">
        ${itensMes.map(x => x.html).join('')}
      </ul>
      ${(cf.recorrentes || []).length ? `<details class="dobra recorrentes-mes"><summary><span>Recorrentes <small class="suave">${cf.recorrentes.length} · iguais todo mês</small></span><b>${brl(cf.recorrentes.reduce((t, r) => t + (r.media ?? r.valor ?? 0), 0))}</b></summary>
        <ul class="linhas fatura-itens">${[...cf.recorrentes].sort((a, b) => (b.dia || 0) - (a.dia || 0)).map(r => `<li><span>${esc(nomeCurto(r.cat || r.nome || 'Recorrente'))} <small class="suave">${r.dia ? `dia ${r.dia}` : ''}</small></span><b>${brl(r.media ?? r.valor ?? 0)}</b></li>`).join('')}</ul>
        <p class="nota">Para mudar ou cancelar: <b>Recorrentes no cartão</b>, logo abaixo.</p></details>` : ''}
      ${m.queEncerraram?.length ? `<p class="nota">${m.queEncerraram.length === 1 ? 'Uma parcela termina' : `${m.queEncerraram.length} parcelas terminam`} nesta fatura.</p>` : ''}
    </details>`;
  }).join('');
  return `<section class="cartao hero">
    <p class="rotulo">Próximas faturas · já comprometido</p>
    <p class="hero-valor">${brl(primeiro.total)}</p>
    <p class="hero-sub">na fatura de <b>${MESES[primeiro.mes - 1]}</b>: parcelas, assinaturas${fpc?.ciclo === primeiro.chave && fpc.comprasNovas?.length ? ' e compras já feitas' : ''}. O gasto do dia a dia ainda vai somar.</p>
    ${itens.length > 1 ? `<div class="hero-grafico">${colunas(itens, { altura: 150, rotularValores: [0, itens.length - 1] })}</div>` : ''}
  </section>
  <section class="cartao faturas-lista">${meses}</section>`;
}

// ---------- v7: Caixa › Contas — todas as contas do mês, editáveis no celular de quem publica ----------
const ROTULO_RECEITA = Object.fromEntries(CATEGORIAS_RECEITA);

function contasDoMes(dados, ctx, opcoes = {}, m = null) {
  const gh = !!opcoes.github;
  const linhas = [];
  const add = (lista, it, grupo, sinal) => linhas.push({ lista, it, grupo, sinal });
  (dados.receitas || []).forEach(it => add('receitas', it, tickerDividendo(it.descricao) ? 'inv' : 'entra', 1));
  (dados.despesasFixas || []).forEach(it => add('despesasFixas', it, 'sai', -1));
  // a fatura do cartão (var-itau) é paga no mês seguinte: fica na aba Cartão, não nas saídas deste mês
  (dados.despesasVariaveis || []).filter(it => it.id !== 'var-itau' && !it.cicloSeguinte).forEach(it => add('despesasVariaveis', it, 'sai', -1));
  (dados.obrigacoesCaixa || []).forEach(it => add('obrigacoesCaixa', it, 'sai', -1));
  (dados.resgates || []).forEach(it => add('resgates', it, 'inv', 1));
  (dados.ajustesCaixa || []).forEach(it => add('ajustesCaixa', it, it.categoria === 'investimento' ? 'inv' : it.valor >= 0 ? 'entra' : 'sai', Math.sign(it.valor) || 1));
  const conf = it => it.status === 'confirmado';
  const linhaConta = ({ lista, it, sinal }) => {
    const v = sinal * Math.abs(it.valor);
    const entrada = sinal > 0;
    const pulado = it.puladoApp === dados.periodo; // v9.8.2: fora só deste mês
    const estado = pulado ? 'fora deste mês · volta no próximo' : conf(it) ? (entrada ? 'recebido' : 'pago') : entrada ? 'a receber' : 'a pagar';
    // dividendo: o nome já diz ("Dividendo HGLG11"); código cru do agente ganha maiúscula
    const cat = lista === 'receitas' ? (tickerDividendo(it.descricao) ? '' : ROTULO_RECEITA[it.categoria] || (it.categoria ? it.categoria.charAt(0).toUpperCase() + it.categoria.slice(1) : ''))
      : it.ativo ? nomeAtivo(it.ativo) : it.categoria ? categoriaDoItem(it) : '';
    const dia = it.dia ? `<span class="conta-dia${it.dia === ctx.diaHoje && !ctx.mesPassou ? ' hoje' : ''}"><b>${pad(it.dia)}</b></span>` : '<span class="conta-dia"><b>—</b></span>';
    const dentro = `${dia}<span class="rec-nome">${esc(nomeCurto(it.descricao))}<small><span class="${conf(it) || pulado ? '' : 'pendente'}">${estado}</span>${cat ? ` · ${esc(cat)}` : ''}${it.origem === 'app' || it.editadoApp ? ' · app' : ''}</small></span><b class="${entrada ? 'bom' : ''}">${pulado ? `<s>${brl(sinal * (it.valorBase || 0))}</s>` : `${entrada ? '+' : ''}${brl(v)}`}</b>`;
    // v9.5: conta pendente ganha o "Paguei/Recebi" na própria linha (antes: abrir a conta para marcar)
    const pagar = gh && !pulado && !conf(it) && ['receitas', 'despesasFixas', 'despesasVariaveis', 'obrigacoesCaixa'].includes(lista)
      ? `<button type="button" class="conta-pagar" data-pagar="${esc(lista)}|${esc(it.id)}">${entrada ? 'Recebi' : 'Paguei'}</button>` : '';
    return gh ? `<li${pagar ? ' class="com-acao"' : ''}><button type="button" class="rec-linha" data-conta="${esc(lista)}|${esc(it.id)}">${dentro}</button>${pagar}</li>` : `<li class="rec-linha">${dentro}</li>`;
  };
  const bloco = (grupo, titulo, vazio) => {
    const l = linhas.filter(x => x.grupo === grupo).sort((a, b) => (a.it.dia ?? 99) - (b.it.dia ?? 99));
    if (!l.length && !gh) return '';
    const total = l.reduce((s, x) => s + x.sinal * Math.abs(x.it.valor), 0);
    const feito = l.filter(x => conf(x.it)).reduce((s, x) => s + x.sinal * Math.abs(x.it.valor), 0);
    const chave = `contas:${grupo}`;
    const aberto = (opcoes.abertos || new Set()).has(chave);
    const mostrar = aberto ? l : l.slice(0, 8);
    return `<section class="cartao">
      <div class="cartao-topo"><h2>${titulo}</h2><b class="${total > 0 ? 'bom' : ''}">${total > 0 ? '+' : ''}${brl(total)}</b></div>
      <p class="cartao-sub">${l.length ? `${l.length} ${l.length === 1 ? 'item' : 'itens'} · ${grupo === 'sai' ? 'já pago' : grupo === 'entra' ? 'já recebido' : 'já feito'} ${brl(Math.abs(feito))}` : vazio}</p>
      <ul class="recorrentes contas-mes">${mostrar.map(linhaConta).join('')}</ul>
      ${l.length > mostrar.length ? `<button type="button" class="link" data-abrir="${chave}">Ver todos (${l.length})</button>` : ''}
    </section>`;
  };
  // v7.7: Agenda e Contas mostram os mesmos itens — o que a agenda do painel tem e esta lista não tinha entra aqui
  const mostrados = new Set(linhas.map(x => x.it));
  const soAgenda = (m?.tl?.porDia || []).flatMap(p => p.eventos.map(e => ({ e, dia: p.dia, it: e.key ? dados[e.key]?.[e.idx] : null })))
    .filter(({ e, it }) => Math.abs(e.valor) >= 0.5 && !mostrados.has(it) && it?.id !== 'var-itau');
  const outros = soAgenda.length ? `<section class="cartao">
      <div class="cartao-topo"><h2>Outros itens da agenda</h2></div>
      <p class="cartao-sub">Aparecem na agenda do mês${soAgenda.some(x => !x.it || !LISTAS_CAIXA.includes(x.e.key)) ? '. Os sem botão o app calcula sozinho: para mudar, peça ao Claude' : ''}.</p>
      <ul class="recorrentes contas-mes">${soAgenda.map(({ e, dia, it }) => {
        const dentro = `<span class="conta-dia"><b>${pad(dia)}</b></span><span class="rec-nome">${esc(nomeCurto(e.desc))}<small>${it && LISTAS_CAIXA.includes(e.key) ? (e.status === 'confirmado' ? 'feito' : 'previsto') : 'calculado pelo app'}</small></span><b class="${e.valor > 0 ? 'bom' : ''}">${e.valor > 0 ? '+' : ''}${brl(e.valor)}</b>`;
        return gh && it && LISTAS_CAIXA.includes(e.key) ? `<li><button type="button" class="rec-linha" data-conta="${esc(e.key)}|${esc(it.id)}">${dentro}</button></li>` : `<li class="rec-linha">${dentro}</li>`;
      }).join('')}</ul>
    </section>` : '';
  return [botoesContas(ctx, gh, 'conta'), bloco('entra', 'Entradas', 'Nenhuma entrada.'), bloco('sai', 'Saídas', 'Nenhuma saída.'), bloco('inv', 'Investimentos e dividendos', 'Nenhum aporte, resgate ou dividendo este mês.'), outros].join('');
}
function botoesContas(ctx, gh, onde) {
  if (!gh) return '';
  // v8.5: na Agenda da interface nova, só os três botões, sem cartão nem texto
  if (onde === 'agenda-v8') return `<nav class="acoes-rapidas" aria-label="Adicionar ao mês">
      <button type="button" class="botao-sec" data-nova-conta="receita">+ Entrada</button>
      <button type="button" class="botao-sec" data-nova-conta="despesa">+ A pagar</button>
      <button type="button" class="botao-sec" data-investir="aporte">+ Investir</button>
    </nav>`;
  return `<section class="cartao contas-acoes">
      <div class="cartao-topo"><h2>${onde === 'agenda' ? 'Mudou alguma coisa?' : 'Contas do mês'}</h2></div>
      <p class="cartao-sub">${onde === 'agenda' ? 'Toque no nome de um item da agenda para editar valor, dia ou categoria, marcar como pago ou excluir.' : `Tudo o que entra e sai do caixa em ${MESES[ctx.mes - 1]}. Toque numa conta para editar, marcar como paga ou excluir.`}</p>
      <div class="modelo-botoes">
        <button type="button" class="botao-sec" data-nova-conta="receita">+ Entrada</button>
        <button type="button" class="botao-sec" data-nova-conta="despesa">+ A pagar</button>
        <button type="button" class="botao-sec" data-investir="aporte">+ Investir</button>
      </div>
    </section>`;
}


// ---------- as sub-abas de cada aba ----------
export const SUBABAS = {
  mes: [['geral', 'Visão geral'], ['agenda', 'Agenda'], ['contas', 'Contas'], ['meses', '12 meses']],
  cartao: [['fatura', 'Fatura'], ['gastos', 'Gastos'], ['parcelas', 'Parcelas']],
  carteira: [['visao', 'Visão'], ['aloc', 'Alocação'], ['ativos', 'Ativos'], ['renda', 'Renda'], ['futuro', 'Evolução']],
  analises: [['saude', 'Saúde'], ['mercado', 'Mercado'], ['historico', 'Histórico'], ['conferir', 'Conferir']],
};


export function subPadrao(aba) {
  return SUBABAS[aba]?.[0][0] || '';
}

// ---------- carteira ----------
const rotuloMes = chave => {
  const [a, mm] = chave.split('-').map(Number);
  return { curto: MES3[mm - 1], longo: `${maiuscula(MESES[mm - 1])}/${String(a).slice(2)}` };
};
const valorMes = h => h.patrimonio_total ?? h.patrimonio_parcial
  ?? Object.values(h.composicao || {}).reduce((s, c) => s + (c.valor || 0), 0);

// Texto do agente com negrito: escapa tudo e devolve só o <b>
const comNegrito = t => esc(String(t || '')).replace(/&lt;(\/?)b&gt;/g, '<$1b>');
const sinal = v => (typeof v === 'number' ? `${v > 0 ? '+' : ''}${v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%` : '—');

// v10.0 (o Bruno: "o roteiro está muito confuso — tem que ficar claro o que eu tenho que fazer"): o que falta, agrupado
// pelo dia (com quanto falta para ele), cada passo com o valor e o "Feito"; os feitos numa linha só que abre.
export function roteiroCv(cart, podeMarcar = false, hoje = hojeBrasil()) {
  const pa = cart.plano_acao;
  if (!pa?.passos?.length) return null;
  const ok = p => /conclu|decidid|cancel/i.test(p.status || '');
  const abertos = pa.passos.filter(p => !ok(p)), prontos = pa.passos.filter(ok);
  const dias = d => Math.round((Date.parse(`${d}T12:00:00`) - Date.parse(`${hoje}T12:00:00`)) / 864e5);
  const quando = d => {
    if (!/^\d{4}-\d{2}-\d{2}/.test(d || '')) return 'Sem data';
    const n = dias(d.slice(0, 10)), dm = `${d.slice(8, 10)}/${d.slice(5, 7)}`;
    const sem = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][new Date(`${d.slice(0, 10)}T12:00:00`).getDay()];
    return `${sem}, ${dm} · ${n < 0 ? `atrasado ${-n} ${-n === 1 ? 'dia' : 'dias'}` : n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `daqui a ${n} dias`}`;
  };
  const grupos = [...new Set(abertos.map(p => String(p.quando || '').slice(0, 10)))].sort((a, b) => (a || '9').localeCompare(b || '9'));
  const linha = p => linhaCv({
    icone: `<span class="passo-n-cv">${esc(p.n)}</span>`, titulo: String(p.titulo || '').replace(/^(seg|ter|qua|qui|sex|s[áa]b|dom)\w*\s+\d{1,2}\/\d{1,2}:\s*/i, ''),
    sub: `${p.nota ? `<span class="passo-nota-cv">${comNegrito(p.nota)}</span>` : ''}${podeMarcar ? `<button type="button" class="link-cv suave" data-passo="${esc(p.n)}" data-como="cancelar">Não vou fazer</button>` : ''}`,
    valor: Number(p.valor) > 0 ? esc(brl(p.valor)) : '',
    acao: podeMarcar ? { rotulo: 'Feito', attr: `data-passo="${esc(p.n)}"`, icone: CHECK } : null,
  });
  return `<p class="cv-resumo"><b>${abertos.length ? `${abertos.length} a fazer` : 'Tudo feito'}</b> · ${prontos.length} ${prontos.length === 1 ? 'feito' : 'feitos'}${pa.atualizado_em ? ` · plano de ${esc(pa.atualizado_em.slice(8, 10))}/${esc(pa.atualizado_em.slice(5, 7))}` : ''}</p>
    <i class="cv-barra"><i style="width:${Math.round((prontos.length / pa.passos.length) * 100)}%"></i></i>
    ${grupos.map(g => `<p class="passo-dia-cv${g && dias(g) < 0 ? ' cai' : ''}">${esc(quando(g))}</p>${listaCv(abertos.filter(p => String(p.quando || '').slice(0, 10) === g).map(linha))}`).join('')}
    ${prontos.length ? `<details class="feitos-cv"><summary>${prontos.length} ${prontos.length === 1 ? 'passo feito ou descartado' : 'passos feitos ou descartados'}</summary>${listaCv(prontos.map(p => linhaCv({ icone: `<span class="passo-n-cv feito">${/conclu/i.test(p.status || '') ? '✓' : '–'}</span>`, titulo: p.titulo, sub: esc(String(p.status || '').toLowerCase()), valor: Number(p.valor) > 0 ? esc(brl(p.valor)) : '' })))}</details>` : ''}`;
}


// ---------- estimativa "Hoje" (cotações ao vivo; cotacoes.js) ----------
// Só aparece com cotação para pelo menos metade da carteira; o valor oficial continua sendo o do agente.
const COBERTURA_MINIMA = 0.5;
const ddmm = iso => String(iso).slice(0, 10).split('-').reverse().slice(0, 2).join('/');
const pctSinal = v => `${v < 0 ? '−' : '+'}${Math.abs(v * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const brlSinal = v => `${v < 0 ? '−' : '+'}${brl0(Math.abs(v))}`;
const horaCotacao = iso => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const o = { timeZone: 'America/Sao_Paulo' };
  return `${d.toLocaleDateString('pt-BR', { ...o, day: '2-digit', month: '2-digit' })} às ${d.toLocaleTimeString('pt-BR', { ...o, hour: '2-digit', minute: '2-digit' })}`;
};
export const estimativaValida = est => !!est && est.cobertura >= COBERTURA_MINIMA;

// v11.6: a estimativa no Patrimônio — uma linha (valor de hoje e a variação) que abre a gaveta com o ativo por ativo. Só
// num dia depois da posição gravada (no mesmo dia são dois números quase iguais) e com cotação para metade da carteira.
function estimativaCv(est, o, cart, modelos) {
  if (String(posicao(cart).data).slice(0, 10) >= (o.hoje || hojeBrasil())) return '';
  if (!estimativaValida(est)) return est?.faltaChaveB3 && o.github ? blocoCv('<p class="cv-nota">Para ver o valor de hoje pelas cotações, falta a chave gratuita da brapi no Cloudflare (passo a passo no README).</p>') : '';
  const base = baseMesAnterior(cart), noMes = base?.noMes(est.total);
  const v = noMes ? noMes.valor : est.variacao, ref = noMes ? noMes.base : est.oficial;
  const varItem = i => (base ? base.var(i.chave, i.hoje) : i.variacao);
  const parcial = est.cobertura < 0.995 ? ` ${Math.round(est.cobertura * 100)}% da carteira tem cotação; o resto fica no valor oficial.` : '';
  modelos.push(detalheCv('det-estimativa', 'Quanto vale hoje', `<p class="cv-resumo"><b>${esc(brl(est.total))}</b> pelas cotações de ${esc(horaCotacao(est.cotadoEm))}</p>
    ${linhasDet(est.itens.map(i => [i.nome, esc(brl0(i.hoje)), `${esc(i.fonte)} · ${varItem(i) == null ? '—' : pctSinal(varItem(i))}`]))}
    <p class="cv-texto">Conta do app: valor oficial × variação de cada ativo desde ${ddmm(est.ref)}.${base ? ` As porcentagens comparam com o fechamento de ${mesCurto(base.mes)}, sem os aportes e resgates do mês.` : ''} B3 com até 30 min de atraso.${parcial} É uma estimativa — o número oficial é o do gestor de carteira.</p>`));
  return blocoCv(listaCv([linhaCv({ titulo: 'Hoje, pelas cotações', sub: 'estimativa · toque para ver ativo por ativo', valor: `≈ ${esc(brl(est.total))}`,
    valorSub: `<span class="${v < 0 ? 'cai' : 'sobe'}">${esc(brlSinal(v))} (${pctSinal(ref ? v / ref : 0)}) ${noMes ? 'no mês' : `desde ${ddmm(est.ref)}`}</span>`, attr: 'data-detalhe="det-estimativa"' })]));
}

function semCarteira(opcoes) {
  return `<section class="cartao dica-agente">
    <div class="cartao-topo"><h2>Carteira</h2></div>
    <p class="cartao-sub">${opcoes.github
      ? 'Importe o painel da carteira (gerado pelo gestor de carteira no Claude) por <b>Compartilhar → Lastro</b>, ou pelo menu. Ele é publicado para a família junto com o caixa.'
      : 'A carteira ainda não foi publicada. Por enquanto aparecem aqui os números de patrimônio que vêm do painel do caixa.'}</p>
    ${opcoes.github ? '<button type="button" class="botao-sec" data-importar-carteira>Importar a carteira</button>' : ''}
  </section>`;
}

// v8.1: quanto do patrimônio investido tem exposição ao dólar e a meta (que o Claude revisa no modo PLANO)
const pct1 = v => `${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
// ---------- v8.8: orçamento, renda passiva, dólar mês a mês, assinaturas, metas, imposto de renda ----------
const pctBr = v => `${(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;

// ---------- conferência cruzada (caixa × carteira) ----------
const pp = v => `${(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
function itensConferencia(m, dados, cart, ctx) {
  const itens = [];
  const p = posicao(cart);
  const tenta = fn => { try { const i = fn(); if (i) itens.push(i); } catch (e) { console.warn('Conferência:', e); } };
  // 0. v9.0: o que o app igualou sozinho (receitas com origem "conciliacao")
  tenta(() => {
    const feitos = (dados.receitas || []).filter(r => r.origem === 'conciliacao');
    if (!feitos.length) return null;
    return { tom: 'bom', titulo: `Conciliado pelo app · ${feitos.length} ${feitos.length === 1 ? 'item' : 'itens'}`, texto: `Os dividendos previstos na carteira entraram na agenda do caixa: ${feitos.map(r => `${esc(r.descricao.replace(/^Dividendo\s+/i, ''))} ${brl(r.valor)} (dia ${r.dia})`).join(', ')}.` };
  });
  // 1. a cópia do patrimônio no cashflow × a carteira
  tenta(() => {
    const copia = Object.values(dados.patrimonio || {}).reduce((s, v) => s + (Number(v) || 0), 0);
    if (!copia) return null;
    return Math.abs(copia - p.total) < 1
      ? { tom: 'bom', titulo: 'Patrimônio igual nos dois painéis', texto: `${brl(p.total)} no caixa e na carteira.` }
      : { tom: 'atencao', titulo: 'Patrimônio diferente entre caixa e carteira', texto: `O caixa registra ${brl(copia)}; a carteira, ${brl(p.total)} (diferença ${brl(copia - p.total)}). A carteira (posição de ${p.data.split('-').reverse().slice(0, 2).join('/')}) é a certa: copie para o caixa.<button type="button" class="botao-sec pn-botao so-quem-publica" data-igualar-patrimonio>Copiar o patrimônio da carteira para o caixa</button>` };
  });
  // 2. datas das duas atualizações
  tenta(() => {
    const dias = Math.round((new Date(dados.ultimaAtualizacao) - new Date(p.data)) / 86400000);
    if (Math.abs(dias) <= 7) return null;
    return { tom: 'atencao', titulo: dias > 0 ? 'Carteira desatualizada em relação ao caixa' : 'Caixa desatualizado em relação à carteira', texto: `${Math.abs(dias)} dias de diferença entre as duas atualizações.` };
  });
  // 3. dividendos do mês: o recebido no caixa × o registrado na carteira; o que ainda não caiu, previsto × agenda
  tenta(() => {
    const prev = cart.projecao_dividendos?.[dados.periodo]?.ativos || {};
    const det = cart.historico_mensal?.[dados.periodo]?.dividendos_detalhe || {};
    const rec = {}, aReceber = {};
    for (const r of dados.receitas || []) {
      const t = tickerDividendo(r.descricao);
      if (!t) continue;
      const alvo = r.status === 'confirmado' ? rec : aReceber;
      alvo[t] = (alvo[t] || 0) + (r.valor || 0);
    }
    const tickers = [...new Set([...Object.keys(prev), ...Object.keys(det), ...Object.keys(rec), ...Object.keys(aReceber)])];
    if (!tickers.length) return null;
    const faltam = [], diferentes = [];
    for (const t of tickers) {
      const T = t.toUpperCase();
      if (rec[t] || det[t]) {
        if (Math.abs((rec[t] || 0) - (det[t] || 0)) > 0.05) diferentes.push(`${T} (caixa ${brl(rec[t] || 0)} × carteira ${brl(det[t] || 0)})`);
      } else if (prev[t] && !prev[t].pago) {
        const v = prev[t].total ?? prev[t].valor ?? 0;
        if (!(t in aReceber)) faltam.push(T);
        else if (Math.abs(aReceber[t] - v) > 0.05) diferentes.push(`${T} previsto (caixa ${brl(aReceber[t])} × carteira ${brl(v)})`);
      }
    }
    const recebido = Object.values(rec).reduce((a, b) => a + b, 0);
    const previsto = Object.values(aReceber).reduce((a, b) => a + b, 0);
    if (!faltam.length && !diferentes.length) return { tom: 'bom', titulo: 'Dividendos do mês batem', texto: `${brl(recebido)} recebidos${previsto ? ` e ${brl(previsto)} a receber` : ''}, iguais na carteira e no caixa.` };
    return { tom: 'atencao', titulo: 'Dividendos diferentes entre carteira e caixa', texto: [faltam.length ? `Previstos na carteira e fora da agenda do caixa: ${faltam.join(', ')}.` : '', diferentes.length ? `Valores diferentes: ${diferentes.join('; ')}.` : ''].join(' ') };
  });
  // 4. resgates para o caixa no mês
  tenta(() => {
    const doCaixa = (dados.resgates || []).reduce((s, r) => s + (Number(r.valor) || 0), 0);
    const h = cart.historico_mensal?.[dados.periodo];
    if (!h) return null;
    // resgates lançados pelo app vão sempre para o caixa (idCaixa), qualquer que seja o motivo
    const daCarteira = (h.fluxos || []).filter(f => f.tipo === 'resgate' && (f.idCaixa || /caixa/i.test(f.motivo || f.destino || ''))).reduce((s, f) => s + (f.valor || 0), 0);
    if (Math.abs(doCaixa - daCarteira) < 1) return null;
    return { tom: 'atencao', titulo: 'Resgates diferentes entre carteira e caixa', texto: `Caixa: ${brl(doCaixa)} · carteira: ${brl(daCarteira)} resgatados para o caixa em ${MESES[ctx.mes - 1]}.` };
  });
  // 5. premissa de rendimento das projeções
  tenta(() => {
    const mensal = m.plp?.TAXA_MENSAL;
    const anual = cart.projecao_aposentadoria?.taxa_retorno_anual;
    if (!mensal || !anual) return null;
    const doCaixa = (1 + mensal) ** 12 - 1;
    if (Math.abs(doCaixa - anual) < 0.005) return { tom: 'bom', titulo: 'Mesma premissa de rendimento', texto: `${pp(anual)} ao ano nas duas projeções.` };
    return { tom: 'atencao', titulo: 'Projeções com premissas diferentes', texto: `O caixa projeta o patrimônio com ${pp(doCaixa)} ao ano; a carteira usa ${pp(anual)} ao ano${cart.projecao_aposentadoria.taxa_e_nominal ? ' (nominal)' : ''}. A premissa da carteira é a que vale — peça ao Agente Financeiro para usá-la.` };
  });
  // 6. risco de resgate: o pior dia do caixa daqui para a frente × a reserva de emergência
  tenta(() => {
    const novo = mesDeHoje(m, ctx), futuro = (novo || m.tl).porDia.filter(d => d.dia >= (novo?.dia || ctx.diaHoje));
    if (!futuro.length) return null;
    const pior = futuro.reduce((a, b) => (b.saldo < a.saldo ? b : a));
    const r = reserva(cart);
    if (pior.saldo >= 0) return { tom: 'bom', titulo: 'Sem risco de resgate neste mês', texto: `O caixa não fica negativo até o fim do mês (mínimo ${brl0(pior.saldo)} no dia ${pior.dia}).` };
    const falta = -pior.saldo;
    const ordem = textoItem((cart.estrategia?.prioridade_resgate || [])[0]); // o Claude grava texto ou { ativo, nome }
    if (!r) return { tom: 'atencao', titulo: 'Caixa negativo no mês', texto: `Faltam ${brl0(falta)} no pior dia (${pior.dia}).` };
    return r.atual >= falta
      ? { tom: 'atencao', titulo: 'Caixa negativo, mas a reserva cobre', texto: `No pior dia (${pior.dia}) faltam ${brl0(falta)}; a reserva de emergência tem ${brl0(r.atual)}. Se precisar sacar, a ordem começa por ${esc(ordem || 'a reserva')}. Veja se o próprio caixa se recupera antes (carência do limite).` }
      : { tom: 'ruim', titulo: 'Caixa negativo além da reserva', texto: `No pior dia (${pior.dia}) faltam ${brl0(falta)}, mais que a reserva de emergência (${brl0(r.atual)}).` };
  });
  // 6. v8.1: plano de aportes do mês (carteira) × o que foi feito, e se cabe no que sobra no caixa (capacidadeAporte)
  tenta(() => {
    const pl = planoDoMes(cart, dados.periodo);
    if (!pl) return null;
    const falta = pl.itens.filter(i => i.feito < i.planejado - 0.5);
    if (!falta.length) return { tom: 'bom', titulo: 'Plano de aportes do mês feito', texto: `${brl0(pl.planejado)} aportados como planejado (${pl.itens.map(i => i.nome).join(', ')}).` };
    const lista = falta.map(i => `${esc(i.nome)} ${brl0(i.planejado - i.feito)}`).join(', ');
    return ctx.mesPassou || ctx.diaHoje >= 25
      ? { tom: 'atencao', titulo: 'Falta aportar parte do plano do mês', texto: `Ainda faltam ${lista}. Lance em + → Investir quando aportar, ou ajuste o plano no modo PLANO com o Claude.` }
      : { tom: 'info', titulo: 'Plano de aportes do mês', texto: `${brl0(pl.feito)} de ${brl0(pl.planejado)} feitos. Faltam ${lista}.` };
  });
  tenta(() => {
    const pl = planoDoMes(cart, dados.periodo);
    const cap = (dados.capacidadeAporte?.meses || []).find(x => x.mes === dados.periodo);
    if (!pl || !cap || typeof cap.sobraSegura !== 'number') return null;
    return pl.planejado > cap.sobraSegura + 0.5
      ? { tom: 'ruim', titulo: 'Plano de aportes maior do que sobra no caixa', texto: `A carteira planeja ${brl0(pl.planejado)} neste mês; o caixa diz que sobram ${brl0(cap.sobraSegura)} sem mexer na reserva. Revise no modo PLANO.` }
      : { tom: 'bom', titulo: 'Plano de aportes cabe no caixa', texto: `${brl0(pl.planejado)} planejados; sobram ${brl0(cap.sobraSegura)} no mês sem mexer na reserva.` };
  });
  // v9.9.12 (auditoria): investimento que caiu muito no mês sem resgate registrado — foi o caso do Itaú Index Gold em
  // nov/2026 (resgate feito no banco e não lançado: o mês parecia ter perdido o valor inteiro)
  tenta(() => {
    const base = baseMesAnterior(cart);
    const caiu = base ? listaAtivos(cart, cart.historico_mensal[base.mes]).filter(a => a.valor >= 300).map(a => ({ ...a, hoje: listaAtivos(cart).find(x => x.chave === a.chave)?.valor || 0 })).filter(a => base.var(a.chave, a.hoje) <= -0.3) : [];
    if (!caiu.length) return null;
    return { tom: 'ruim', titulo: `${caiu.map(a => a.nome).join(', ')}: caiu sem resgate registrado`, texto: `${caiu.map(a => `${esc(a.nome)} tinha ${brl(a.valor)} no fechamento e agora tem ${brl(a.hoje)}`).join('; ')}. Se você resgatou, lance o resgate (+ → Investir → Resgate): o app registra a saída sem descontar de novo, e o mês deixa de mostrar essa queda como perda.` };
  });
  // v12.8: as contas do próprio app, refeitas por outro caminho (conferencia.js)
  const naoBate = conferirNumeros(m, dados, cart, ctx);
  itens.push(...(naoBate.length ? naoBate.map(x => ({ ...x, tom: 'ruim' })) : [{ tom: 'bom', titulo: 'As contas do app fecham', texto: 'Fatura, salário da projeção, classes da carteira e sobra para aplicar, refeitos por outro caminho.' }]));
  return itens;
}


// v9.17: o Claude deixou o fechamento pronto pelo conector (rascunho); nada foi para a família até o Bruno aplicar.
// Depois de aplicar, o mesmo lugar mostra "Fechamento aplicado · Desfazer" por 2 dias (`aplicado` = IDB antesDoFechamento).
// v14.0: quem troca o mês é o app; o rascunho é quase sempre um ajuste. Só é "fechamento" se o caixa dele trocar de mês.
const ehFechamento = x => { const p = x?.conferencia?.periodo; return !!p && p[0] !== p[1]; };
export const soAjuste = rascunhos => !Object.values(rascunhos || {}).some(ehFechamento);
export const nomeRascunho = rascunhos => (soAjuste(rascunhos) ? 'Mudanças do Claude prontas' : 'Fechamento pronto');
export function fechamentoPronto(rascunhos, aplicado = null) {
  const r = rascunhos || {};
  const partes = [['carteira', 'Carteira'], ['caixa', 'Caixa']].filter(([k]) => r[k]);
  if (!partes.length) {
    if (!aplicado?.em || Date.now() - Date.parse(aplicado.em) > 2 * 864e5) return '';
    return `<section class="cartao fech-pronto"><div class="cartao-topo"><h2>Fechamento aplicado</h2>
      <button type="button" class="link" data-fech-desfazer>Desfazer</button></div>
      <p class="cartao-sub">Já foi para a família. Desfazer volta o caixa e a carteira a como estavam antes.</p></section>`;
  }
  const det = (k, c = {}) => (k === 'caixa'
    ? `${c.periodo?.[0] ? mesCurto(c.periodo[0]) : '?'} → ${c.periodo?.[1] ? mesCurto(c.periodo[1]) : '?'} · meses fechados ${(c.mesesFechados || []).join(' → ')}`
    : `${c.mes?.[1] ? mesCurto(c.mes[1]) : ''} · patrimônio ${brl0(c.patrimonio?.[0] || 0)} → ${brl0(c.patrimonio?.[1] || 0)}`);
  return `<section class="cartao fech-pronto">
    <div class="cartao-topo"><h2>${nomeRascunho(r)}</h2></div>
    <p class="cartao-sub">O Claude deixou ${partes.length === 2 ? 'a carteira e o caixa' : partes[0][0] === 'caixa' ? 'o caixa' : 'a carteira'} prontos. Nada foi para a família ainda.</p>
    <ul class="linhas">${partes.map(([k, nome]) => linha(`${nome} <small class="suave">${esc(det(k, r[k].conferencia))}</small>`, '')).join('')}</ul>
    <button type="button" class="btn prim" data-fech-pronto>Ver e aplicar</button>
  </section>`;
}

// v9.16: resumo da semana — cartão no topo do Início aos domingos; nos outros dias, menu ⋮ → Resumo da semana
export const ehDomingo = iso => !!iso && new Date(`${iso}T12:00:00Z`).getUTCDay() === 0;
export function resumoSemanaHtml(m, dados, cart, ctx, opcoes = {}) {
  const hoje = opcoes.hoje || hojeBrasil();
  const r = resumoSemana(dados, hoje, proximasContas(m, dados));
  const dm = iso => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
  const dif = r.anterior ? r.total - r.anterior.total : null;
  const comp = dif == null ? '' : Math.abs(dif) < 1 ? chip('bom', 'Igual à semana anterior')
    : chip(dif < 0 ? 'bom' : 'atencao', `${brl0(Math.abs(dif))} ${dif < 0 ? 'a menos' : 'a mais'} que a semana anterior`);
  const { c } = m;
  const falta = ctx.dias - ctx.diaHoje, porDia = falta > 0 ? c.saldo / falta : c.saldo;
  const ritmo = c.taxaAtualLivre || 0;
  const mes = ctx.mesPassou ? '' : c.saldo <= 0 ? chip('ruim', 'O mês já passou do que dava para gastar')
    : ritmo > porDia ? chip('atencao', `Ritmo acima do que cabe: ${brl0(ritmo)} por dia no cartão, cabem ${brl0(porDia)}`)
      : chip('bom', `No ritmo: ainda dá para gastar ${brl0(c.saldo)} até o fim do mês (${brl0(porDia)} por dia)`);
  let aporte = '';
  try {
    const a = cart && aportePlanejado(m, dados, cart, ctx);
    if (a) aporte = linha(`Aporte do mês · ${a.dia ? (a.dia <= ctx.diaHoje ? 'já dá para fazer' : `a partir do dia ${a.dia}`) : a.cabe > 0 ? `cabem ${brl0(a.cabe)}` : 'não cabe neste mês'}`, brl0(a.valor));
  } catch { /* sem plano */ }
  const p = r.proximos;
  return `<section class="cartao resumo-semana">
    <div class="cartao-topo"><h2>Resumo da semana</h2><span class="meta">${dm(r.inicio)} a ${dm(r.fim)}</span></div>
    <p class="rs-total"><b>${brl(r.total)}</b> ${r.n ? `no dia a dia: ${r.n} ${r.n === 1 ? 'gasto' : 'gastos'} no cartão e no Pix` : 'sem gastos do dia a dia lançados'}</p>
    ${r.fixas.n ? `<ul class="linhas">${linha(`Contas fixas pagas <small class="suave">${r.fixas.n}</small>`, brl0(r.fixas.total))}</ul>` : ''}
    ${r.parcial ? '<p class="nota">Desde o dia 1: o começo da semana ficou no mês passado.</p>' : ''}
    <div class="chips">${comp}${mes}</div>
    ${r.categorias.length ? `<p class="rotulo espaco">Para onde foi</p><ul class="linhas">${r.categorias.map(x => linha(esc(x.nome), brl0(x.total))).join('')}</ul>` : ''}
    ${r.maiores.length ? `<p class="rotulo espaco">Maiores gastos</p><ul class="linhas">${r.maiores.map(x => linha(`${esc(nomeCurto(x.descricao))} <small class="suave">${dm(x.data)}</small>`, brl0(x.valor))).join('')}</ul>` : ''}
    <p class="rotulo espaco">Próximos 7 dias${p.ateFimDoMes ? ' (até o fim do mês)' : ''}</p>
    ${p.itens.length ? `<ul class="linhas">${p.itens.slice(0, 5).map(x => linha(`${esc(nomeCurto(x.desc))} <small class="suave">${dm(x.data)}</small>`, `${x.valor > 0 ? '+' : '−'}${brl0(Math.abs(x.valor))}`)).join('')}</ul>
      <p class="meta">${p.saem ? `Saem ${brl0(p.saem)}` : ''}${p.saem && p.entram ? ' · ' : ''}${p.entram ? `entram ${brl0(p.entram)}` : ''}${p.itens.length > 5 ? ` · +${p.itens.length - 5} na agenda` : ''}</p>`
      : '<p class="meta">Nenhuma conta a pagar ou salário a receber.</p>'}
    ${aporte ? `<ul class="linhas">${aporte}</ul>` : ''}
  </section>`;
}

// O Hoje: as linhas de sempre (linhasDoHoje) mais o fechamento pronto, o mês novo para abrir e o resumo da semana (domingo)
function hojeV10(m, dados, cart, ctx, opcoes) {
  const extras = [];
  if (opcoes.github && opcoes.rascunhos && Object.keys(opcoes.rascunhos).length) extras.push({ tom: 'atencao', texto: `${nomeRascunho(opcoes.rascunhos)}: ver e aplicar`, attr: 'data-fech-pronto' });
  // v14.0: o app vira o mês (sozinho, se nada ficou aberto); o Claude revisa depois
  const n = ctx.mesPassou ? pendentesDaVirada(dados).length : 0, revisar = ctx.mesPassou ? null : mesARevisar(dados);
  if (opcoes.github && ctx.mesPassou) extras.push({ tom: 'atencao', texto: `Abrir ${MESES[ctx.mes % 12]}`, sub: n ? `falta conferir ${n} ${n === 1 ? 'conta' : 'contas'} de ${MESES[ctx.mes - 1]}` : `${MESES[ctx.mes - 1]} está pronto para fechar`, attr: 'data-virar-mes' });
  if (opcoes.github && revisar) extras.push({ tom: 'atencao', texto: `Levar ${MESES[Number(revisar.periodo.slice(5)) - 1]} para o Claude revisar`, sub: 'o app fechou o mês; falta a análise', attr: 'data-levar-claude' });
  if (ehDomingo(opcoes.hoje) && !ctx.mesPassou) extras.push({ tom: 'info', texto: 'Resumo da semana', attr: 'data-semana' });
  // v11.11 (H3): o Itaú ou a Binance parados há mais de 3 dias (os automáticos ficaram 11 dias parados sem aviso)
  try { for (const a of automaticosParados(cart, opcoes.hoje || hojeBrasil(), opcoes.ligados || {})) extras.push({ tom: 'atencao', texto: a.texto, sub: a.sub, attr: opcoes.github ? 'data-investir="valores"' : 'data-aba="carteira"' }); } catch { /* sem carteira */ }
  let linhas = [];
  try { linhas = linhasDoHoje(m, dados, cart, ctx, opcoes); } catch { /* sem linhas */ }
  // v11.0: o Hoje é um briefing (o número de cima é o "Livre de verdade")
  try {
    const r = resumoHoje(m, dados, cart, ctx, { linhas, extras, hoje: opcoes.hoje || hojeBrasil(), github: !!opcoes.github });
    // v12.0: a meta do salário (Mais) e, no começo do mês, o resumo do mês que acabou
    let salario = null, resumoMes = null;
    try { salario = ctx.mesPassou ? null : planoSalario(m, dados); } catch { /* sem motor */ }
    try { const rm = resumoDoMes(m, dados, cart, ctx); resumoMes = mostrarResumoNoHoje(rm, dados, ctx) ? rm : null; } catch { /* sem meses fechados */ }
    return htmlHojeV11({ r, l: livreDeVerdade(m, dados, cart, ctx), c: m.c, limite: limiteDoCartao(dados), ctx, github: !!opcoes.github, relance: relanceHoje(m, dados, cart, opcoes.agora), organizar: !!opcoes.organizar, desde: opcoes.desde || null, padroes: padroesDoMes(dados, ctx), salario, resumoMes });
  } catch (e) {
    console.warn('Hoje indisponível:', e);
    return blocoCv('<p class="cv-nota">Não deu para montar o Hoje com estes dados. O Mês, o Patrimônio e o Plano continuam abertos.</p>');
  }
}

// v11.8 (o Bruno: "o Hoje tem que ter o principal de cada aba"): o número de cima de cada aba, numa faixa só. São os
// mesmos números (numerosDoTopo), para nunca haver dois valores diferentes para a mesma coisa.
function relanceHoje(m, dados, cart, agora = new Date()) {
  const txt = p => (typeof p === 'string' ? { texto: p, tom: '' } : { texto: `${p?.seta === 'cai' ? '▼ ' : p?.seta === 'sobe' ? '▲ ' : ''}${p?.texto || ''}`, tom: p?.tom || (p?.seta === 'cai' ? 'ruim' : '') });
  const um = (aba, rotulo, escolher = ps => ps[0]) => {
    try {
      const t = numerosDoTopo(aba, m, dados, cart, agora);
      const valor = t.valor != null ? brl(t.valor) : t.numeroTexto ? `${t.numeroTexto}${t.numeroSufixo || ''}` : null;
      return valor == null ? null : { aba, rotulo, valor, ...txt(escolher(t.pilulas || [])) };
    } catch { return null; }
  };
  const faixa = [
    um('mes', 'Na conta'),
    um('cartao', 'Cartão', () => { const proj = m?.c?.itauProjetado, lim = limiteDoCartao(dados); return Number.isFinite(proj) && proj > 0 ? { texto: `fecha em ${brl(proj)}`, tom: lim && proj > lim ? 'ruim' : '' } : null; }),
    um('carteira', 'Investido', ps => ps.find(p => /a liquidar/.test(txt(p).texto)) || ps.find(p => / no mês/.test(txt(p).texto)) || ps[0]),
    um('analises', 'Plano', ps => ps.find(p => /Próximo/.test(txt(p).texto)) || ps[0]),
  ].filter(Boolean);
  // v11.15: a ordem arrastada (Organizar); v11.25: a publicada (ordemApp, igual em todos os aparelhos) vale antes da deste aparelho
  let ordem = dados?.ordemApp?.hoje; if (!Array.isArray(ordem)) try { ordem = JSON.parse(localStorage.getItem('lastro-ordem-relance') || '[]'); } catch { ordem = []; }
  const pos = a => { const i = ordem.indexOf(a); return i < 0 ? 99 : i; };
  return faixa.sort((a, b) => pos(a.aba) - pos(b.aba));
}

// v9.1: um cartão só, uma linha por assunto; tocar leva à tela de cada um
// v9.19: as linhas do "Hoje" (aporte, plano, orçamento, metas, alertas, Claude, gatilhos), já na ordem de urgência —
// usadas pelo cartão "Hoje" da v8 e pelas faixas do Hoje novo (v10.js)
export function linhasDoHoje(m, dados, cart, ctx, opcoes) {
  const linhas = [];
  const tenta = fn => { try { const l = fn(); if (l) linhas.push(l); } catch { /* sem esse dado */ } };
  tenta(() => { const a = aportePlanejado(m, dados, cart, ctx); return a && { tom: a.dia ? 'bom' : 'atencao', texto: `Aporte do mês ${brl(a.valor)} · ${a.dia ? (a.dia <= ctx.diaHoje ? 'hoje já dá' : `a partir do dia ${a.dia}`) : a.cabe > 0 ? `cabem ${brl(a.cabe)}` : 'não cabe neste mês'}`, ir: 'carteira/visao', ...(a.dia && a.dia <= ctx.diaHoje ? { acao: { rotulo: 'Investir', attr: 'data-aporte-plano' }, peso: 1 } : {}) }; });
  // v9.13 (parte 2, o "Hoje"): passo do plano de ação com data até daqui a 7 dias (ou já passada) e ainda pendente
  tenta(() => {
    const hoje = opcoes.hoje;
    const lim = hoje && new Date(Date.parse(`${hoje}T12:00:00Z`) + 7 * 864e5).toISOString().slice(0, 10);
    const ps = (cart?.plano_acao?.passos || []).filter(x => !/conclu|decidid|cancel/i.test(x.status || '') && /^\d{4}-\d{2}-\d{2}/.test(x.quando || '') && x.quando.slice(0, 10) <= lim);
    if (!ps.length) return null;
    const p = ps.sort((x, y) => x.quando.localeCompare(y.quando))[0];
    const q = p.quando.slice(0, 10), atrasado = q < hoje;
    const dia = q === hoje ? 'hoje' : `${atrasado ? 'era ' : ''}${q.slice(8, 10)}/${q.slice(5, 7)}`;
    return { tom: atrasado ? 'atencao' : 'info', texto: `Plano: ${p.titulo} · ${dia}${ps.length > 1 ? ` (+${ps.length - 1})` : ''}`, ir: 'analises/decisoes', ...(opcoes.github ? { acao: { rotulo: 'Feito', attr: `data-passo="${esc(p.n)}"` } } : {}) };
  });
  tenta(() => { const o = orcamentoDoMes(dados, ctx).filter(x => x.pct >= 0.8); if (!o.length) return null; const passou = o.filter(x => x.pct >= 1).length; return { tom: passou ? 'ruim' : 'atencao', texto: passou ? `Orçamento: ${passou} ${passou === 1 ? 'categoria passou' : 'categorias passaram'} do limite` : `Orçamento: ${o.length} perto do limite`, ir: 'cartao/gastos' }; });
  tenta(() => { const r = cart && rendaPassiva(dados, cart, (m.c?.fixas || 0) + (m.c?.variaveis || 0)); if (!r) return null;
    // v9.15: no começo do mês os dividendos ainda não caíram ("paga 0%"): mostra a média de 3 meses; sem renda nenhuma, some
    if (r.atual.pct >= 0.005) return { tom: 'info', texto: `Renda passiva paga ${pctBr(r.atual.pct)} das despesas`, ir: 'carteira/renda' };
    const fechados = r.serie.slice(0, -1).slice(-3); // sem o mês aberto, que ainda está em 0
    const custo = fechados.reduce((s, x) => s + x.custo, 0);
    const media = custo ? fechados.reduce((s, x) => s + x.dividendos, 0) / custo : 0;
    return media >= 0.005 ? { tom: 'info', texto: `Renda passiva paga ~${pctBr(media)} das despesas (média de 3 meses)`, ir: 'carteira/renda' } : null; });
  tenta(() => { const l = cart ? progressoMetas(cart, opcoes.hoje) : []; return l.length ? { tom: 'info', texto: `Metas: ${l.map(x => `${x.nome} ${Math.round(x.pct * 100)}%`).slice(0, 2).join(' · ')}`, ir: 'analises' } : null; });
  tenta(() => { const al = m.alertas || []; return al.length ? { tom: al.some(a => a.tom === 'ruim') ? 'ruim' : 'atencao', texto: al.length === 1 ? al[0].titulo : `${al.length} alertas: ${al[0].titulo}`, ir: 'analises/olhar' } : null; });
  // v9.9.12: hora de rodar o Plano com o Claude antes do fechamento (o cenário mudou) — só no celular que publica
  tenta(() => { const p = opcoes.github && opcoes.hoje && agendaClaude(dados, cart, opcoes.hoje).find(x => x.qual === 'plano'); return p?.agora && !mesARevisar(dados) && opcoes.hoje < p.proxima ? { tom: 'atencao', texto: `Rodar o Plano com o Claude: ${p.motivo}`, attr: 'data-levar-claude' } : null; });
  // v9.13: gatilho da estratégia que disparou (dólar, CDI, salário) → hora de rever com o Claude
  tenta(() => { const g = cart && gatilhos(cart.estrategia, opcoes.gatilhos || {}).find(x => x.disparou); return g ? { tom: 'atencao', texto: `Gatilho da estratégia: ${g.texto}`, ...(opcoes.github ? { attr: 'data-levar-claude' } : { ir: 'carteira/aloc' }) } : null; });
  // o que pede ação primeiro: problema, atenção, o que dá para fazer agora (botão), o resto
  const peso = l => (l.tom === 'ruim' ? 0 : l.tom === 'atencao' ? 1 : l.acao ? 2 : 3);
  return linhas.sort((a, b) => peso(a) - peso(b));
}

// opcoes: { carteira (JSON), estimativa (cotacoes.js), abertos (Set), github, agora, tudo }
export function htmlAba(aba, m, dados, opcoes = {}) {
  const ctx = contexto(dados, opcoes.agora || new Date());
  if (aba === 'mais') return maisCv(m, dados, ctx, opcoes); // v12.0
  if (!TELAS_CV[aba]) return hojeV10(m, dados, opcoes.carteira, ctx, opcoes);
  // v12.7: Mês, Patrimônio e Plano têm a chave "Resumo · Detalhes" no topo; o Detalhes é só daquela aba (detalhes.js)
  if (!ABAS_DETALHES.includes(aba)) return TELAS_CV[aba](m, dados, ctx, opcoes);
  const assuntos = assuntosDetalhes(m, dados, opcoes.carteira, { github: !!opcoes.github }).filter(a => a.aba === aba);
  if (!assuntos.length) return TELAS_CV[aba](m, dados, ctx, opcoes);
  const det = !!opcoes.abertos?.has(`detalhes-${aba}`);
  return chaveDetalhes(aba, det) + (det ? htmlDetalhesDaAba(aba, assuntos, opcoes.abertos) : TELAS_CV[aba](m, dados, ctx, opcoes));
}

 // o bloco "steps" do painel, trocado por roteiroCarteira

// ---------- v9.26: o redesenho "Carteira de cartões" (escolhido pelo Bruno em 15/11/2026; .impeccable/surfaces) ----------
// Cada tela da interface nova é desenhada do zero com os componentes de carvao.js — o que importa vira um cartão que se
// desliza (o que encaixa acende em brasa: ligarCarrosseis) e tocar abre a folha do item; os blocos do painel do Claude
// saem da frente e ficam em "Tudo do painel" (LEITURAS_V10, a leitura de antes), no fim de cada tela. As âncoras
// v10-aba-sub continuam: os links "aba/sub" rolam até a seção certa.
const DIAS_SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const semanaDe = iso => DIAS_SEM[new Date(`${iso}T12:00:00`).getDay()];
const tomTile = tom => `<span class="ic-tile tom-${tom}">${tom === 'ideia' ? svg(ICONE_IDEIA) : icTom(tom)}</span>`;
const tile = d => `<span class="ic-tile">${svg(d)}</span>`;
const PAGAVEIS = ['receitas', 'despesasFixas', 'despesasVariaveis', 'obrigacoesCaixa'];
const ABRIR_FATURA = { compra: 'data-compra', compraFatura: 'data-compra-fatura', parcelamento: 'data-parcelamento', assinatura: 'data-assinatura' };
// A folha de detalhe de um cartão (só leitura, serve à Rafael também): o conteúdo vai num <template> ao lado do
// cartão e o toque (data-detalhe) abre ele numa folha. Quem publica continua com as folhas que gravam onde já existiam.
const detalheCv = (id, titulo, corpo) => `<template id="${id}"><h2 class="detalhe-titulo">${esc(titulo)}</h2>${corpo}</template>`;
const linhasDet = pares => listaCv(pares.filter(Boolean).map(([t, v, sub = '']) => linhaCv({ titulo: t, valor: v, sub })));
const tomMercado = u => ({ alta: 'ruim', media: 'atencao', média: 'atencao' }[String(u || '').toLowerCase()] || 'bom');
const ROTULO_MERCADO = { ruim: 'Agir', atencao: 'Acompanhar', bom: 'Tranquilo' };
const RESULTADO_ATIVO = { bem: 'Foi bem', mal: 'Foi mal', neutro: 'Neutro' };
const TOM_VEREDITO = { promissor: 'bom', cautela: 'atencao', ruim: 'ruim' }, ROTULO_VEREDITO = { promissor: 'Promissor', cautela: 'Cautela', ruim: 'Ruim' };
const ORDEM_TOM = { ruim: 0, atencao: 1, bom: 2 };

function investimentosCv(m, dados, ctx, o) {
  const cart = o.carteira, gh = !!o.github;
  if (!cart) return `<span id="v10-carteira-visao"></span>${semCarteira(o)}`;
  const partes = ['<span id="v10-carteira-visao"></span>'], modelos = [];
  const aloc = alocacaoVsAlvo(cart);
  const merc = cart.analise_mercado?.ativos || [];
  // 1. seus ativos: os cartões; "Ver todos" troca o carrossel pela grade inteira
  const ativos = variacaoAtivos(cart).filter(a => a.valor > 0).sort((a, b) => b.valor - a.valor);
  if (ativos.length) {
    const todos = (o.abertos || new Set()).has('cv:ativos');
    const cartao = (a, i) => {
      const cod = codigoAtivo(a.nome), id = `det-ativo-${i}`;
      if (!gh) {
        const cl = aloc?.linhas.find(l => l.classe === a.classe);
        const mk = merc.find(x => codigoAtivo(x.n) === cod);
        modelos.push(detalheCv(id, a.nome, `${linhasDet([
          ['Valor', esc(brl(a.valor))],
          a.var != null ? ['Variação no mês', `${a.var < 0 ? '−' : '+'}${pct1(Math.abs(a.var * 100))}`] : null,
          ['Peso na carteira', pct1(a.pct * 100)],
          cl ? [cl.nome, `${pct1(cl.pct)}`, `alvo ${pct1(cl.alvo)} para a classe`] : null,
        ])}${mk ? `<p class="cv-resumo">${chip(tomMercado(mk.urgencia), ROTULO_MERCADO[tomMercado(mk.urgencia)])}</p><p class="cv-texto">${comNegrito(mk.acao || '')}</p>` : ''}`));
      }
      // v9.30 (o Bruno: no "Ver todos" só o primeiro ficava em brasa): na grade, todos acesos, um tom quente por classe
      return cartaoCv({
        codigo: cod, nome: a.nome, valor: esc(brl(a.valor)), destaque: !todos && i === 0, classe: todos ? `aceso classe-${String(a.classe || 'outro').replace(/[^a-z_]/g, '')}` : '',
        rodape: `${valorVelho(cart, a.chave) ? `<span class="cai">${valorVelho(cart, a.chave)}</span>` : variacaoCv(a.var, `${pct1(Math.abs((a.var || 0) * 100))} no mês`)}<span>${pct1(a.pct * 100)} da carteira</span>`,
        attr: gh ? `data-ativo-abrir="${esc(a.chave)}"` : `data-detalhe="${id}"`,
      });
    };
    partes.push(secaoCv('Seus ativos', { id: 'v10-carteira-ativos', contagem: ativos.length, link: ativos.length > 2 ? (todos ? linkCv('Ver menos', 'data-fechar="cv:ativos"') : linkCv('Ver todos', 'data-abrir="cv:ativos"')) : '' }),
      todos ? `<div class="grade-cv">${ativos.map(cartao).join('')}</div>` : carrosselCv(ativos.map(cartao), 'Seus ativos'));
  }
  // 3. o próximo passo, em destaque; o resto do que pede ação numa lista curta
  let fazer = [];
  try { fazer = linhasDoHoje(m, dados, cart, ctx, o).filter(l => (/^carteira/.test(l.ir || '') || l.attr === 'data-levar-claude') && (l.tom !== 'info' || l.acao)); } catch { /* sem linhas */ }
  const destino = l => l.attr || `data-ir-aba="${esc(l.ir || 'carteira')}"`;
  if (fazer.length) {
    const [p1] = fazer; // o resto do que pede ação já está nas faixas do Hoje
    // o botão é o da própria linha; sem ele, "Investir" quando a linha é o aporte do mês; sem nenhum, a seta (leva ao assunto)
    const acao1 = gh ? p1.acao || (/aporte/i.test(p1.texto) ? { rotulo: 'Investir', attr: 'data-aporte-plano' } : null) : null;
    partes.push(`<div class="passo-cv tom-${p1.tom}"><button type="button" class="passo-txt" ${destino(p1)}>${tomTile(p1.tom)}<span><b>${esc(p1.texto)}</b><small>próximo passo</small></span>${acao1 ? '' : svg('<path d="m9 6 6 6-6 6"/>', 'li-seta')}</button>${acao1 ? `<button type="button" class="li-acao principal" ${acao1.attr}>${esc(acao1.rotulo)}</button>` : ''}</div>`);
  }
  // 3b. v10.0 (áudio do Bruno, 18/11): a projeção de cada ativo, ao lado da do total. Quem calcula é o Claude no
  // fechamento (`projecao_ativos`, contrato em projeto.txt) — o app só mostra; sem o campo, nada aparece.
  const pj = cart.projecao_ativos;
  const proj = (pj?.ativos || []).filter(a => a?.ativo && Array.isArray(a.anos) && a.anos.length);
  if (proj.length) {
    const fim = a => a.anos[a.anos.length - 1];
    const anoFim = Math.max(...proj.map(a => Number(fim(a).ano) || 0));
    const total = proj.reduce((s, a) => s + (Number(fim(a).valor) || 0), 0);
    const pct = v => `${String(Math.round(Number(v) * 10) / 10).replace('.', ',')}% a.a.`;
    modelos.push(detalheCv('det-proj-total', `Carteira em ${anoFim}`, `<p class="cv-resumo"><b>${esc(brl(total))}</b> somando a projeção de cada ativo, sem aportes novos</p>${linhasDet(proj.map(a => [a.nome || nomeAtivo(a.ativo), esc(brl(fim(a).valor)), Number.isFinite(Number(a.taxa_anual)) ? pct(a.taxa_anual) : '']))}<p class="cv-nota">Projeção do Claude${pj.atualizado_em ? ` de ${esc(ddmm(pj.atualizado_em))}` : ''}. É uma estimativa com as premissas de cada ativo, não uma promessa.</p>`));
    const cards = [cartaoCv({ codigo: 'TOTAL', nome: 'Carteira toda', valor: esc(brl(total)), destaque: true, attr: 'data-detalhe="det-proj-total"', rodape: `<span>em ${anoFim} · sem aportes novos</span>` })];
    proj.forEach((a, i) => {
      modelos.push(detalheCv(`det-proj-${i}`, a.nome || nomeAtivo(a.ativo), `${a.premissa ? `<p class="cv-texto">${esc(a.premissa)}</p>` : ''}${linhasDet(a.anos.map(x => [String(x.ano), esc(brl(x.valor))]))}`));
      cards.push(cartaoCv({ codigo: codigoAtivo(a.nome || nomeAtivo(a.ativo)), nome: a.nome || nomeAtivo(a.ativo), valor: esc(brl(fim(a).valor)), attr: `data-detalhe="det-proj-${i}"`,
        rodape: `<span>em ${esc(fim(a).ano)}${Number.isFinite(Number(a.taxa_anual)) ? ` · ${pct(a.taxa_anual)}` : ''}</span>` }));
    });
    partes.push(secaoCv('Projeção de cada ativo', { contagem: proj.length }), carrosselCv(cards, 'Projeção de cada ativo'));
  }
  // 4. v12.6: as metas moram só no Plano (Metas, junto da reserva e do dólar); aqui era a mesma lista
  // 5. movimentar (quem publica): uma fileira de ícones (os documentos para o Claude foram para Configurações › Suporte, v12.6)
  if (gh) {
    const acao = (rot, attr, d) => `<button type="button" ${attr}><span class="ic-tile">${svg(d)}</span>${rot}</button>`;
    partes.push(`<div class="acoes-ic-cv">${[
      acao('Aporte', 'data-investir="aporte"', '<circle cx="12" cy="12" r="8.5"/><path d="M12 8.5v7M8.5 12h7"/>'),
      acao('Resgate', 'data-investir="resgate"', '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12h7"/>'),
      acao('Dividendo', 'data-investir="dividendo"', '<circle cx="12" cy="12" r="8.5"/><path d="M14.5 9.5c-.5-.8-1.4-1.2-2.5-1.2-1.5 0-2.5.8-2.5 1.9 0 2.6 5 1.4 5 4 0 1.1-1.1 1.9-2.5 1.9-1.2 0-2.2-.5-2.7-1.4M12 6.8v1.5M12 15.7v1.5"/>'),
      acao('Valores', 'data-investir="valores"', '<path d="M20 11a8 8 0 0 0-14.6-4.5M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5M20 20v-4h-4"/>'),
    ].join('')}</div>`);
  }
  partes.push(...modelos); // a data da posição está no topo
  return partes.join('');
}

// v14.1: a observação da compra diz que outra pessoa paga e ninguém marcou
const avisoDeOutros = dados => {
  const l = parecemDeOutros(dados), quem = [...new Set(l.map(x => x.pessoa))].join(' e ');
  return `<button type="button" class="aviso11" data-marcar-outros><span><b>${l.length === 1 ? `${esc(nomeLoja(l[0].descricao))}: ${esc(quem)} paga?` : `${l.length} compras que ${esc(quem)} ${quem.includes(' e ') ? 'pagam' : 'paga'}?`}</b><small>pela sua observação · marcando, saem da sua meta e entram em "a receber"</small></span><em>Marcar</em></button>`;
};
function cartaoTelaCv(m, dados, ctx, o) {
  const gh = !!o.github, c = m.c || {};
  const limite = limiteDoCartao(dados);
  const partes = ['<span id="v10-cartao-fatura"></span>'], modelos = [];
  const itens = composicaoFatura(dados).grupos.filter(g => g.k === 'compra' || g.k === 'fatura').flatMap(g => g.itens)
    .sort((a, b) => (b.data || '').localeCompare(a.data || ''));
  const linhaCompra = (i, editar) => {
    const [k, v] = Object.entries(i.abrir || {})[0] || [];
    return linhaCv({
      icone: iconeCategoria(i.categoria || 'Others', 'peq'), titulo: i.descricao,
      sub: esc([i.data ? ddmm(i.data) : '', i.categoria ? nomeCategoria(i.categoria) : ''].filter(Boolean).join(' · ')),
      valor: `${i.valor > 0 ? '−' : ''}${esc(brl(Math.abs(i.valor)))}`, valorSub: i.valor > 0 ? 'estorno' : '',
      attr: editar && gh && ABRIR_FATURA[k] ? `${ABRIR_FATURA[k]}="${esc(v)}"` : '',
    });
  };
  // v9.27: as próximas faturas (o que já está comprometido) — a aberta saiu do carrossel: o topo já mostra o valor e o
  // vencimento, e a composição e as compras vêm logo abaixo (pedido do Bruno: estava duplicado)
  const futuras = (m.cf?.meses || []).slice(0, 6);
  futuras.forEach((f, i) => modelos.push(detalheCv(`det-fatura-${i + 1}`, `Fatura de ${MESES[f.mes - 1]} ${f.ano}`,
    // v11.6 (pedido do Bruno): as compras que já caem nesta fatura e as recorrentes uma por uma, como nas telas antigas
    // v11.12 (o Bruno: "da compra mais recente até as mais antigas, como na planilha"): compras e parcelas juntas, por data
    `<p class="cv-resumo"><b>${esc(brl(f.total))}</b> já comprometido</p>${listaCv([
      ...[...(dados.faturaProximoCiclo?.ciclo === f.chave ? dados.faturaProximoCiclo.comprasNovas || [] : []).map(cp => ({ data: cp.data || '', html: linhaCv({ icone: iconeCategoria(cp.cat || 'Others', 'peq'), titulo: nomeLoja(cp.descricao), sub: esc(`compra ${String(cp.data || '').slice(8, 10)}/${String(cp.data || '').slice(5, 7)}`), valor: esc(brl(cp.valor)) }) })),
        ...f.ativas.map(pc => { const d = dataDaParcela(dados, pc.nome, pc.valor); return { data: d, html: linhaCv({ titulo: nomeLoja(nomeCurto(pc.nome)), sub: esc([(n => (n ? `parcela ${n.num}/${n.tot}${n.num === n.tot ? ' · última' : ''}` : pc.atual ? `parcela ${pc.atual}` : ''))(parcelaNoMes(pc, f.chave)), d ? `compra ${quandoCompra(d)}` : ''].filter(Boolean).join(' · ')), valor: esc(brl(pc.valor)) }) }; })]
        .sort((a, b) => (b.data || '').localeCompare(a.data || '')).map(x => x.html),
      ...[...(m.cf.recorrentes || [])].sort((a, b) => (b.dia || 0) - (a.dia || 0)).map(r => linhaCv({ titulo: nomeCurto(r.cat || r.nome || 'Recorrente'), sub: esc(`todo mês${r.dia ? ` · dia ${r.dia}` : ''}`), valor: esc(brl(r.media ?? r.valor ?? 0)) })),
    ])}`)));
  // v11.22: a mesma compra duas vezes na fatura aberta (cobrada ou lançada em dobro) — tocar mostra as duas, que abrem o editor
  const dobro = ctx.mesPassou ? [] : cobrancasEmDobro(dados);
  if (dobro.length) {
    partes.push(`<button type="button" class="aviso11" data-detalhe="det-dobro"><span><b>${dobro.length === 1 ? `${esc(nomeCurto(dobro[0].descricao))} pode estar em dobro` : `${dobro.length} compras podem estar em dobro`}</b><small>${dobro.length === 1 ? `${esc(textoDobro(dobro[0]))} — ` : ''}confira na fatura do Itaú: se foi cobrada uma vez só, apague ${dobro.every(x => x.pendente) ? 'a provisória' : 'a repetida'}</small></span><em>Ver</em></button>`);
    modelos.push(detalheCv('det-dobro', 'Pode estar em dobro', listaCv(dobro.flatMap(x => x.itens.map(i => linhaCompra(i, true))))));
  }
  if (gh && !ctx.mesPassou && parecemDeOutros(dados).length) partes.push(avisoDeOutros(dados));
  partes.push(secao(() => htmlComposicaoV10({ c, limite })));
  // v14.1: o que outra pessoa paga nesta fatura (cartao.js)
  const outros = deOutros(dados), aReceber = (dados.entradasFuturasApp || []).filter(e => e.faturaDe === dados.periodo);
  if (outros.length) partes.push(blocoCv(listaCv([...new Set(outros.map(x => x.pessoa))].map(p => {
    const e = aReceber.find(x => x.quemPaga === p), total = outros.filter(x => x.pessoa === p).reduce((s, x) => s + x.valor, 0);
    return linhaCv({ titulo: `${p} paga`, sub: esc(`fora da sua meta · ${e ? `${Math.abs(e.valor - total) > 0.004 ? `faltam ${brl(e.valor)}, ` : ''}a receber até ${pad(e.dia)}/${e.mes.slice(5)}` : 'já recebido'}`), valor: esc(brl(total)), attr: gh && e ? `data-entrada-futura="${esc(e.id)}"` : '' });
  }))));
  const faturas = futuras.map((f, i) => cartaoCv({
    codigo: maiuscula(MESES[f.mes - 1]), nome: String(f.ano), valor: esc(brl(f.total)), classe: 'fatura', destaque: i === 0, attr: `data-detalhe="det-fatura-${i + 1}"`,
    rodape: `<span>já comprometido · ${f.ativas.length} ${f.ativas.length === 1 ? 'parcela' : 'parcelas'}</span>`,
  }));
  if (faturas.length) partes.push(secaoCv('Próximas faturas', { link: linkCv('Planilha', 'data-planilha-fatura') }), carrosselCv(faturas, 'Próximas faturas'));
  // compras: as mais novas, cada uma abre o editor (quem publica)
  if (itens.length) partes.push(secaoCv('Compras', { contagem: itens.length, link: linkCv('Ver todas', 'data-extrato-abrir') }), blocoCv(listaCv(itens.slice(0, 4).map(i => linhaCompra(i, true)))));
  // por categoria, com o orçamento como o traço do alvo
  const it = (dados.despesasVariaveis || []).find(x => x.id === 'var-itau');
  const cats = (it?.categorias || []).filter(x => x.valor > 0).sort((a, b) => b.valor - a.valor);
  if (cats.length) {
    let orc = [];
    try { orc = orcamentoDoMes(dados, ctx); } catch { /* sem orçamento */ }
    const todas = o.abertos?.has('cats-mes');
    const compras = comprasDaFatura(dados);
    const linhas = cats.slice(0, todas ? cats.length : 5).map((x, i) => {
      const ob = orc.find(z => z.cat === x.cat || z.nome === nomeCategoria(x.cat));
      modelos.push(detalheCategoria(dados, x.cat, x.valor, `det-catc-${i}`, gh, compras));
      return { icone: iconeCategoria(x.cat, 'micro'), rotulo: nomeCategoria(x.cat), valor: brl(x.valor), atual: x.valor, alvo: ob ? ob.limite : null, detalhe: `det-catc-${i}`,
        tom: ob ? (ob.pct >= 1 ? 'ruim' : ob.pct >= 0.8 ? 'atencao' : '') : '',
        nota: ob ? (ob.pct >= 1 ? `passou ${brl(-ob.sobra)} do orçamento de ${brl(ob.limite)}${comPix(ob)}` : `orçamento ${brl(ob.limite)} · sobram ${brl(ob.sobra)}${comPix(ob)}`) : '' };
    });
    partes.push(secaoCv('Por categoria', { id: 'v10-cartao-gastos', contagem: cats.length, link: gh ? linkCv('Orçamento', 'data-orcamento') : '' }),
      blocoCv(`${barrasAlvoCv(linhas)}${cats.length > 5 && !todas ? linkCv(`Ver todas (${cats.length})`, 'data-abrir="cats-mes"') : ''}${orc.length ? '<p class="cv-legenda"><i></i>gasto<em></em>orçamento</p>' : ''}`));
  }
  // recorrentes
  // v11.12 (T3): todas aqui, editáveis (antes só 3, e o "ver todas" ia para o Tudo do painel, onde não dava para mudar o valor)
  const rec = (it?.assinaturas || []).map((a, i) => ({ ...a, i })).sort((x, y) => (y.dia ?? 0) - (x.dia ?? 0));
  if (rec.length || gh) {
    const total = rec.reduce((s, a) => s + a.valor, 0), doMes = a => compraDaRecorrente(it, a)?.valor ?? valorNoMes(a, dados.periodo);
    partes.push(secaoCv('Recorrentes', { id: 'v10-cartao-parcelas', contagem: rec.length || null, link: rec.length ? linkCv('Revisar', 'data-revisar-assinaturas') : gh ? linkCv('Adicionar', 'data-nova-recorrente') : '' }),
      blocoCv(`${rec.length ? `<p class="cv-resumo"><b>${esc(brl(total))}</b> por mês · ${esc(brl(total * 12))} por ano</p>` : '<p class="cv-nota">Nenhuma cobrança recorrente.</p>'}
        ${listaCv(rec.map(a => linhaCv({ icone: iconeCategoria(a.cat || adivinharCategoria(a.nome) || 'Others', 'peq'), titulo: a.nome, sub: `dia ${esc(a.dia ?? '?')}${a.foraDoMes === dados.periodo ? ' · fora deste mês' : doMes(a) !== a.valor ? ` · ${esc(brl(doMes(a)))} nesta fatura` : ''}`, valor: esc(brl(a.valor)), attr: gh ? `data-assinatura="${a.i}"` : '' })))}
        ${gh ? `<p class="cv-nota">Toque numa recorrente para mudar o valor ou cancelar. ${linkCv('+ Nova recorrente', 'data-nova-recorrente')}</p>` : ''}`));
  }
  partes.push(...modelos);
  return partes.join('');
}

// v11.1: as contas daqui em diante (com Paguei/Recebi), os botões de lançar e o extrato — do Caixa e do Mês
function contasCv(m, dados, ctx, o) {
  const gh = !!o.github, partes = [];
  // contas e entradas daqui em diante (o salário a entrar fica junto, separado no total)
  let contas = [];
  try { contas = proximasContas(m, dados, new Date(), { vencidas: true }); } catch { /* sem agenda */ }
  const hoje = o.hoje || hojeBrasil();
  const aPagar = contas.filter(x => x.valor < 0).reduce((s, x) => s - x.valor, 0);
  const aEntrar = contas.filter(x => x.valor > 0).reduce((s, x) => s + x.valor, 0);
  partes.push(secaoCv(aEntrar ? 'Contas e entradas' : 'Contas a pagar', { id: 'v10-mes-agenda', contagem: contas.length || null, link: linkCv('O mês inteiro', 'data-extrato-abrir') }));
  const todas = o.abertos?.has('contas-mes');
  // v13.1: o mês virou: as contas não somem até o fechamento. As que ficaram abertas têm o Paguei; as do mês novo já aparecem
  const virou = ctx.mesPassou ? `<p class="cv-nota">${esc(maiuscula(MESES[ctx.mes - 1]))} ainda não foi fechado. As contas dele que ficaram abertas continuam aqui; as do mês novo ganham o Paguei quando ele abrir (Hoje).</p>` : '';
  const quando = x => (ctx.mesPassou ? ddmm(x.data) : `dia ${x.dia}`);
  partes.push(blocoCv(contas.length
      ? `${virou}<p class="cv-resumo"><b>${esc(brl(aPagar))}</b> a pagar${aEntrar ? ` · <b class="sobe">${esc(brl(aEntrar))}</b> a entrar` : ''} até o fim do mês</p>${listaCv(contas.slice(0, todas ? contas.length : 5).map(x => {
        const pode = gh && x.item && PAGAVEIS.includes(x.lista);
        return linhaCv({
          icone: diaCv(x.dia, semanaDe(x.data), x.data === hoje), titulo: nomeCurto(x.desc), sub: x.vencida ? `<span class="cai">${x.valor > 0 ? 'era para entrar' : 'venceu'} ${quando(x)}</span>` : x.valor > 0 ? 'a receber' : 'a pagar',
          valor: `${x.valor > 0 ? '+' : ''}${esc(brl(Math.abs(x.valor)))}`, attr: pode ? `data-conta="${esc(x.lista)}|${esc(x.item)}"` : '',
          acao: pode ? { rotulo: x.valor > 0 ? 'Recebi' : 'Paguei', attr: `data-pagar="${esc(x.lista)}|${esc(x.item)}"`, icone: CHECK } : null,
        });
      }))}${contas.length > 5 && !todas ? linkCv(`Ver todas (${contas.length})`, 'data-abrir="contas-mes"') : ''}`
      : `${virou}<p class="cv-nota">Nada a pagar até o fim do mês.</p>`));
  if (gh) partes.push(acoesCv([{ rotulo: '+ Entrada', attr: 'data-nova-conta="receita"' }, { rotulo: '+ A pagar', attr: 'data-nova-conta="despesa"' }, { rotulo: '+ Investir', attr: 'data-investir="aporte"' }]));
  partes.push(blocoCv(listaCv([linhaCv({ icone: tile('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>'), titulo: 'Extrato do mês', sub: 'Busque em tudo: contas, cartão e investimentos', attr: 'data-extrato-abrir' })]), 'compacto'));
  return partes;
}

// próximos 12 meses: um cartão por mês com a sobra; tocar abre o que entra e o que sai (as gavetas vão em `modelos`)
function mesesCv(m, modelos) {
  const partes = [];
  const meses = m.p12?.meses?.length ? resumoMeses(m.p12.meses) : [];
  if (meses.length) {
    const media = meses.reduce((s, x) => s + x.sobra, 0) / meses.length;
    partes.push(secaoCv('Próximos 12 meses', { id: 'v10-mes-meses' }),
      `<p class="cv-resumo fora">Sobra média <b class="${media < 0 ? 'cai' : ''}">${esc(brl(media))}</b> por mês</p>`,
      carrosselCv(meses.map((x, i) => {
        modelos.push(detalheCv(`det-mes-${i}`, x.label, `${linhasDet([['Entra', esc(brl(x.entra))], ['Sai', esc(brl(-x.sai))], ['Sobra do mês', esc(brl(x.sobra))], ['Começar o mês com', esc(brl(x.colchao)), 'a conta desce antes do salário'], x.vermelho ? ['Vermelho no dia', String(x.minDia)] : null])}${x.fora?.length ? `<p class="cv-nota">Fora do comum: ${x.fora.map(e => esc(nomeCurto(e.desc))).join(', ')}.</p>` : ''}`));
        return cartaoCv({
          codigo: x.label, destaque: i === 0, classe: `mes${x.sobra < 0 ? ' negativo' : ''}`, attr: `data-detalhe="det-mes-${i}"`,
          valor: `${x.sobra > 0 ? '+' : ''}${esc(brl(x.sobra))}`,
          rodape: `<span>começar com ${esc(brl(x.colchao))}</span>${x.vermelho ? `<span class="cai">vermelho no dia ${x.minDia}</span>` : ''}`,
        });
      }), 'Próximos 12 meses'));
  }
  return partes;
}

// ---------- v11.1 (Repaginação 360, Meia-noite): o Mês — Caixa e Cartão juntos ----------
// Em cima, o aviso do cheque especial (descasamento); depois a vista (Calendário, Linha, 12 meses), os três baldes do
// mês e os filtros (Próximos, Cartão, Categorias, Conta). Vista e filtro são rádios (o CSS mostra o painel escolhido, sem
// JS); a escolha fica em o.mesSel para sobreviver ao redesenho (app.js guarda no change). As peças de antes entram como
// estão: as contas com Paguei/Recebi, a tela do Cartão inteira (faturas, compras com edição, recorrentes), os 12 meses.
const k1 = v => `${v < 0 ? '−' : ''}${(Math.abs(v) / 1000).toLocaleString('pt-BR', { maximumFractionDigits: Math.abs(v) < 10000 ? 1 : 0 })}k`;
function calendarioCv({ tl }, ctx, modelos) {
  const ini = new Date(ctx.ano, ctx.mes - 1, 1).getDay();
  const dias = tl.porDia.map(p => {
    const evs = (p.eventos || []).filter(e => Math.abs(e.valor) >= 50);
    const pontos = [evs.some(e => e.valor > 0) && 'sobe', evs.some(e => e.valor <= -500 || /fatura/i.test(e.desc)) && 'cai'].filter(Boolean);
    const cls = [!ctx.mesPassou && p.dia < ctx.diaHoje && 'passou', !ctx.mesPassou && p.dia === ctx.diaHoje && 'hoje', p.saldo < 0 && 'neg'].filter(Boolean).join(' ');
    if (evs.length) modelos.push(detalheCv(`det-cal-${p.dia}`, `Dia ${p.dia} · saldo ${brl(p.saldo)}`, linhasDet(evs.map(e => [nomeCurto(e.desc), `${e.valor > 0 ? '+' : '−'}${esc(brl(Math.abs(e.valor)))}`, e.status === 'confirmado' ? (e.valor > 0 ? 'recebido' : 'pago') : '']))));
    return `<button type="button" class="cal11-dia ${cls}"${evs.length ? ` data-detalhe="det-cal-${p.dia}"` : ' tabindex="-1"'} aria-label="Dia ${p.dia}, saldo ${esc(brl(p.saldo))}${evs.length ? `, ${evs.length} movimentos` : ''}">
      <b>${p.dia}</b><span class="cal11-pts">${pontos.map(t => `<i class="${t}"></i>`).join('')}</span><small>${k1(p.saldo)}</small></button>`;
  });
  return `<div class="cal11" role="grid" aria-label="O mês dia a dia">${['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'].map(d => `<span class="cal11-sem">${d}</span>`).join('')}${'<span></span>'.repeat(ini)}${dias.join('')}</div>
    <p class="cal11-leg"><span><i class="sobe"></i>entra dinheiro</span><span><i class="cai"></i>conta grande ou fatura</span><span><i class="neg"></i>no negativo</span><span>toque num dia com ponto</span></p>`;
}
function mesCv(m, dados, ctx, o) {
  const c = m.c || {}, modelos = [], partes = ['<span id="v10-mes-geral"></span>'], sel = o.mesSel || {};
  const radio = (nome, valor, rotulo, padrao) => `<label class="seg11-op"><input type="radio" name="${nome}" value="${valor}"${(sel[nome] || padrao) === valor ? ' checked' : ''}><span>${rotulo}</span></label>`;
  // 1. o cheque especial (o bancário): dias no negativo e, se a culpa é do vencimento da fatura, a sugestão
  let d = null;
  try { d = ctx.mesPassou ? null : descasamento(m, dados); } catch { /* sem agenda */ }
  if (d) {
    const passou = d.dias[d.dias.length - 1] < ctx.diaHoje; // v11.6.2: no dia 27, "fica no negativo nos dias 7 a 9" falava do passado
    const faixa = d.dias.length > 1 ? `nos dias ${d.dias[0]} a ${d.dias[d.dias.length - 1]}` : `no dia ${d.dias[0]}`;
    modelos.push(detalheCv('det-venc', 'A conta no negativo', `${linhasDet([['Dias no negativo', d.dias.join(', ')], ['Pior saldo', esc(brl(d.pior.saldo)), `dia ${d.pior.dia}`], d.venc ? ['A fatura vence', `dia ${d.venc}`] : null, d.volta ? ['A conta volta ao positivo', `dia ${d.volta}`] : null])}
      <p class="cv-texto">${d.sugestao ? `A fatura vence antes de o dinheiro entrar. Pedir ao Itaú para mudar o vencimento para o <b>dia ${d.sugestao}</b> tira a conta do negativo todo mês.` : 'Deixe a reserva de liquidez diária pronta para cobrir esses dias.'} No cheque especial o banco cobra juros e IOF por dia.</p>`));
    partes.push(`<button type="button" class="aviso11" data-detalhe="det-venc"><span><b>A conta ${passou ? 'ficou' : 'fica'} no negativo ${faixa}</b><small>${d.sugestao ? `a fatura vence dia ${d.venc} e o dinheiro só entra dia ${d.volta} — ${passou ? 'vai se repetir no mês que vem' : 'cheque especial cobra juros e IOF'}` : `pior saldo ${esc(brl(d.pior.saldo))} no dia ${d.pior.dia}`}</small></span><em>Como evitar</em></button>`);
  }
  // 2. a vista do mês
  const curva = secao(() => curvaCv(m, ctx));
  const meses = mesesCv(m, modelos);
  partes.push(`<section class="mes11-vista"><div class="seg11" role="radiogroup" aria-label="Ver o mês">${radio('mes-vista', 'cal', 'Calendário', 'cal')}${radio('mes-vista', 'linha', 'Linha', 'cal')}${meses.length ? radio('mes-vista', 'meses', '12 meses', 'cal') : ''}</div>
    <div class="mv11 mv11-cal">${secao(() => calendarioCv(m, ctx, modelos))}</div>
    <div class="mv11 mv11-linha">${curva ? blocoCv(`${curva}${o.github ? acoesCv([{ rotulo: 'Conferir com o saldo do banco', attr: 'data-conferir-banco' }]) : ''}`) : ''}</div>
    <div class="mv11 mv11-meses">${meses.join('')}</div></section>`);
  // 3. o mês em três baldes (Monarch): fixo, livre e a sobra (a taxa de poupança)
  const rec = c.receitas || 0, fixo = (c.fixas || 0) + (c.comprometido || 0), livre = c.gastoLivre || 0, sobra = c.saldoProj ?? c.saldo ?? 0;
  if (rec > 0) {
    const pc = v => `${Math.max(1, Math.min(100, Math.round((Math.abs(v) / rec) * 100)))}%`;
    partes.push(secaoCv('O mês em três baldes', { link: `<span class="cv-nota">${esc(brl(rec))} entraram</span>` }), `<div class="baldes11">
      <div><span><b>Fixo</b><b class="num">${esc(brl(fixo))}</b></span><i class="tr11"><i style="width:${pc(fixo)}"></i></i><small>contas fixas ${esc(brl(c.fixas || 0))} + o que o cartão já tem comprometido ${esc(brl(c.comprometido || 0))}</small></div>
      <div><span><b>Livre</b><b class="num">${esc(brl(livre))}</b></span><i class="tr11"><i class="livre" style="width:${pc(livre)}"></i></i><small>o gasto do dia a dia no cartão${c.itauDia ? ` até o dia ${c.itauDia}` : ''}</small></div>
      <div><span><b>Sobra</b><b class="num ${sobra < 0 ? 'cai' : 'sobe'}">${esc(brl(sobra))} · ${esc(pct1v((sobra / rec) * 100))}</b></span><i class="tr11"><i class="${sobra < 0 ? 'neg' : 'sobra'}" style="width:${pc(sobra)}"></i></i><small>projetada — é a taxa de poupança do mês</small></div></div>`);
  }
  // 3b. v11.30 (pedido do Bruno): o que o app notou comparando com o histórico (padroes.js); tocar abre mês a mês
  let pads = [];
  try { pads = padroesDoMes(dados, ctx); } catch { /* sem histórico */ }
  if (pads.length) {
    const todos = o.abertos?.has('padroes-mes'), vis = todos ? pads : pads.slice(0, 4);
    partes.push(secaoCv('O app notou', { id: 'v10-mes-padroes', contagem: pads.length }), blocoCv(`${listaCv(vis.map((p, i) => {
      modelos.push(detalheCv(`det-pad-${i}`, p.titulo, `${linhasDet(linhasDoPadrao(p).map(([n, v, nota]) => [n, esc(v), esc(nota)]))}<p class="cv-texto">${esc(p.texto)}.</p>`));
      return linhaCv({ icone: tomTile(p.tom), titulo: p.titulo, sub: esc(p.texto), attr: `data-detalhe="det-pad-${i}"` });
    }))}${pads.length > 4 && !todos ? linkCv(`Ver todos (${pads.length})`, 'data-abrir="padroes-mes"') : ''}<p class="cv-legenda">comparando com os seus meses fechados · atualiza sozinho</p>`));
  }
  // 4. os filtros: Próximos (contas com Paguei), Cartão (a tela do cartão inteira), Categorias (no ritmo), Conta
  let orc = [];
  try { orc = orcamentoDoMes(dados, ctx); } catch { /* sem orçamento */ }
  const it = (dados.despesasVariaveis || []).find(x => x.id === 'var-itau');
  const cats = (it?.categorias || []).filter(x => x.valor > 0).sort((a, b) => b.valor - a.valor);
  const compras = cats.length ? comprasDaFatura(dados) : [];
  const linhasCat = cats.map((x, i) => {
    const ob = orc.find(z => z.cat === x.cat || z.nome === nomeCategoria(x.cat));
    const tom = !ob ? '' : ob.pct >= 1 ? 'ruim' : ob.ritmo > ob.limite ? 'atencao' : '';
    modelos.push(detalheCategoria(dados, x.cat, x.valor, `det-cat-${i}`, !!o.github, compras));
    return { icone: iconeCategoria(x.cat, 'micro'), rotulo: nomeCategoria(x.cat), valor: brl(x.valor), atual: x.valor, alvo: ob ? ob.limite : null, tom, detalhe: `det-cat-${i}`,
      nota: !ob ? '' : ob.pct >= 1 ? `passou ${brl(-ob.sobra)} do orçamento de ${brl(ob.limite)}${comPix(ob)}` : ob.ritmo > ob.limite ? `vai passar: no ritmo fecha em ${brl(ob.ritmo)} (orçamento ${brl(ob.limite)}${comPix(ob)})` : `no ritmo · sobram ${brl(ob.sobra)}${comPix(ob)}` };
  });
  const k = cartaoDoMes(c, dados);
  const resumoCartao = blocoCv(listaCv([
    linhaCv({ titulo: 'Fatura até agora', sub: dados.calendario?.faturaCartao ? `vence dia ${dados.calendario.faturaCartao}` : '', valor: esc(brl(k.fatura)) }),
    k.ritmo ? linhaCv({ titulo: 'No ritmo de hoje', sub: k.limite && k.ritmo > k.limite ? `passa ${esc(brl(k.ritmo - k.limite))} da meta de ${esc(brl(k.limite))}` : 'dentro da meta', valor: `<span class="${k.limite && k.ritmo > k.limite ? 'cai' : ''}">${esc(brl(k.ritmo))}</span>` }) : '',
    k.limite ? linhaCv({ titulo: k.passou ? 'Passou da meta' : 'Cabe ainda', sub: k.porDia ? `${esc(brl(k.porDia))} por dia até o fechamento` : '', valor: esc(brl(k.passou || k.cabe)) }) : '',
  ].filter(Boolean)));
  partes.push(`<section class="mes11-filtros"><div class="chips11" role="radiogroup" aria-label="Mostrar">${radio('mes-filtro', 'prox', 'Próximos', 'prox')}${radio('mes-filtro', 'cartao', 'Cartão', 'prox')}${cats.length ? radio('mes-filtro', 'cat', 'Categorias', 'prox') : ''}${radio('mes-filtro', 'conta', 'Conta', 'prox')}</div>
    <div class="mf11 mf11-prox">${contasCv(m, dados, ctx, o).join('')}</div>
    <div class="mf11 mf11-cartao">${resumoCartao}${secao(() => cartaoTelaCv(m, dados, ctx, o))}</div>
    <div class="mf11 mf11-cat">${blocoCv(`${barrasAlvoCv(linhasCat)}${orc.length ? '<p class="cv-legenda"><i></i>gasto<em></em>orçamento · a cor avisa antes: no ritmo, vai passar, passou</p>' : '<p class="cv-nota">Sem orçamento por categoria — defina em menu › Orçamento para o app avisar antes de passar.</p>'}`)}</div>
    <div class="mf11 mf11-conta"><span id="v10-mes-contas"></span>${secao(() => contasDoMes(dados, ctx, o, m))}</div></section>`);
  partes.push(...modelos);
  return partes.join('');
}

// ---------- v11.2 (Repaginação 360, Meia-noite): o Patrimônio ----------
// O mapa (cada classe do tamanho do que vale, acima ou abaixo do alvo; tocar abre a gaveta com os ativos dela), o que
// mudou no mês em degraus, o futuro com o marco do 13º/PPR (liga e desliga, sem JS), a renda e o aviso do come-cotas. O
// resto da Carteira de antes (seus ativos, próximo passo, projeção de cada ativo, metas, movimentar) vem logo depois.
// v12.8: o orçamento soma o Pix da categoria; sem dizer, "R$ 232 de R$ 250" aparecia como estourado
const comPix = ob => (ob.pix > 0 ? `, contando ${brl(ob.pix)} no Pix` : '');
const pct1v = v => `${String(Math.round(v * 10) / 10).replace('.', ',')}%`;
function patrimonioCv(m, dados, ctx, o) {
  const cart = o.carteira;
  if (!cart) return investimentosCv(m, dados, ctx, o);
  const partes = [], modelos = [], gh = !!o.github; // a âncora v10-carteira-visao vem do investimentosCv
  // 0. v11.6 (pedido do Bruno): quanto a carteira vale hoje pelas cotações (o topo é o valor da última atualização)
  const est = secao(() => estimativaCv(o.estimativa, o, cart, modelos));
  if (est) partes.push(est);
  // 0b. v11.7 (pedido do Bruno: seguir a ordem do banco): compra que ainda não liquidou e resgate que ainda não caiu na conta
  const liq = secao(() => {
    const a = o.hoje && aLiquidar(dados, cart, listaAtivos(cart), o.hoje);
    if (!a) return '';
    const nota = [a.aporte ? 'As compras já contam no patrimônio daqui; o banco só mostra depois de liquidar.' : '', a.resgate ? 'O resgate já saiu da carteira e entra no caixa no dia do crédito.' : ''].filter(Boolean).join(' ');
    return secaoCv('A liquidar', { contagem: a.itens.length }) + blocoCv(`<ul class="linhas">${a.itens.map(i => linha(`${esc(i.nome)} <small class="suave">${i.tipo === 'aporte' ? 'compra · entra no banco' : 'resgate · cai na conta'} ${i.ate.slice(8, 10)}/${i.ate.slice(5, 7)}</small>`, esc(brl(i.valor)))).join('')}</ul><p class="cv-legenda">${nota}</p>`);
  });
  if (liq) partes.push(liq);
  // 1. o mapa
  let aloc = null;
  try { aloc = alocacaoVsAlvo(cart); } catch { /* carteira sem estratégia */ }
  if (aloc?.linhas?.length) {
    const ativos = variacaoAtivos(cart).filter(a => a.valor > 0);
    const linhas = aloc.linhas.filter(l => l.atual > 0).sort((a, b) => b.atual - a.atual);
    const W = 358, H = 280, caixas = treemap(linhas.map(l => ({ v: l.atual })), W, H);
    const tiles = linhas.map((l, i) => {
      const r = caixas[i], d = l.pct - l.alvo, perto = Math.abs(d) < 0.5, pequeno = r.w < 86 || r.h < 64;
      const doTipo = ativos.filter(a => a.classe === l.classe).sort((a, b) => b.valor - a.valor);
      modelos.push(detalheCv(`det-classe-${i}`, l.nome, `${linhasDet([['Vale', esc(brl(l.atual))], ['Agora × alvo', `${pct1v(l.pct)} × ${pct1v(l.alvo)}`], [l.falta > 0 ? 'Falta para o alvo' : 'Acima do alvo', esc(brl(Math.abs(l.falta)))]])}
        ${doTipo.length ? `<p class="detalhe-sub">${doTipo.length} ${doTipo.length === 1 ? 'ativo' : 'ativos'}</p>${linhasDet(doTipo.map(a => [a.nome, esc(brl(a.valor)), [a.var != null ? `${a.var < 0 ? '−' : '+'}${pct1v(Math.abs(a.var * 100))} no mês` : '', valorVelho(cart, a.chave)].filter(Boolean).join(' · ')]))}` : ''}
        <p class="cv-texto">${perto ? 'No alvo: segue só o que o plano manda.' : d > 0 ? 'Acima do alvo: o dinheiro novo vai para o que falta, sem vender nada.' : 'Abaixo do alvo: entra na frente na ordem dos aportes.'}${l.tese ? ` ${esc(l.tese)}` : ''}</p>`));
      const nota = perto ? 'no alvo' : `${d > 0 ? '+' : '−'}${String(Math.abs(Math.round(d * 10) / 10)).replace('.', ',')} ${d > 0 ? 'acima' : 'do alvo'}`;
      return `<button type="button" class="tm11 tm11-${i % 7} ${d > 0.5 ? 'acima' : d < -0.5 ? 'abaixo' : ''}" style="left:${(r.x / W * 100).toFixed(2)}%;top:${(r.y / H * 100).toFixed(2)}%;width:${(r.w / W * 100).toFixed(2)}%;height:${(r.h / H * 100).toFixed(2)}%" data-detalhe="det-classe-${i}" aria-label="${esc(l.nome)}: ${pct1v(l.pct)}, alvo ${pct1v(l.alvo)}">
        ${r.w < 58 || r.h < 46 ? '' : pequeno ? `<b class="num">${pct1v(l.pct)}</b><small>${esc(l.nome.split(' ')[0])}</small>` : `<span>${esc(l.nome)}</span><b class="num">${pct1v(l.pct)}</b><small>${nota}</small>`}</button>`;
    }).join('');
    partes.push(secaoCv('Onde está o dinheiro', { id: 'v10-carteira-aloc' }),
      `<div class="mapa11">${tiles}</div><ul class="mapa11-lista">${linhas.map((l, i) => `<li><button type="button" data-detalhe="det-classe-${i}"><i class="tm11-${i % 7}"></i><span>${esc(l.nome)}</span><b class="num">${pct1v(l.pct)}</b><small class="num">${esc(brl0(l.atual))}</small></button></li>`).join('')}</ul><p class="cv-legenda mapa11-leg">cada retângulo do tamanho do que vale · toque para ver os ativos e o alvo</p>`,
      gh ? acoesCv([{ rotulo: 'Revisar estratégia', attr: 'data-revisar-estrategia' }, { rotulo: 'Pesquisar ativo', attr: 'data-pesquisar=""' }]) : '');
  }
  // 1b. v11.10 (A4): a carteira contra o CDI, pela rentabilidade do app do Itaú (o Claude grava dos prints)
  const rc = secao(() => {
    const r = rentabilidadeVsCdi(cart);
    if (!r || !Number.isFinite(r.carteira) || !Number.isFinite(r.cdi)) return '';
    const pc = v => `${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
    const dm = s => (/^\d{4}-\d{2}-\d{2}$/.test(s || '') ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(2, 4)}` : /^\d{4}-\d{2}$/.test(s || '') ? `${MESES[Number(s.slice(5)) - 1].slice(0, 3)}/${s.slice(2, 4)}` : '');
    const abaixo = r.carteira < r.cdi;
    const grafico = r.meses.length >= 2 ? `${linhas([
        { nome: 'Carteira', classe: 's1', valores: r.meses.map(m => m.acumCarteira) },
        { nome: 'CDI', classe: 's2', valores: r.meses.map(m => m.acumCdi) },
      ], { formatoY: v => `${Math.round(v)}%`, dicas: r.meses.map(m => `${dm(m.mes)}: carteira ${pc(m.carteira)} no mês (${pc(m.acumCarteira)} no ano) · CDI ${pc(m.cdi)} (${pc(m.acumCdi)})`),
        rotulosX: r.meses.map((m, i) => ({ i, texto: dm(m.mes) })).filter((_, i, l) => i === 0 || i === l.length - 1 || i % 3 === 0) })}
      <ul class="legenda horizontal"><li><i class="s1"></i>Carteira (acumulado)</li><li><i class="s2"></i>CDI (acumulado)</li></ul>` : '';
    return secaoCv('Carteira × CDI', { link: `<span class="cv-nota">rentabilidade ${esc(r.modalidade)} · Itaú</span>` }) + blocoCv(`
      <div class="cdi11"><div><small>Carteira</small><b class="num">${pc(r.carteira)}</b></div><div><small>CDI</small><b class="num">${pc(r.cdi)}</b></div><div><small>da carteira sobre o CDI</small><b class="num ${abaixo ? 'ruim' : 'bom'}">${r.pctDoCdi != null ? pc(r.pctDoCdi) : '—'}</b></div></div>
      <p class="cv-legenda">${r.de ? `de ${dm(r.de)} ` : ''}${r.ate ? `a ${dm(r.ate)}` : ''}${r.rendimento != null ? ` · ${esc(brl(r.rendimento))} de rendimento` : ''}. ${abaixo ? 'A carteira rendeu menos que o CDI no período: a renda fixa sozinha teria rendido mais.' : 'A carteira rendeu mais que o CDI no período.'}</p>
      ${grafico}`);
  });
  if (rc) partes.push(rc);
  // 2. o que mudou no mês, em degraus: o mês anterior → resgates → aportes → mercado → agora
  const r = resultadoDoMes(cart);
  if (r.base != null && r.patrimonio != null) {
    const passos = [['antes', r.base, 'total'], ['resgates', -(r.resgates || 0), 'cai'], ['aportes', r.aportes || 0, 'sobe'], ['mercado', r.mercado || 0, (r.mercado || 0) < 0 ? 'cai' : 'sobe'], ['agora', r.patrimonio, 'total']];
    const topo = Math.max(r.base, r.patrimonio, r.base + (r.aportes || 0)) * 1.04, Y = v => 128 - (v / topo) * 110;
    let acum = r.base;
    const barras = passos.map(([rot, v, tipo], i) => {
      const x = 14 + i * 66, de = tipo === 'total' ? 0 : acum, ate = tipo === 'total' ? v : acum + v;
      if (tipo !== 'total') acum = ate;
      const y1 = Y(Math.max(de, ate)), alt = Math.max(3, Math.abs(Y(de) - Y(ate)));
      const txt = tipo === 'total' ? `${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : `${v < 0 ? '−' : '+'}${Math.abs(v) >= 1000 ? `${(Math.abs(v) / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : brl0(Math.abs(v)).replace('R$ ', '')}`;
      return `<rect x="${x}" y="${y1.toFixed(1)}" width="48" height="${alt.toFixed(1)}" rx="6" class="dg11 ${tipo}"></rect><text x="${x + 24}" y="${(y1 - 6).toFixed(1)}" text-anchor="middle" class="dg11-v ${tipo}">${esc(txt)}</text><text x="${x + 24}" y="146" text-anchor="middle" class="dg11-r">${rot}</text>`;
    }).join('');
    const frase = (r.resgates || 0) > Math.abs(r.mercado || 0) && r.patrimonio < r.base ? `A queda foi <b>resgate</b> (dinheiro que foi para o caixa e para o plano), não prejuízo: o mercado ${r.mercado < 0 ? `tirou ${esc(brl0(-r.mercado))}` : `rendeu ${esc(brl0(r.mercado))}`}.`
      : `O mercado ${(r.mercado || 0) < 0 ? `tirou ${esc(brl0(-(r.mercado || 0)))}` : `rendeu ${esc(brl0(r.mercado || 0))}`} no mês${r.aportes ? ` e entraram ${esc(brl0(r.aportes))} de aportes` : ''}.`;
    partes.push(secaoCv('O que mudou no mês'), blocoCv(`<svg viewBox="0 0 350 152" class="dg11-svg" role="img" aria-label="De ${esc(brl0(r.base))} a ${esc(brl0(r.patrimonio))}: resgates, aportes e mercado">${barras}</svg><p class="cv-texto">${frase}</p>`));
  }
  // 3. o futuro: o passado (investido) e a projeção do painel (patrimônio, inclui a conta); o marco do 13º/PPR liga e desliga
  const hist = Object.keys(cart.historico_mensal || {}).sort().map(k => valorMes(cart.historico_mensal[k])).filter(v => v > 0).slice(-13);
  const fut = (m.plp?.meses || []).map(x => x.patrimonio).filter(Number.isFinite);
  if (hist.length > 1 && fut.length > 1) {
    const taxa = m.plp?.TAXA_MENSAL || 0.00643;
    const extra = ctx.mesPassou ? 0 : (m.tl?.porDia || []).filter(p => p.dia >= ctx.diaHoje).flatMap(p => p.eventos || []).filter(e => e.valor > 0 && e.status !== 'confirmado' && /13º|ppr/i.test(e.desc)).reduce((s, e) => s + e.valor, 0);
    const futExtra = fut.map((v, k) => v + extra * (1 + taxa) ** (k + 1));
    const todos = [...hist, ...fut, ...(extra ? futExtra : [])], mn = Math.min(...todos) * 0.96, mx = Math.max(...todos) * 1.02;
    const Y = v => 108 - ((v - mn) / (mx - mn || 1)) * 96, xP = i => (i / (hist.length - 1)) * 110, xF = i => 110 + ((i + 1) / fut.length) * 230;
    const caminho = (vals, xf, ini) => `${ini}${vals.map((v, i) => ` L${xf(i).toFixed(1)} ${Y(v).toFixed(1)}`).join('')}`;
    const pPas = `M0 ${Y(hist[0]).toFixed(1)}${hist.slice(1).map((v, i) => ` L${xP(i + 1).toFixed(1)} ${Y(v).toFixed(1)}`).join('')}`;
    const ini = `M110 ${Y(hist[hist.length - 1]).toFixed(1)}`, ult = m.plp.meses[m.plp.meses.length - 1];
    partes.push(secaoCv('Para onde vai', { id: 'v10-carteira-futuro' }), `<section class="bloco-cv fut11">
      ${extra ? `<label class="fut11-marco"><input type="checkbox"><span>Investir o 13º e o PPR (+${esc(brl0(extra))})</span></label>` : ''}
      <p class="fut11-num">Em ${esc(`${ult.mesLabel}/${ult.ano}`.toLowerCase())}: <b class="num sem13">${esc(brl0(fut[fut.length - 1]))}</b>${extra ? `<b class="num com13">${esc(brl0(futExtra[futExtra.length - 1]))}</b>` : ''}</p>
      <svg viewBox="0 0 340 122" class="fut11-svg" role="img" aria-label="Patrimônio dos últimos meses e a projeção até ${esc(String(ult.ano))}">
        <path d="${pPas}" class="f11-pas"></path><path d="${caminho(fut, xF, ini)}" class="f11-fut"></path>${extra ? `<path d="${caminho(futExtra, xF, ini)}" class="f11-extra"></path>` : ''}
        <circle cx="110" cy="${Y(hist[hist.length - 1]).toFixed(1)}" r="4.5" class="f11-pt"></circle><text x="0" y="120" class="f11-t">há 1 ano</text><text x="110" y="120" text-anchor="middle" class="f11-t">hoje</text><text x="340" y="120" text-anchor="end" class="f11-t">${esc(String(ult.ano))}</text>
      </svg>
      <p class="cv-legenda">linha cheia: investido até hoje · tracejada: projeção do painel a ${esc((taxa * 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 }))}% ao mês (inclui a conta) — estimativa, não promessa</p></section>`);
  }
  // 4. a renda que a carteira paga (dividendos mês a mês) e o come-cotas (o contador)
  const meses = Object.keys(cart.historico_mensal || {}).sort().slice(-12);
  const divs = meses.map(k => Number(cart.historico_mensal[k].dividendos) || 0);
  if (divs.some(v => v > 0)) {
    const mx = Math.max(...divs), fechados = divs.slice(0, -1).filter(v => v > 0), media = fechados.length ? fechados.reduce((s, v) => s + v, 0) / fechados.length : divs[divs.length - 1];
    partes.push(secaoCv('Renda da carteira', { id: 'v10-carteira-renda', link: `<span class="cv-nota">média ${esc(brl0(media))}/mês</span>` }),
      blocoCv(`<div class="renda11" role="img" aria-label="Dividendos dos últimos ${divs.length} meses">${divs.map((v, i) => `<i style="height:${Math.max(4, Math.round((v / (mx || 1)) * 100))}%"${i === divs.length - 1 ? ' class="agora"' : ''} data-dica="${esc(rotuloMes(meses[i]).curto)}: ${esc(brl(v))}"></i>`).join('')}</div>
        <p class="cv-texto">${esc(brl(divs[divs.length - 1]))} em ${esc(rotuloMes(meses[meses.length - 1]).curto)}${r.emAndamento ? ' até agora' : ''}. FIIs pagam isento de IR: é renda líquida.</p>`));
  }
  const cc = comeCotas(o.hoje || hojeBrasil(), cart);
  if (cc) partes.push(`<p class="ok-cv cc11">${icTom('info')}<span><b>${cc.data.slice(8, 10)}/${cc.data.slice(5, 7)}: come-cotas nos ${cc.fundos} fundos de renda fixa</b><small>No último dia útil de maio e de novembro esses fundos adiantam o IR: o valor líquido cai um pouco. É imposto, não perda.</small></span></p>`);
  // 5. o resto da Carteira de antes: seus ativos, próximo passo, projeção de cada ativo, metas, movimentar, Tudo do painel
  partes.push(investimentosCv(m, dados, ctx, o), ...modelos);
  return partes.join('');
}

// ---------- v11.3 (Repaginação 360, Meia-noite): o Plano — o lugar das Análises e do "Tudo do painel" ----------
// A revisão do mês (os 5 números do consultor), a sobra com destino (com a conferência do mês que vem), os potes (metas,
// reserva, dólar), a linha do tempo das decisões (passos do plano com Feito) e "O Claude notou". Depois, o que as Análises
// tinham (análises do Claude, alertas, mercado, conferir, meses fechados e o Tudo do painel); a nota de saúde sai.
function planoCv(m, dados, ctx, o) {
  const cart = o.carteira, gh = !!o.github, hoje = o.hoje || hojeBrasil(), partes = [], modelos = [];
  const ddmmIso = iso => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
  // 1. a revisão do mês
  let rev = [];
  try { rev = revisaoDoMes(m, dados, cart, ctx, o.hoje || undefined); } catch { /* sem motor */ }
  if (rev.length) {
    const fmt = x => (x.pct != null ? pct1v(x.pct * 100) : x.meses != null ? `${String(Math.round(x.meses * 10) / 10).replace('.', ',')} meses` : x.dif != null ? brl0(Math.abs(x.dif)) : brl0(x.valor));
    const exp = {
      poup: x => [[['Sobra projetada do mês', esc(brl(m.c.saldoProj ?? m.c.saldo))], ['Entrou no mês', esc(brl(m.c.receitas))]], 'Taxa de poupança: quanto do que entrou sobra. Consultores olham a média do ano — meses com 13º e PPR puxam para cima.'],
      pl: x => [[['Patrimônio líquido', esc(brl(x.valor))], ['Investido', esc(brl(m.c.patInvest ?? 0))], ['Na conta', esc(brl(m.c.caixa ?? 0))], x.faturas > 0 && ['Fatura do cartão a pagar', esc(brl(-x.faturas))]].filter(Boolean), 'Tudo o que vocês têm (investido e conta) menos o que devem (a fatura). Vale olhar a direção a cada fechamento.'],
      res: x => [[['Guardado', esc(brl(x.atual))], ['Meta', esc(brl(x.alvo))], x.custo && ['Custo da família por mês (média dos meses fechados)', esc(brl(x.custo))], ['Só as contas fixas por mês', esc(brl(m.c.fixas)), `${String(Math.round((x.atual / m.c.fixas) * 10) / 10).replace('.', ',')} meses`]].filter(Boolean), 'Quantos meses a família vive só com a reserva, gastando como gasta hoje (contas, cartão e o resto). O comum é de 3 a 6 meses. Fica em liquidez diária para não precisar de cheque especial.'],
      cart: x => [[['Fatura até agora', esc(brl(m.c.itau))], ['Meta do mês', esc(brl(limiteDoCartao(dados)))]], 'Acima de 80% o mês aperta; acima de 100% a fatura come a sobra do mês que vem.'],
      ritmo: x => [[['Gasto livre até o dia ' + x.dia, esc(brl(x.gasto))], ['O ritmo que fecha na meta', esc(brl(x.ideal))]], x.dif > 0 ? `Está ${brl0(x.dif)} acima do ritmo: o que passar disso sai da sobra.` : 'Dentro do ritmo.'],
    };
    partes.push(secaoCv('Como estamos', { link: '<span class="cv-nota">revisão do mês</span>' }), `<div class="sinais11">${rev.map(x => {
      const [ls, nota] = exp[x.id](x);
      modelos.push(detalheCv(`det-rev-${x.id}`, `${x.rotulo}: ${fmt(x)}${x.id === 'ritmo' ? (x.dif > 0 ? ' acima do ritmo' : ' abaixo do ritmo') : ''}`, `${linhasDet(ls)}<p class="cv-texto">${esc(nota)}</p>`));
      return `<button type="button" class="sinal11 tom-${x.tom}" data-detalhe="det-rev-${x.id}"><span><i></i>${esc(x.rotulo)}</span><b class="num">${esc(fmt(x))}</b><small>${esc(x.sub)}</small></button>`;
    }).join('')}</div>`);
  }
  // 2. a sobra com destino: os aportes do plano e se eles cabem no pior dia do mês que vem
  let sd = null;
  try { sd = cart ? sobraComDestino(m, dados, cart, ctx) : null; } catch { /* sem plano */ }
  if (sd?.destinos.length) {
    const depois = sd.piso != null ? sd.piso - sd.total : null;
    partes.push(secaoCv('Para onde vai a sobra', { link: `<span class="cv-nota">${esc(brl(sd.total))} do plano</span>` }), blocoCv(`${listaCv(sd.destinos.map(d => linhaCv({ titulo: d.titulo, sub: d.quando ? (d.quando < hoje ? `era ${ddmmIso(d.quando)}` : `até ${ddmmIso(d.quando)}`) : sd.dia ? (sd.dia <= ctx.diaHoje ? 'já dá para fazer' : `a partir do dia ${sd.dia}`) : '', valor: esc(brl(d.valor)) })))}
      ${depois != null ? `<p class="sobra11 ${depois < 0 ? 'cai' : ''}"><span>Pior dia dos próximos 12 meses${sd.mesPior ? ` (${esc(sd.mesPior.toLowerCase())})` : ''} depois dos aportes</span><b class="num">${esc(brl(depois))}</b></p>` : ''}
      ${(() => { try { const oa = ondeAplicar(m, dados, cart, ctx); return oa?.modo === 'aplicar' ? `<p class="sobra11"><span>Além do plano, sobra para aplicar</span><b class="num">${esc(brl(oa.valor))}</b></p>${linkCv('Onde pôr', 'data-ir-aba="mais/sobra"')}` : ''; } catch { return ''; } })()}
      ${sd.divisao ? `<p class="sugestao11"><b>Sugestão do app:</b> ${esc(sd.divisao.passo.titulo)} com ${esc(brl0(sd.divisao.agora))} agora e ${esc(brl0(sd.divisao.depois))} no mês que vem. O pior dia dos próximos 12 meses fica em ${esc(brl0(sd.divisao.piso))}.</p>` : !sd.planoPassa ? `<p class="cv-nota">Cabe: os aportes não deixam a conta abaixo da folga de ${esc(brl0(sd.folga))}.</p>` : `<p class="cv-nota">Não cabe inteiro: faltam ${esc(brl0(sd.planoPassa))} para manter a folga de ${esc(brl0(sd.folga))} na conta.</p>`}`));
  }
  // 3. os potes: as metas, a reserva e o dólar
  const potes = [];
  let metas = [];
  try { metas = cart ? progressoMetas(cart, hoje) : []; } catch { /* sem metas */ }
  const r = cart ? reserva(cart) : null;
  if (r?.alvo) potes.push({ nome: 'Reserva', valor: brl(r.atual), pct: r.atual / r.alvo, sub: r.atual >= r.alvo ? 'completa' : `faltam ${brl0(r.alvo - r.atual)}` });
  let aloc = null;
  try { aloc = cart ? alocacaoVsAlvo(cart) : null; } catch { /* sem estratégia */ }
  const dl = aloc?.linhas.find(l => l.classe === 'dolar');
  if (dl?.alvo) potes.push({ nome: 'Dólar', valor: pct1v(dl.pct), pct: dl.pct / dl.alvo, sub: `alvo ${pct1v(dl.alvo)}${cart.meta_dolarizacao?.prazo ? ` até ${mesCurto(cart.meta_dolarizacao.prazo)}` : ''}` });
  metas.forEach(mt => potes.push({ nome: mt.nome, valor: brl(mt.atual), pct: mt.pct, sub: mt.concluida ? 'meta alcançada' : mt.porMes ? `${brl0(mt.porMes)}/mês até ${mesCurto(mt.prazo)}` : `faltam ${brl0(mt.falta)}`, attr: gh ? `data-meta="${esc(mt.id)}"` : '' }));
  if (potes.length || gh) partes.push(secaoCv('Metas', { contagem: potes.length || null, link: gh ? linkCv('Nova meta', 'data-meta="nova"') : '' }), `<div class="potes11">${potes.map(p => `<${p.attr ? 'button type="button"' : 'div'} class="pote11" ${p.attr || ''}><span>${esc(p.nome)}</span><b class="num">${esc(p.valor)}</b><i class="tr11"><i style="width:${Math.max(3, Math.min(100, Math.round(p.pct * 100)))}%"></i></i><small>${esc(p.sub)}</small></${p.attr ? 'button' : 'div'}>`).join('')}${gh ? '<button type="button" class="pote11 novo" data-meta="nova">+ Nova meta<small>apê, viagem: quanto e até quando</small></button>' : ''}</div>`);
  // 4. o que há para fazer, numa lista só (v14.1, fazer.js): contas vencidas, passos do plano e o que o Claude anotou
  const passos = cart?.plano_acao?.passos || [], lim = new Date(Date.parse(`${hoje}T12:00:00Z`) + 7 * 864e5).toISOString().slice(0, 10);
  let itens = [];
  try { itens = paraFazer(dados, cart, hoje, { vencidas: ctx.mesPassou && gh ? [] : proximasContas(m, dados, o.agora || new Date(), { vencidas: true }).filter(x => x.vencida) }); } catch (e) { console.warn('Para fazer:', e); }
  const grupo = (titulo, lista, urg) => (lista.length ? `<p class="gr11">${titulo}</p><div class="passos11">${lista.map((x, i) => {
    const det = x.nota ? `det-fazer-${titulo.length}-${i}` : '', q = x.quando;
    if (det) modelos.push(detalheCv(det, x.titulo, `<p class="cv-texto">${esc(x.nota)}</p><p class="cv-nota">Anotação do Claude${q ? ` · ${ddmmIso(q)}${q.slice(0, 4) !== hoje.slice(0, 4) ? `/${q.slice(0, 4)}` : ''}` : ''}</p>`));
    const sub = [x.feito || (q ? `${q < hoje ? 'era ' : ''}${ddmmIso(q)}${q.slice(0, 4) !== hoje.slice(0, 4) ? `/${q.slice(2, 4)}` : ''}` : ''), x.valor ? brl(x.valor) : '', x.tipo === 'pendencia' && !x.feito ? 'do Claude' : ''].filter(Boolean).map(esc).join(' · ');
    const acao = x.tipo === 'conta' ? ['Paguei', `data-pagar="${esc(x.ref)}"`] : x.tipo === 'passo' ? (x.n != null ? ['Feito', `data-passo="${esc(x.n)}"`] : null) : [x.feito ? 'Tirar' : 'Feito', `data-pendencia="${x.indice}"`];
    return `<div class="passo11 ${urg ? 'urg' : ''}">${det ? `<button type="button" class="passo11-txt" data-detalhe="${det}">` : ''}<span><b>${esc(x.titulo)}</b><small>${sub}</small></span>${det ? '</button>' : ''}${gh && acao ? `<button type="button" class="li-acao principal" ${acao[1]}>${acao[0]}</button>` : ''}</div>`;
  }).join('')}</div>` : '');
  // v14.0: abrir o mês novo, ou levar para a revisão o que o app fechou
  const rever = mesARevisar(dados), fechar = !gh ? null : ctx.mesPassou ? [`Abrir ${MESES[ctx.mes % 12]}`, 'o mês já acabou', 'data-virar-mes', 'Abrir'] : rever ? [`Revisar ${MESES[Number(rever.periodo.slice(5)) - 1]} com o Claude`, 'o app já fechou o mês', 'data-levar-claude', 'Levar'] : null;
  const feitos = passos.filter(p => /conclu/i.test(p.status || '')).length, totalP = passos.filter(p => !/cancel/i.test(p.status || '')).length;
  if (itens.length || fechar) {
    const vivos = itens.filter(x => !x.feito), semana = vivos.filter(x => x.quando && x.quando <= lim), depois = vivos.filter(x => !semana.includes(x));
    const todos = !!o.abertos?.has('fazer'), cabem = todos ? depois : depois.slice(0, 4);
    partes.push(secaoCv('Para fazer', { id: 'v10-analises-decisoes', contagem: vivos.length || null, link: totalP ? `<span class="cv-nota">plano: ${feitos} de ${totalP} feitos</span>` : '' }), `<i class="prog11"><i style="width:${totalP ? Math.round((feitos / totalP) * 100) : 0}%"></i></i>`,
      fechar ? `<div class="passos11"><div class="passo11 urg"><span><b>${esc(fechar[0])}</b><small>${fechar[1]}</small></span><button type="button" class="li-acao principal" ${fechar[2]}>${fechar[3]}</button></div></div>` : '',
      grupo('Agora', semana.filter(x => x.quando < hoje), true), grupo('Esta semana', semana.filter(x => x.quando >= hoje), false), grupo('Depois', cabem, false),
      depois.length > 4 ? linkCv(todos ? 'Ver menos' : `Ver todas (${depois.length})`, `data-${todos ? 'fechar' : 'abrir'}="fazer"`) : '',
      grupo('Parece feito', itens.filter(x => x.feito), false));
  }
  // 5. o Claude notou: o que pede decisão, com o número na frente (estratégia, caixa, orçamento, bancário, contador)
  const notas = [];
  if (aloc) {
    const fora = [...aloc.linhas].filter(l => l.atual > 0 || l.alvo > 0).sort((a, b) => Math.abs(b.pct - b.alvo) - Math.abs(a.pct - a.alvo));
    const acima = fora.find(l => l.pct - l.alvo > 2), abaixo = fora.find(l => l.alvo - l.pct > 2);
    if (acima) notas.push([`+${String(Math.round((acima.pct - acima.alvo) * 10) / 10).replace('.', ',')} pts`, `${acima.nome} acima do alvo`, `${pct1v(acima.pct)} contra ${pct1v(acima.alvo)}: o dinheiro novo vai para o que falta, sem vender nada.`]);
    if (abaixo) notas.push([`−${String(Math.round((abaixo.alvo - abaixo.pct) * 10) / 10).replace('.', ',')} pts`, `${abaixo.nome} abaixo do alvo`, `${pct1v(abaixo.pct)} hoje; faltam ${brl0(abaixo.falta)} para ${pct1v(abaixo.alvo)}.`]);
  }
  // v12.9: o plano diz com que fatura contou; se o ritmo foge disso, os aportes dele pedem revisão
  const cc0 = cart?.plano_acao?.contou_com, ritmoF = m.c?.itauProjetado || 0;
  if (!ctx.mesPassou && cc0?.mes === dados.periodo && cc0.fatura > 0 && Math.abs(ritmoF - cc0.fatura) >= Math.max(300, cc0.fatura * 0.1))
    notas.push([brl0(ritmoF), 'A fatura saiu do que o plano contava', `O plano contou com ${brl0(cc0.fatura)}. ${ritmoF > cc0.fatura ? 'Os aportes marcados podem não caber: peça ao Claude para rever antes de investir.' : 'Sobra mais do que ele contava: peça ao Claude para rever os aportes.'}`]);
  // v12.8: parado é o que fica depois dos aportes do plano (a mesma conta da sobra), não o saldo que já tem destino
  const parado = m.p12?.meses?.length && sd?.piso != null ? sd.piso - sd.total : 0;
  if (parado >= 5000) notas.push([brl0(parado), 'Dinheiro parado na conta', 'É o menor saldo do próximo ano, já sem os aportes do plano: parte pode render em vez de ficar na conta.']);
  let orc = [];
  try { orc = orcamentoDoMes(dados, ctx).filter(x => x.pct >= 1); } catch { /* sem orçamento */ }
  if (orc.length) notas.push([String(orc.length), `${orc.length === 1 ? 'Categoria passou' : 'Categorias passaram'} do orçamento`, `a que mais passou: ${orc[0].nome} (${brl0(orc[0].gasto)} de ${brl0(orc[0].limite)}).`]);
  let dsc = null;
  try { dsc = ctx.mesPassou ? null : descasamento(m, dados); } catch { /* sem agenda */ }
  if (dsc?.sugestao) notas.push([`dia ${dsc.venc}`, 'A fatura vence antes do dinheiro entrar', `Bancário: mudar o vencimento para o dia ${dsc.sugestao} tira a conta do negativo (e do cheque especial) todo mês.`]);
  const dobro = ctx.mesPassou ? [] : cobrancasEmDobro(dados);
  if (dobro.length) notas.push([brl0(dobro.reduce((t, x) => t + x.valor, 0)), dobro.length === 1 ? `${nomeCurto(dobro[0].descricao)} pode estar em dobro no cartão` : `${dobro.length} compras podem estar em dobro no cartão`, `${dobro.map(textoDobro).join('; ')}. Confira na fatura do Itaú; está em Mês › Cartão.`]);
  const cc = cart ? comeCotas(hoje, cart) : null;
  if (cc) notas.push([ddmmIso(cc.data), 'Come-cotas nos fundos de renda fixa', 'Contador: no último dia útil de maio e novembro esses fundos adiantam o IR. O líquido cai um pouco; é imposto, não perda.']);
  // v14.1: os alertas do motor na mesma lista (o do cartão e o do salário são os números do Mês e do Mais)
  for (const a of (m.alertas || []).filter(a => !/^(Cart[ãa]o projetado|Sal[áa]rio não cobre)/.test(a.titulo))) notas.push(['Alerta', a.titulo, a.texto || '']);
  if (notas.length) partes.push(secaoCv('Vale olhar', { id: 'v10-analises-olhar', contagem: notas.length }), `<div class="notou11">${notas.map(([n, t, s]) => `<div><b class="num">${esc(n)}</b><span><b>${esc(t)}</b><small>${esc(s)}</small></span></div>`).join('')}</div>`);
  // 6. o que as Análises tinham (sem a nota de saúde): análises do Claude, alertas, mercado, conferir, meses fechados, Tudo do painel
  partes.push(analisesCv(m, dados, ctx, o), ...modelos);
  return partes.join('');
}

function analisesCv(m, dados, ctx, o) {
  const cart = o.carteira;
  const partes = [], modelos = [];
  // análises do Claude: um cartão por análise, a mais nova primeiro
  const tons = { alerta: 'ruim', atencao: 'atencao', dica: 'ideia', conquista: 'bom', info: 'info' };
  const validas = (l, de) => (Array.isArray(l) ? l.filter(a => a && (a.titulo || a.texto)).map(a => ({ ...a, de })) : []);
  const lista = [...validas(dados.analises, 'caixa'), ...validas(cart?.analises, 'carteira')].sort((a, b) => String(b.data || '').localeCompare(String(a.data || '')));
  // v11.14 (A2): só as abertas no carrossel — as dos últimos 30 dias que o Claude não marcou como resolvidas; as outras
  // (eram 46) numa dobra "Anteriores", com título e data
  const desde = new Date(Date.parse(`${o.hoje || hojeBrasil()}T12:00:00Z`) - 30 * 864e5).toISOString().slice(0, 10);
  // v12.9: à vista só a rodada mais nova de cada lado (caixa, carteira): as velhas traziam conselho já cancelado
  const ultima = { caixa: '', carteira: '' };
  for (const a of lista) if (!a.resolvida && String(a.data || '') > ultima[a.de]) ultima[a.de] = String(a.data);
  const abertas = lista.filter(a => !a.resolvida && String(a.data || '') >= desde && a.data === ultima[a.de]), anteriores = lista.filter(a => !abertas.includes(a));
  if (anteriores.length) modelos.push(detalheCv('det-analises-anteriores', `Análises anteriores (${anteriores.length})`, listaCv(anteriores.map(a => linhaCv({ icone: tomTile(tons[a.tipo] || 'info'), titulo: a.titulo || '', sub: esc([a.data ? ddmm(a.data) : '', a.de === 'carteira' ? 'carteira' : 'caixa', a.resolvida ? 'resolvida' : ''].filter(Boolean).join(' · ')) })))));
  if (lista.length) {
    partes.push(secaoCv('Do Claude', { contagem: abertas.length || null, link: anteriores.length ? linkCv(`Anteriores (${anteriores.length})`, 'data-detalhe="det-analises-anteriores"') : '' }),
      abertas.length ? '' : blocoCv('<p class="cv-nota">Nenhuma análise nova nos últimos 30 dias.</p>'));
    if (abertas.length) partes.push(carrosselCv(abertas.map(a => `<article class="analise-cv tom-${tons[a.tipo] || 'info'}">
        <span class="an-topo">${tomTile(tons[a.tipo] || 'info')}<small>${a.de === 'carteira' ? 'Carteira · ' : ''}${a.data ? esc(ddmm(a.data)) : ''}</small></span>
        <b>${esc(a.titulo || '')}</b>${a.texto ? `<p>${esc(a.texto)}</p>` : ''}${a.acao ? `<p class="an-acao"><b>O que fazer:</b> ${esc(a.acao)}</p>` : ''}
      </article>`), 'Análises do Claude'));
  }
  // v11.29: a análise 360 — o cenário do dia (um cartão por tema; tocar abre tudo e a fonte), a carteira, o plano e o que fazer
  const am = cart?.analise_mercado || {};
  const cen = Array.isArray(am.cenario) ? am.cenario.filter(t => t && (t.titulo || t.leitura)) : [];
  const fazer = (Array.isArray(am.o_que_fazer) ? am.o_que_fazer : []).filter(t => typeof t === 'string' && t.trim());
  const resumo360 = [['Sua carteira', am.carteira], ['No plano', am.plano]].filter(([, t]) => typeof t === 'string' && t.trim());
  const ver = VEREDITOS.includes(am.veredito?.tom) && typeof am.veredito.texto === 'string' ? am.veredito : null;
  // v12.9: à vista só o veredito e o que fazer; o porquê, os propósitos, o cenário e o ativo por ativo abrem no toque
  const inteira = !!o.abertos?.has('analise360'), merc = am.ativos || [];
  const temMais = cen.length || resumo360.length || merc.length || (ver && (ver.porque || ver.propositos));
  const botao = temMais && (ver || fazer.length) ? linkCv(inteira ? 'Ver menos' : 'Ver a análise inteira', `data-${inteira ? 'fechar' : 'abrir'}="analise360"`) : '';
  const tudo = inteira || !botao;
  if (cen.length || fazer.length || resumo360.length || ver) {
    partes.push(secaoCv('Mercado hoje', { id: 'v10-analises-cenario', contagem: am.data_geral ? ddmm(am.data_geral) : null }));
    if (resumo360.length || fazer.length || ver) partes.push(blocoCv(`${ver ? `<p class="cv-resumo">${chip(TOM_VEREDITO[ver.tom], ROTULO_VEREDITO[ver.tom])}</p><p class="cv-texto">${comNegrito(ver.texto)}</p>${tudo && typeof ver.porque === 'string' && ver.porque.trim() ? `<p class="cv-texto"><b>Por quê:</b> ${comNegrito(ver.porque)}</p>` : ''}${Object.entries(PROPOSITOS).filter(([k]) => tudo && typeof ver.propositos?.[k] === 'string' && ver.propositos[k].trim()).map(([k, nome]) => `<p class="cv-texto"><b>${nome}:</b> ${comNegrito(ver.propositos[k])}</p>`).join('')}` : ''}${(tudo ? resumo360 : []).map(([t, x]) => `<p class="cv-texto"><b>${t}:</b> ${comNegrito(x)}</p>`).join('')}${fazer.length ? `<p class="cv-texto"><b>O que fazer:</b></p>${listaCv((tudo ? fazer : fazer.slice(0, 4)).map(t => linhaCv({ icone: tomTile('ideia'), titulo: t })))}` : ''}${botao}`));
    if (tudo && cen.length) partes.push(carrosselCv(cen.map((t, i) => {
      const tema = TEMAS_360[t.tema] || t.tema || 'Mercado', titulo = t.titulo || tema;
      modelos.push(detalheCv(`det-cen-${i}`, titulo, `${t.numero ? `<p class="cv-resumo"><b>${esc(t.numero)}</b> <span class="suave">${esc(tema)}</span></p>` : ''}
        ${t.leitura ? `<p class="cv-texto">${comNegrito(t.leitura)}</p>` : ''}${t.efeito ? `<p class="cv-texto"><b>Na sua carteira:</b> ${comNegrito(t.efeito)}</p>` : ''}
        <p class="cv-nota">${esc([t.fonte, t.data ? ddmm(t.data) : ''].filter(Boolean).join(' · '))}</p>`));
      return `<article class="analise-cv tom-info" role="button" tabindex="0" data-detalhe="det-cen-${i}" aria-label="${esc(`${titulo} — ler tudo`)}">
        <span class="an-topo">${tomTile('info')}<small>${esc(tema)}${t.data ? ` · ${esc(ddmm(t.data))}` : ''}</small></span>
        <b>${esc(titulo)}</b><p>${t.numero ? `<b>${esc(t.numero)}</b> · ` : ''}${comNegrito(t.leitura || '')}</p>${t.efeito ? `<p class="an-acao"><b>Na carteira:</b> ${comNegrito(t.efeito)}</p>` : ''}
      </article>`;
    }), 'Mercado hoje'));
  }
  // mercado: um cartão por ativo, o que pede ação primeiro; tocar abre a ação inteira e o porquê
  if (tudo && merc.length) {
    partes.push(secaoCv('Mercado', { id: 'v10-analises-mercado', contagem: merc.length }), carrosselCv([...merc].sort((a, b) => ORDEM_TOM[tomMercado(a.urgencia)] - ORDEM_TOM[tomMercado(b.urgencia)]).map((a, i) => {
      const tom = tomMercado(a.urgencia);
      modelos.push(detalheCv(`det-merc-${i}`, a.n, `<p class="cv-resumo">${chip(tom, ROTULO_MERCADO[tom])}${a.classe ? ` <span class="suave">${esc(a.classe)}</span>` : ''}</p>
        ${typeof a.dm === 'number' || RESULTADO_ATIVO[a.resultado] ? linhasDet([typeof a.dm === 'number' && ['No mês', sinal(a.dm)], typeof a.dm === 'number' && a.bench && [a.bench, sinal(a.benchm)], RESULTADO_ATIVO[a.resultado] && ['Resultado', RESULTADO_ATIVO[a.resultado]]]) : ''}
        <p class="cv-texto"><b>Ação:</b> ${comNegrito(a.acao || '')}</p>${a.expl ? `<p class="cv-texto">${comNegrito(a.expl)}</p>` : ''}
        <p class="cv-nota">Opinião do Claude a partir da sua estratégia e do mercado${a.data_ref ? ` em ${esc(ddmm(a.data_ref))}` : ''} — não é recomendação profissional.</p>`));
      return cartaoCv({
        codigo: codigoAtivo(a.n), nome: a.classe || a.n, classe: `mercado tom-${tom}`, destaque: i === 0, attr: `data-detalhe="det-merc-${i}"`,
        topo: chip(tom, ROTULO_MERCADO[tom]),
        valor: typeof a.dm === 'number' ? `${sinal(a.dm)}<small> no mês</small>` : '',
        rodape: `<span>${comNegrito(a.acao || '')}</span>`,
      });
    }), 'Mercado'), '<p class="cv-nota fora">Opinião do Claude a partir da sua estratégia e do mercado — não é recomendação profissional.</p>');
  }
  // conferir caixa × carteira
  if (cart) {
    let itens = [];
    try { itens = itensConferencia(m, dados, cart, ctx); } catch { /* sem conferência */ }
    const pend = [...itens.filter(i => i.tom === 'ruim'), ...itens.filter(i => i.tom === 'atencao')], certos = itens.filter(i => !pend.includes(i));
    if (itens.length) partes.push(secaoCv('Conferir caixa × carteira', { id: 'v10-analises-conferir', contagem: pend.length ? `${pend.length} a ver` : null }), blocoCv(`${listaCv((o.abertos?.has('conferir') ? pend : pend.slice(0, 2)).map(i => linhaCv({ icone: tomTile(i.tom), titulo: i.titulo, sub: i.texto || '' })))}${pend.length > 2 && !o.abertos?.has('conferir') ? linkCv(`Ver os ${pend.length}`, 'data-abrir="conferir"') : ''}${certos.length ? `<p class="ok-cv">${icTom('bom')}<span><b>${certos.length} ${certos.length === 1 ? 'ponto bate' : 'pontos batem'}</b><small>${esc(certos.map(i => i.titulo).join(' · '))}</small></span></p>` : ''}`));
  }
  const hist = secao(() => fechadosCv(dados));
  if (hist) partes.push(secaoCv('Meses fechados', { id: 'v10-analises-historico' }), blocoCv(hist));
  partes.push(...modelos);
  return partes.join('');
}

// v9.28: os gráficos no Carvão (carvao.js: areaCv, colunasCv) com os mesmos dados e dicas de antes
function curvaCv({ tl }, ctx) {
  const pontos = tl.porDia.map(p => {
    const sem = SEMANA[new Date(ctx.ano, ctx.mes - 1, p.dia).getDay()];
    const evs = p.eventos.filter(e => Math.abs(e.valor) >= 1).slice(0, 3).map(e => `${nomeCurto(e.desc)} ${e.valor > 0 ? '+' : ''}${brl(e.valor)}`);
    return { x: p.dia, y: p.saldo, dica: `${pad(p.dia)}/${pad(ctx.mes)} (${sem}) · saldo ${brl(p.saldo)}${evs.length ? ` · ${evs.join(' · ')}` : ''}` };
  });
  return areaCv(pontos, { hojeX: ctx.mesPassou ? null : ctx.diaHoje, fim: true, rotulosX: [1, 8, 15, 22, ctx.dias].map(d => ({ x: d, texto: String(d) })), rotulo: 'Saldo da conta dia a dia. Toque ou arraste para ver cada dia.' });
}
function fechadosCv(dados) {
  const lista = (dados.mesesFechados || []).filter(m => m.resultado && typeof m.resultado.saldo === 'number').slice(-8);
  if (!lista.length) return '';
  return colunasCv(lista.map(m => ({ rotulo: MES3[Number(m.periodo.split('-')[1]) - 1], valor: m.resultado.saldo, dica: `${m.periodoLabel || m.periodo}: ${m.resultado.saldo >= 0 ? '+' : ''}${brl(m.resultado.saldo)}` })),
    { formato: v => compacto(v), rotulo: 'Sobra de cada mês fechado' });
}

// v11.1–11.3: as telas da Meia-noite (o Cartão mora no Mês; a tela dele só abre por fora, como antes)
export const TELAS_CV = { mes: mesCv, cartao: cartaoTelaCv, carteira: patrimonioCv, analises: planoCv };


// ---------- v9.11: seletor de mês (Caixa e Cartão; o Início fica sempre em hoje) ----------
// Passado = o que ficou no fechamento (mesesFechados: totais, compras do app, anotação), corrigível. Futuro = a projeção do
// painel (p12 e próximas faturas); o que se muda num mês que vem vale só para ele (valoresConhecidos / agendado).
const somaMes = (ym, n) => { const [a, m] = ym.split('-').map(Number), t = a * 12 + m - 1 + n; return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`; };
const nomeMes = ym => `${maiuscula(MESES[Number(ym.slice(5)) - 1])} ${ym.slice(0, 4)}`;
export function mesesDoSeletor(dados, m) {
  const passados = (dados.mesesFechados || []).map(x => x.periodo).filter(p => p < dados.periodo).sort();
  const futuros = Math.max(m?.p12?.meses?.length || 0, (m?.cf?.meses || []).filter(x => x.chave > dados.periodo).length);
  return [...passados, dados.periodo, ...Array.from({ length: futuros }, (_, i) => somaMes(dados.periodo, i + 1))];
}
export function seletorMes(dados, m, mesVer) {
  const lista = mesesDoSeletor(dados, m);
  const atual = mesVer || dados.periodo, i = lista.indexOf(atual);
  const tipo = atual === dados.periodo ? (hojeBrasil().slice(0, 7) > dados.periodo ? 'falta fechar' : 'este mês') : atual < dados.periodo ? 'fechado' : 'projeção';
  const seta = (alvo, rot, d) => `<button type="button" class="sm-seta" ${alvo ? `data-mes-ver="${alvo}"` : 'disabled'} aria-label="${rot}">${svg(d)}</button>`;
  return `<div class="seletor-mes${mesVer ? ' fora' : ''}" role="group" aria-label="Mês">
    ${seta(lista[i - 1], 'Mês anterior', '<path d="m15 18-6-6 6-6"/>')}
    <span class="sm-mes" aria-live="polite"><b>${nomeMes(atual)}</b><small>${tipo}</small></span>
    ${seta(lista[i + 1], 'Próximo mês', '<path d="m9 18 6-6-6-6"/>')}
  </div>${mesVer ? '<button type="button" class="link sm-hoje" data-mes-ver="">Voltar para o mês aberto</button>' : ''}`;
}

export function telaDoMes(aba, mes, m, dados, opcoes = {}) {
  const gh = !!opcoes.github, nome = nomeMes(mes);
  if (mes < dados.periodo) {
    const f = (dados.mesesFechados || []).find(x => x.periodo === mes);
    if (!f) return `<section class="cartao"><p class="cartao-sub">${esc(nome)} não está no histórico deste painel.</p></section>`;
    const r = f.resultado || {};
    const corrigir = gh ? `<button type="button" class="botao-sec" data-mes-fechado="${esc(mes)}">Corrigir este mês</button>` : '';
    if (aba === 'cartao') {
      const compras = f.lancamentosApp || [];
      return `<section class="cartao hero"><p class="rotulo">Fatura do Itaú · ${esc(nome)}</p>
        <p class="hero-valor">${Number.isFinite(f.itau) ? brl(f.itau) : '—'}</p>
        <p class="hero-sub">Mês fechado${f.editadoApp ? ' · corrigido no app' : ''}. O detalhe por categoria fica em Cartão › Gastos (histórico).</p>${corrigir}</section>
        ${compras.length ? `<section class="cartao"><div class="cartao-topo"><h2>Lançadas pelo app</h2></div>
          <ul class="linhas">${compras.map(c => `<li><span class="com-ic">${iconeCategoria(c.cat || 'Others', 'peq')}${esc(c.descricao)} <small class="suave">${esc(String(c.data).slice(8, 10))}/${esc(String(c.data).slice(5, 7))}</small></span><b>${brl(c.valor)}</b></li>`).join('')}</ul></section>` : ''}`;
    }
    return `<section class="cartao hero"><p class="rotulo">Sobra de ${esc(nome)}</p>
      <p class="hero-valor${(r.saldo ?? 0) < 0 ? ' ruim' : ''}">${brl(r.saldo ?? 0)}</p>
      <p class="hero-sub">Mês fechado${f.fechadoEm ? ` em ${esc(f.fechadoEm.split('-').reverse().join('/'))}` : ''}${f.editadoApp ? ' · corrigido no app' : ''}.</p>${corrigir}</section>
      <section class="cartao"><ul class="linhas">
        ${linha('Entrou', brl(r.receitaTotal ?? 0), 'bom')}${linha('Contas fixas', brl(-(r.fixasTotal ?? 0)))}${linha('Variáveis (com o cartão)', brl(-(r.variaveisTotal ?? 0)))}
        ${Number.isFinite(f.itau) ? linha('Fatura do Itaú <small class="suave">já dentro das variáveis</small>', brl(f.itau), 'suave') : ''}${Number.isFinite(r.saldoSalario) ? linha('Só com o salário', brl(r.saldoSalario), r.saldoSalario < 0 ? 'ruim' : '') : ''}
      </ul>${f.notas ? `<details class="dobra"><summary><span>Anotação do mês</span></summary><p class="nota">${esc(f.notas)}</p></details>` : ''}</section>`;
  }
  // futuro
  if (aba === 'cartao') {
    const cf = m?.cf && { ...m.cf, meses: (m.cf.meses || []).filter(x => x.chave === mes) };
    return (cf?.meses.length ? proximasFaturas({ cf }, dados, new Set([`fatura:${mes}`]), gh) : `<section class="cartao"><p class="cartao-sub">Nada comprometido ainda na fatura de ${esc(nome)}.</p></section>`)
      + '<p class="nota">Compras novas entram na fatura do mês em que você comprar; parcelas e recorrentes já aparecem aqui. Toque numa parcela para mudar.</p>';
  }
  const i = mesesEntre(dados.periodo, mes) - 1;
  const x = m?.p12?.meses?.length ? resumoMeses(m.p12.meses)[i] : null;
  if (!x) return `<section class="cartao"><p class="cartao-sub">A projeção do painel não chega a ${esc(nome)}.</p></section>`;
  const conhecidos = dados.valoresConhecidos || [];
  const itemDe = desc => {
    for (const lista of ['despesasFixas', 'receitas', 'obrigacoesCaixa']) {
      const it = (dados[lista] || []).find(y => y.descricao === desc);
      if (it) return { lista, id: it.id };
    }
    return null;
  };
  // v11.22: as entradas agendadas no app entram na projeção (motor.js); tocar tira, como na lista de agendados
  const entradasApp = (dados.entradasFuturasApp || []).filter(e => e.mes === mes);
  const daApp = e => e.valor > 0 && entradasApp.find(a => a.descricao === e.desc && Math.abs(a.valor - e.valor) < 0.005);
  const evs = x.evs.filter(e => Math.abs(e.valor) >= 0.005).map(e => { // conta que não se repete fica com 0 no motor
    const app = daApp(e);
    if (app) {
      const dentro = `<span class="conta-dia"><b>${pad(e.dia)}</b></span><span class="rec-nome">${esc(e.desc)}<small>lançada no app${gh ? ' · toque para tirar' : ''}</small></span><b class="bom">+${brl(e.valor)}</b>`;
      return gh ? `<li><button type="button" class="rec-linha" data-entrada-futura="${esc(app.id)}">${dentro}</button></li>` : `<li class="rec-linha">${dentro}</li>`;
    }
    const ref = gh && itemDe(e.desc);
    const sabido = ref && conhecidos.some(v => v.lista === ref.lista && v.id === ref.id && v.mes === mes);
    const dentro = `<span class="conta-dia"><b>${pad(e.dia)}</b></span><span class="rec-nome">${esc(nomeCurto(e.desc))}<small>${sabido ? 'valor deste mês já informado' : e.est ? 'estimado' : ref ? 'toque para mudar só este mês' : ''}</small></span><b class="${e.valor > 0 ? 'bom' : ''}">${e.valor > 0 ? '+' : ''}${brl(e.valor)}</b>`;
    return ref ? `<li><button type="button" class="rec-linha" data-valor-futuro="${esc(`${ref.lista}|${ref.id}|${mes}`)}">${dentro}</button></li>` : `<li class="rec-linha">${dentro}</li>`;
  }).join('');
  const foraDoMotor = entradasApp.filter(a => !x.evs.some(e => daApp(e) === a)); // painel com outro código: lista à parte
  const dia = pad(Math.min(Number((opcoes.hoje || '').slice(8, 10)) || 1, new Date(Number(mes.slice(0, 4)), Number(mes.slice(5)), 0).getDate()));
  return `<section class="cartao hero"><p class="rotulo">Sobra prevista · ${esc(nome)}</p>
    <p class="hero-valor${x.sobra < 0 ? ' ruim' : ''}">${x.sobra > 0 ? '+' : ''}${brl0(x.sobra)}</p>
    <p class="hero-sub">Entra ${brl0(x.entra)} · sai ${brl0(x.sai)}. Projeção do painel com o que já se sabe hoje.</p>
    <div class="chips">${x.vermelho ? chip('ruim', `Vermelho no dia ${x.minDia}`) : ''}${x.colchao ? chip('info', `Comece o mês com ${brl0(x.colchao)}`) : ''}</div>
    ${gh ? `<div class="botoes-linha"><button type="button" class="botao-sec" data-nova-conta="despesa" data-nova-data="${mes}-${dia}">+ A pagar neste mês</button><button type="button" class="botao-sec" data-nova-conta="receita" data-nova-data="${mes}-${dia}">+ Entrada neste mês</button></div>` : ''}
  </section>
  <section class="cartao"><div class="cartao-topo"><h2>O que entra e o que sai</h2></div>
    <p class="cartao-sub">${gh ? 'Contas que se repetem: toque para mudar o valor só deste mês.' : 'Previsto para o mês.'}</p>
    <ul class="recorrentes lista-rec">${evs}${foraDoMotor.map(e => `<li class="rec-linha"><span class="conta-dia"><b>${pad(e.dia || 1)}</b></span><span class="rec-nome">${esc(e.descricao)}<small>lançada no app · entra quando o mês abrir</small></span><b class="bom">+${brl(e.valor)}</b></li>`).join('')}</ul>
  </section>${cartaoDoMesFuturo(m, dados, mes, nome, gh)}`;
}

// v11.12 (o Bruno: "gastei ~R$ 1.250 de supermercado: tocar na categoria e ver exatamente onde"): a gaveta de uma
// categoria do cartão com cada compra, parcela e recorrente dela; o que o Claude registrou só como total fecha a conta
// v11.19 (A1): `compras` = os itens da fatura, calculados uma vez por desenho (antes cada categoria refazia a fatura inteira)
function detalheCategoria(dados, cat, total, id, gh, compras = comprasDaFatura(dados)) {
  const nome = nomeCategoria(cat);
  const itens = compras.filter(i => i.categoria === nome).sort((a, b) => (b.data || '').localeCompare(a.data || ''));
  const soma = itens.reduce((s, i) => s - i.valor, 0), resto = Math.round((total - soma) * 100) / 100;
  const linhas = itens.map(i => { const [k, v] = Object.entries(i.abrir || {})[0] || []; return linhaCv({ titulo: i.descricao, sub: esc([i.data && !/^parcela/.test(i.detalhe || '') ? `${i.data.slice(8, 10)}/${i.data.slice(5, 7)}` : '', i.detalhe].filter(Boolean).join(' · ')),
    valor: `${i.valor > 0 ? '−' : ''}${esc(brl(Math.abs(i.valor)))}`, attr: gh && ABRIR_FATURA[k] ? `${ABRIR_FATURA[k]}="${esc(v)}"` : '' }); });
  return detalheCv(id, nome, `<p class="cv-resumo"><b>${esc(brl(total))}</b> no cartão este mês${itens.length ? ` · ${itens.length} ${itens.length === 1 ? 'lançamento' : 'lançamentos'}` : ''}</p>
    ${linhas.length ? listaCv(linhas) : ''}${resto > 0.01 ? `<p class="cv-nota">${esc(brl(resto))} o Claude registrou só como total, sem cada compra (vem assim da fatura do Itaú).</p>` : ''}${!linhas.length && resto <= 0.01 ? '<p class="cv-nota">Nenhuma compra nesta categoria.</p>' : ''}${gh && linhas.length ? '<p class="cv-nota">Toque numa compra para corrigir.</p>' : ''}`);
}

const comprasDaFatura = dados => composicaoFatura(dados).grupos.flatMap(g => g.itens);

// a data da compra de uma parcela do painel (o nome dela é o começo do texto do parcelamento guardado)
// v11.20: duas compras com o mesmo nome (as duas da Samsung): o valor da parcela decide qual é — antes valia sempre a primeira
function indiceParcelamento(lista, nome, valor) {
  const base = String(nome || '').replace(/\s*—\s*parcela.*$/i, '');
  const cands = lista.map((x, i) => [x, i]).filter(([x]) => String(x.item || '').startsWith(base));
  if (cands.length > 1 && Number.isFinite(valor)) {
    const v = Number(valor).toFixed(2).replace('.', ',');
    const certo = cands.find(([x]) => (Number.isFinite(x.valor) ? Math.abs(x.valor - valor) < 0.005 : String(x.item).replace(/\./g, '').includes(v)));
    if (certo) return certo[1];
  }
  return cands.length ? cands[0][1] : -1;
}
function dataDaParcela(dados, nome, valor) {
  const lista = (dados.despesasVariaveis || []).find(x => x.id === 'var-itau')?.parcelamentos || [];
  const p = lista[indiceParcelamento(lista, nome, valor)];
  return p ? p.dataCompra || dataDaCompra(p.item, dados.periodo, p.atual) : '';
}

// v11.12 (o Bruno: "seleciono dezembro, que é projeção, cadê as informações do cartão?"): o mês que vem no Mês também mostra
// a fatura dele — compras já feitas (depois do fechamento), parcelas e recorrentes — com o mesmo desenho das próximas faturas
function cartaoDoMesFuturo(m, dados, mes, nome, gh) {
  const cf = m?.cf && { ...m.cf, meses: (m.cf.meses || []).filter(x => x.chave === mes) };
  if (!cf?.meses?.length) return `<section class="cartao"><div class="cartao-topo"><h2>Cartão</h2></div><p class="cartao-sub">Nada comprometido ainda na fatura de ${esc(nome)}.</p></section>`;
  return `<div class="cartao-topo" style="margin-top:18px"><h2>Cartão · fatura de ${esc(nome)}</h2></div>${proximasFaturas({ cf }, dados, new Set([`fatura:${mes}`]), gh)}
    <p class="nota">Compras novas entram na fatura do mês em que você comprar; o gasto do dia a dia ainda vai somar.</p>`;
}
