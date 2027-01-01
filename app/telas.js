// Telas do app (Hoje, Mês, Patrimônio, Plano e o "Tudo do painel" de cada uma), montadas a partir do motor (resumo.js).
// Funções puras: recebem os números e devolvem HTML. Cada seção é isolada — se faltar algum
// dado nesta versão do painel, a seção simplesmente não aparece.

import { brl, brl0, esc, icTom } from './graficos.js';
import { contexto, mesDeHoje, proximasContas } from './resumo.js';
import { automaticosParados, htmlHojeV11, resumoHoje } from './hoje.js';
import { linhasDoPadrao, padroesDoMes } from './padroes.js';
import { imovelCv, semImovelCv } from './telaImovel.js';
import { irCv, toqueIR } from './telaIR.js';
import { maisCv, mostrarResumoNoHoje, ondeAplicar, planoSalario, resumoDoMes } from './v12.js';
import { acoesCv, barrasAlvoCv, blocoCv, CHECK, diaCv, linhaCv, linkCv, listaCv, secaoCv } from './carvao.js';
import { colunasRegua, fatosCv, linhaRegua } from './regua.js';


import { posicao, reserva } from './carteira.js';
import { saudeCarteira } from './v10.js';
import { categoriaDoItem } from './categorias.js';
import { listaAtivos, nomeAtivo, planoDoMes, resultadoDoMes, valorPorFonte } from './investimentos.js';
import { CATEGORIAS_RECEITA, fechadoAntes, hojeBrasil, somaMeses, LISTAS_CAIXA, tickerDividendo } from './lancamentos.js';
import { cobrancasEmDobro, resumoSemana, textoDobro } from './extrato.js';
import { alocacaoVsAlvo } from './estrategia.js';
import { conferirNumeros } from './conferencia.js';
import { gatilhos, textoItem } from './ficha.js';
import { PROPOSITOS, TEMAS_360, VEREDITOS } from './parcial.js';
import { aLiquidar } from './liquidez.js';
import { cartaoCv as cartaoDoMesCv, faturasDoCartao, mesesEntre, resumoDoCartaoCv } from './telaCartao.js';
import { ABAS_DETALHES, assuntosDetalhes, htmlDetalhesDaAba } from './detalhes.js';

import { mesQueAceita, pendentesDaVirada } from './virada.js';
import { paraFazer } from './fazer.js';
import { limiteDoCartao } from './cartao.js';
import { rentabilidadeVsCdi, agendaClaude, aportePlanejado, comeCotas, descasamento, livreDeVerdade, mesCurto, mesARevisar, orcamentoDoMes, progressoMetas, rendaPassiva, resumoMeses, revisaoDoMes, sobraComDestino } from './indicadores.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MES3 = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
// as larguras em que a tela muda (as mesmas do estilo.css): duas partes; e duas colunas de listas, que mostram mais linhas
export const COMPUTADOR = 960, LARGO = 1560;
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

// ---------- Mês › Conta: tudo o que entra e sai do mês, editável no celular de quem publica ----------
const ROTULO_RECEITA = Object.fromEntries(CATEGORIAS_RECEITA);
const PAGAVEIS = ['receitas', 'despesasFixas', 'despesasVariaveis', 'obrigacoesCaixa'];
const conf = it => it.status === 'confirmado';
// Cada item das listas do caixa: { lista, it, grupo: 'entra' | 'sai' | 'inv', sinal }
function itensDoMes(dados) {
  const itens = [], add = (lista, grupo, sinal, filtro = () => true) => (dados[lista] || []).filter(filtro).forEach(it => itens.push({ lista, it, grupo: typeof grupo === 'function' ? grupo(it) : grupo, sinal: typeof sinal === 'function' ? sinal(it) : sinal }));
  add('receitas', it => (tickerDividendo(it.descricao) ? 'inv' : 'entra'), 1);
  add('despesasFixas', 'sai', -1);
  // a fatura do cartão (var-itau) é paga no mês seguinte: fica na vista Cartão, não nas saídas deste mês
  add('despesasVariaveis', 'sai', -1, it => it.id !== 'var-itau' && !it.cicloSeguinte);
  add('obrigacoesCaixa', 'sai', -1);
  add('resgates', 'inv', 1);
  add('ajustesCaixa', it => (it.categoria === 'investimento' ? 'inv' : it.valor >= 0 ? 'entra' : 'sai'), it => Math.sign(it.valor) || 1);
  return itens;
}
function linhaConta({ lista, it, sinal }, dados, ctx, gh, vencida = false) {
  const v = sinal * Math.abs(it.valor), entrada = sinal > 0, pulado = it.puladoApp === dados.periodo; // v9.8.2: fora só deste mês
  const estado = pulado ? 'fora deste mês, volta no próximo' : conf(it) ? (entrada ? 'recebido' : 'pago') : vencida ? `<span class="cai">${entrada ? 'era para entrar' : 'venceu'} dia ${it.dia}</span>` : entrada ? 'a receber' : 'a pagar';
  // dividendo: o nome já diz ("Dividendo HGLG11"); código cru do agente ganha maiúscula
  const cat = lista === 'receitas' ? (tickerDividendo(it.descricao) ? '' : ROTULO_RECEITA[it.categoria] || (it.categoria ? maiuscula(it.categoria) : ''))
    : it.ativo ? nomeAtivo(it.ativo) : it.categoria ? categoriaDoItem(it) : '';
  return linhaCv({
    icone: it.dia ? diaCv(it.dia, SEMANA[new Date(ctx.ano, ctx.mes - 1, it.dia).getDay()], it.dia === ctx.diaHoje && !ctx.mesPassou) : diaCvVazio, titulo: nomeCurto(it.descricao), sub: [estado, esc(cat)].filter(Boolean).join(' · '),
    valor: pulado ? `<s>${esc(brl(sinal * (it.valorBase || 0)))}</s>` : `${entrada ? '+' : ''}${esc(brl(entrada ? v : Math.abs(v)))}`, attr: gh ? `data-conta="${esc(lista)}|${esc(it.id)}"` : '',
    acao: gh && !pulado && !conf(it) && PAGAVEIS.includes(lista) ? { rotulo: entrada ? 'Recebi' : 'Paguei', attr: `data-pagar="${esc(lista)}|${esc(it.id)}"`, icone: CHECK } : null,
  });
}
const diaCvVazio = '<span class="dia-cv"><b>–</b></span>';
// Uma lista que mostra só o começo; "Ver tudo" abre o resto no lugar (data-abrir, estado.abertos)
const cortada = (linhas, chave, o, poucas = 6) => { const cabem = o.largura >= LARGO ? Math.max(12, poucas) : poucas, todas = linhas.length <= cabem + 1 || o.abertos?.has(chave); return `${listaCv(todas ? linhas : linhas.slice(0, cabem))}${linhas.length > cabem + 1 ? linkCv(todas ? 'Ver menos' : `Ver tudo (${linhas.length})`, `data-${todas ? 'fechar' : 'abrir'}="${chave}"`) : ''}`; };

function contasCv(m, dados, ctx, o) {
  const gh = !!o.github, partes = [], itens = itensDoMes(dados);
  let contas = [];
  try { contas = proximasContas(m, dados, o.agora || new Date(), { vencidas: true }); } catch { /* sem agenda */ }
  // o que ainda vem: as contas e o salário (proximasContas, com o dia já ajustado), mais as outras entradas ainda não confirmadas
  const na = new Set(contas.map(x => x.item).filter(Boolean)), hoje = o.hoje || hojeBrasil();
  const faltam = itens.filter(x => x.grupo !== 'inv' && !conf(x.it) && x.it.valor && x.it.puladoApp !== dados.periodo && !na.has(x.it.id));
  const vem = [
    ...contas.map(x => {
      const dono = x.item && itens.find(i => i.lista === x.lista && i.it.id === x.item), pode = gh && x.item && PAGAVEIS.includes(x.lista);
      return { data: x.data, html: linhaCv({
        icone: diaCv(x.dia, SEMANA[new Date(`${x.data}T12:00:00`).getDay()], x.data === hoje), titulo: nomeCurto(x.desc), sub: x.vencida ? `<span class="cai">${x.valor > 0 ? 'era para entrar' : 'venceu'} ${ctx.mesPassou ? ddmm(x.data) : `dia ${x.dia}`}</span>` : [x.valor > 0 ? 'a receber' : 'a pagar', dono?.it.categoria && x.lista !== 'receitas' ? esc(categoriaDoItem(dono.it)) : ''].filter(Boolean).join(' · '),
        valor: `${x.valor > 0 ? '+' : ''}${esc(brl(Math.abs(x.valor)))}`, attr: pode ? `data-conta="${esc(x.lista)}|${esc(x.item)}"` : '',
        acao: pode ? { rotulo: x.valor > 0 ? 'Recebi' : 'Paguei', attr: `data-pagar="${esc(x.lista)}|${esc(x.item)}"`, icone: CHECK } : null,
      }) };
    }),
    ...faltam.map(x => ({ data: `${dados.periodo}-${pad(x.it.dia || 99)}`, html: linhaConta(x, dados, ctx, gh, !ctx.mesPassou && x.it.dia < ctx.diaHoje) })),
  ].sort((a, b) => a.data.localeCompare(b.data)).map(x => x.html);
  // v13.1: o mês virou: as contas não somem até o fechamento. As que ficaram abertas têm o Paguei; as do mês novo já aparecem
  const virou = ctx.mesPassou ? `<p class="cv-nota">${esc(maiuscula(MESES[ctx.mes - 1]))} ainda não foi fechado. As contas dele que ficaram abertas continuam aqui; as do mês novo ganham o Paguei quando ele abrir (Hoje).</p>` : '';
  partes.push(secaoCv('Ainda vem', { id: 'v10-mes-agenda', contagem: vem.length || null, link: gh ? `<span>${linkCv('A pagar', 'data-nova-conta="despesa"')}${linkCv('Entrada', 'data-nova-conta="receita"')}</span>` : '' }),
    virou, vem.length ? cortada(vem, 'contas-mes', o) : '<p class="cv-nota">Nada a pagar nem a receber até o fim do mês.</p>');
  // o que já passou, o mais novo primeiro; o que ficou fora só deste mês fica aqui também
  const passou = itens.filter(x => x.grupo !== 'inv' && (conf(x.it) || x.it.puladoApp === dados.periodo || !x.it.valor)).sort((a, b) => (b.it.dia ?? 0) - (a.it.dia ?? 0));
  partes.push(secaoCv('Já passou', { id: 'v10-mes-contas', contagem: passou.length || null, link: linkCv('Extrato', 'data-extrato-abrir') }), passou.length ? cortada(passou.map(x => linhaConta(x, dados, ctx, gh)), 'contas:passou', o, 4) : '<p class="cv-nota">Nada confirmado ainda neste mês.</p>');
  // v7.7: o que a agenda do motor tem e as listas não (o app calcula sozinho) entra junto dos investimentos
  const mostrados = new Set(itens.map(x => x.it)), listados = new Set(contas.map(x => `${x.dia}|${x.desc}`));
  const calculado = (m?.tl?.porDia || []).flatMap(p => p.eventos.map(e => ({ e, dia: p.dia, it: e.key ? dados[e.key]?.[e.idx] : null })))
    .filter(({ e, dia, it }) => Math.abs(e.valor) >= 0.5 && !mostrados.has(it) && it?.id !== 'var-itau' && !listados.has(`${dia}|${e.desc}`));
  const inv = [...itens.filter(x => x.grupo === 'inv').sort((a, b) => (a.it.dia ?? 99) - (b.it.dia ?? 99)).map(x => linhaConta(x, dados, ctx, gh)),
    ...calculado.map(({ e, dia, it }) => { const meu = gh && it && LISTAS_CAIXA.includes(e.key); return linhaCv({ icone: diaCv(dia, SEMANA[new Date(ctx.ano, ctx.mes - 1, dia).getDay()]), titulo: nomeCurto(e.desc), sub: it && LISTAS_CAIXA.includes(e.key) ? (e.status === 'confirmado' ? 'feito' : 'previsto') : 'o app calcula sozinho; para mudar, peça ao Claude', valor: `${e.valor > 0 ? '+' : ''}${esc(brl(Math.abs(e.valor)))}`, attr: meu ? `data-conta="${esc(e.key)}|${esc(it.id)}"` : '' }); })];
  if (inv.length || gh) partes.push(secaoCv('Investimentos e dividendos', { contagem: inv.length || null, link: gh ? linkCv('Investir', 'data-investir="aporte"') : '' }), inv.length ? cortada(inv, 'contas:inv', o, 3) : '<p class="cv-nota">Nenhum aporte, resgate ou dividendo neste mês.</p>');
  return partes;
}

// ---------- as sub-abas de cada aba ----------
export const SUBABAS = {
  mes: [['geral', 'Visão geral'], ['agenda', 'Agenda'], ['contas', 'Contas'], ['meses', '12 meses']],
  cartao: [['fatura', 'Fatura'], ['gastos', 'Por categoria'], ['parcelas', 'Recorrentes']],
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

// Texto do agente com negrito: escapa tudo e devolve só o <b>
const comNegrito = t => esc(String(t || '')).replace(/&lt;(\/?)b&gt;/g, '<$1b>');
const sinal = v => (typeof v === 'number' ? `${v > 0 ? '+' : ''}${v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%` : '—');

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
  if (!estimativaValida(est)) return est?.faltaChaveB3 && o.github ? linhaCv({ titulo: 'O valor de hoje pelas cotações', sub: 'falta a chave gratuita da brapi no Cloudflare (passo a passo no README)' }) : '';
  const base = baseMesAnterior(cart), noMes = base?.noMes(est.total);
  const v = noMes ? noMes.valor : est.variacao, ref = noMes ? noMes.base : est.oficial;
  const varItem = i => (base ? base.var(i.chave, i.hoje) : i.variacao);
  const parcial = est.cobertura < 0.995 ? ` ${Math.round(est.cobertura * 100)}% da carteira tem cotação; o resto fica no valor oficial.` : '';
  modelos.push(detalheCv('det-estimativa', 'Quanto vale hoje', `<p class="cv-resumo"><b>${esc(brl(est.total))}</b> pelas cotações de ${esc(horaCotacao(est.cotadoEm))}</p>
    ${linhasDet(est.itens.map(i => [i.nome, esc(brl0(i.hoje)), `${esc(i.fonte)} · ${varItem(i) == null ? '—' : pctSinal(varItem(i))}`]))}
    <p class="cv-texto">Conta do app: valor oficial × variação de cada ativo desde ${ddmm(est.ref)}.${base ? ` As porcentagens comparam com o fechamento de ${mesCurto(base.mes)}, sem os aportes e resgates do mês.` : ''} B3 com até 30 min de atraso.${parcial} É uma estimativa — o número oficial é o do gestor de carteira.</p>`));
  return linhaCv({ titulo: 'Hoje, pelas cotações', sub: 'estimativa, ativo por ativo', valor: `≈ ${esc(brl(est.total))}`,
    valorSub: `<span class="${v < 0 ? 'cai' : 'sobe'}">${esc(brlSinal(v))} (${pctSinal(ref ? v / ref : 0)}) ${noMes ? 'no mês' : `desde ${ddmm(est.ref)}`}</span>`, attr: 'data-detalhe="det-estimativa"' });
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

// v15.5: no último dia do mês, fechar agora; já fechado, reabrir → [título, linha de baixo, atributo, botão] ou null
function linhaUltimoDia(dados) {
  const nome = ym => MESES[Number(ym.slice(5)) - 1];
  if (fechadoAntes(somaMeses(dados.periodo, 1))) return [`Fechar ${nome(dados.periodo)} agora`, 'se não fechar, ele vira sozinho amanhã', 'data-virar-mes', 'Fechar'];
  const velho = mesQueAceita(dados);
  return velho && fechadoAntes(dados.periodo) ? [`Reabrir ${nome(velho)}`, 'dá para desfazer até a meia-noite', 'data-reabrir-mes', 'Reabrir'] : null;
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
    const noCartao = o => { try { return resumoDoCartaoCv(m, dados, o); } catch { return ''; } }; // v15.2: só no computador, onde há lugar
    return htmlHojeV11({ r, l: livreDeVerdade(m, dados, cart, ctx), c: m.c, limite: limiteDoCartao(dados), ctx, github: !!opcoes.github, desde: opcoes.desde || null, padroes: padroesDoMes(dados, ctx), salario, resumoMes, ultimo: opcoes.github ? linhaUltimoDia(dados) : null }) + (opcoes.largura >= COMPUTADOR ? noCartao(opcoes) : '');
  } catch (e) {
    console.warn('Hoje indisponível:', e);
    return blocoCv('<p class="cv-nota">Não deu para montar o Hoje com estes dados. O Mês, o Patrimônio e o Plano continuam abertos.</p>');
  }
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
  if (aba === 'mais' && opcoes.abertos?.has('ir-mais')) return irCv(dados, opcoes.carteira, opcoes.hoje || hojeBrasil(opcoes.agora), opcoes); // v15.7
  if (aba === 'mais') return dados.imovel && opcoes.abertos?.has('detalhes-mais') ? imovelCv(dados.imovel, dados, opcoes.carteira, opcoes.hoje || hojeBrasil(opcoes.agora), opcoes) : maisCv(m, dados, ctx, opcoes) + (dados.imovel ? '' : semImovelCv(opcoes.github)); // v12.0; v15.6: a vista do imóvel
  if (!TELAS_CV[aba]) return hojeV10(m, dados, opcoes.carteira, ctx, opcoes);
  // as vistas da aba são o título dela (v10.js). Com outro mês escolhido (opcoes.mesVer), a Conta e o Cartão mostram aquele mês
  if (aba === 'mes') return opcoes.abertos?.has('cartao-mes') ? cartaoDoMesCv(m, dados, ctx, opcoes) : opcoes.mesVer ? telaDoMes(opcoes.mesVer, m, dados, opcoes) : mesCv(m, dados, ctx, opcoes);
  const assuntos = ABAS_DETALHES.includes(aba) && opcoes.abertos?.has(`detalhes-${aba}`) ? assuntosDetalhes(m, dados, opcoes.carteira).filter(a => a.aba === aba) : [];
  return assuntos.length ? htmlDetalhesDaAba(aba, assuntos, opcoes.abertos) : TELAS_CV[aba](m, dados, ctx, opcoes);
}

// A gaveta de um item (só leitura, serve à Rafael também): o conteúdo vai num <template> ao lado da linha e o toque
// (data-detalhe) abre ele numa folha. Quem publica continua com as folhas que gravam onde já existiam.
const detalheCv = (id, titulo, corpo) => `<template id="${id}"><h2 class="detalhe-titulo">${esc(titulo)}</h2>${corpo}</template>`;
const linhasDet = pares => listaCv(pares.filter(Boolean).map(([t, v, sub = '']) => linhaCv({ titulo: t, valor: v, sub })));
const iconeTom = tom => `<span class="ic-tom tom-${tom}">${icTom(tom)}</span>`;
const pct1v = v => `${String(Math.round(v * 10) / 10).replace('.', ',')}%`;
const TOM_VEREDITO = { promissor: 'bom', cautela: 'atencao', ruim: 'ruim' }, ROTULO_VEREDITO = { promissor: 'Promissor', cautela: 'Cautela', ruim: 'Ruim' };
const tomMercado = u => ({ alta: 'ruim', media: 'atencao', média: 'atencao' }[String(u || '').toLowerCase()] || 'bom');
const ROTULO_MERCADO = { ruim: 'Agir', atencao: 'Acompanhar', bom: 'Tranquilo' };
const RESULTADO_ATIVO = { bem: 'Foi bem', mal: 'Foi mal', neutro: 'Neutro' };
const ORDEM_TOM = { ruim: 0, atencao: 1, bom: 2 };

// ---------- o Mês › Conta (v11.1; em listas desde a v15.0) ----------
// No alto (cabeca.js): o saldo dia a dia, e tocar num dia abre a gaveta dele (det-cal-N, feita aqui). Embaixo: o aviso do cheque
// especial, o que ainda vem, o que já passou, os investimentos, os 12 meses, o que o app notou e as conferências.
function mesCv(m, dados, ctx, o) {
  const c = m.c || {}, modelos = [], partes = ['<span id="v10-mes-geral"></span>'];
  for (const p of m.tl?.porDia || []) {
    const evs = (p.eventos || []).filter(e => Math.abs(e.valor) >= 1);
    if (evs.length) modelos.push(detalheCv(`det-cal-${p.dia}`, `Dia ${p.dia}: saldo ${brl(p.saldo)}`, linhasDet(evs.map(e => [nomeCurto(e.desc), `${e.valor > 0 ? '+' : '−'}${esc(brl(Math.abs(e.valor)))}`, e.status === 'confirmado' ? (e.valor > 0 ? 'recebido' : 'pago') : e.valor > 0 ? 'a receber' : 'a pagar']))));
  }
  // o cheque especial (o bancário): dias no negativo e, se a culpa é do vencimento da fatura, a sugestão
  let d = null;
  try { d = ctx.mesPassou ? null : descasamento(m, dados); } catch { /* sem agenda */ }
  if (d) {
    const passou = d.dias[d.dias.length - 1] < ctx.diaHoje; // v11.6.2: no dia 27, "fica no negativo nos dias 7 a 9" falava do passado
    const faixa = d.dias.length > 1 ? `nos dias ${d.dias[0]} a ${d.dias[d.dias.length - 1]}` : `no dia ${d.dias[0]}`;
    modelos.push(detalheCv('det-venc', 'A conta no negativo', `${linhasDet([['Dias no negativo', d.dias.join(', ')], ['Pior saldo', esc(brl(d.pior.saldo)), `dia ${d.pior.dia}`], d.venc ? ['A fatura vence', `dia ${d.venc}`] : null, d.volta ? ['A conta volta ao positivo', `dia ${d.volta}`] : null])}
      <p class="cv-texto">${d.sugestao ? `A fatura vence antes de o dinheiro entrar. Pedir ao Itaú para mudar o vencimento para o <b>dia ${d.sugestao}</b> tira a conta do negativo todo mês.` : 'Deixe a reserva de liquidez diária pronta para cobrir esses dias.'} No cheque especial o banco cobra juros e IOF por dia.</p>`));
    partes.push(listaCv([linhaCv({ icone: iconeTom(passou ? 'atencao' : 'ruim'), titulo: `A conta ${passou ? 'ficou' : 'fica'} no negativo ${faixa}`, sub: d.sugestao ? `a fatura vence dia ${d.venc} e o dinheiro só entra dia ${d.volta}: ${passou ? 'vai se repetir no mês que vem' : 'cheque especial cobra juros e IOF'}` : `pior saldo ${esc(brl(d.pior.saldo))} no dia ${d.pior.dia}`, attr: 'data-detalhe="det-venc"' })]));
  }
  // o mês em três baldes (Monarch): fixo, livre e a sobra (a taxa de poupança) — abre na frase do alto
  const rec = c.receitas || 0, sobra = c.saldoProj ?? c.saldo ?? 0;
  if (rec > 0) modelos.push(detalheCv('det-baldes', `Entraram ${brl(rec)} no mês`, linhasDet([
    ['Fixo', esc(brl((c.fixas || 0) + (c.comprometido || 0))), `contas fixas ${esc(brl(c.fixas || 0))} e o que o cartão já tem comprometido, ${esc(brl(c.comprometido || 0))}`],
    ['Livre', esc(brl(c.gastoLivre || 0)), `o gasto do dia a dia no cartão${c.itauDia ? ` até o dia ${c.itauDia}` : ''}`],
    ['Sobra', `<span class="${sobra < 0 ? 'cai' : ''}">${esc(brl(sobra))}</span>`, `projetada: ${esc(pct1v((sobra / rec) * 100))} do que entrou, a taxa de poupança do mês`]])));
  partes.push(...contasCv(m, dados, ctx, o));
  // os próximos 12 meses: a sobra de cada um; tocar abre o que entra e o que sai
  const meses = m.p12?.meses?.length ? resumoMeses(m.p12.meses) : [];
  if (meses.length) {
    const media = meses.reduce((s, x) => s + x.sobra, 0) / meses.length;
    partes.push(secaoCv('Os próximos 12 meses', { id: 'v10-mes-meses', link: `<span class="cv-nota">média ${esc(brl0(media))}</span>` }), cortada(meses.map((x, i) => {
      modelos.push(detalheCv(`det-mes-${i}`, x.label, `${linhasDet([['Entra', esc(brl(x.entra))], ['Sai', esc(brl(-x.sai))], ['Sobra do mês', esc(brl(x.sobra))], ['Começar o mês com', esc(brl(x.colchao)), 'a conta desce antes do salário'], x.vermelho ? ['Vermelho no dia', String(x.minDia)] : null])}${x.fora?.length ? `<p class="cv-nota">Fora do comum: ${x.fora.map(e => esc(nomeCurto(e.desc))).join(', ')}.</p>` : ''}`));
      return linhaCv({ titulo: x.label, sub: x.vermelho ? `<span class="cai">vermelho no dia ${x.minDia}</span>` : `começar com ${esc(brl(x.colchao))}`, valor: `<span class="${x.sobra < 0 ? 'cai' : ''}">${x.sobra > 0 ? '+' : ''}${esc(brl(x.sobra))}</span>`, attr: `data-detalhe="det-mes-${i}"` });
    }), 'meses-12', o, 3));
  }
  // v11.30 (pedido do Bruno): o que o app notou comparando com o histórico (padroes.js); tocar abre mês a mês
  let pads = [];
  try { pads = padroesDoMes(dados, ctx); } catch { /* sem histórico */ }
  if (pads.length) partes.push(secaoCv('O app notou', { id: 'v10-mes-padroes', contagem: pads.length }), cortada(pads.map((p, i) => {
    modelos.push(detalheCv(`det-pad-${i}`, p.titulo, `${linhasDet(linhasDoPadrao(p).map(([n, v, nota]) => [n, esc(v), esc(nota)]))}<p class="cv-texto">${esc(p.texto)}.</p>`));
    return linhaCv({ titulo: p.titulo, sub: esc(p.texto), attr: `data-detalhe="det-pad-${i}"` });
  }), 'padroes-mes', o, 3));
  if (o.github) partes.push(acoesCv([{ rotulo: 'Conferir com o saldo do banco', attr: 'data-conferir-banco' }]));
  partes.push(...modelos);
  return partes.join('');
}

// ---------- o Patrimônio (v11.2; em listas desde a v15.0) ----------
// No alto (cabeca.js): o investido nos últimos 12 meses e os fatos, que abrem as gavetas feitas aqui (o que mudou no mês, a renda e
// para onde vai). Embaixo: o que fazer, onde está o dinheiro contra o alvo, seus ativos, a liquidar e a carteira contra o CDI.
function patrimonioCv(m, dados, ctx, o) {
  const cart = o.carteira, gh = !!o.github, topo = '<span id="v10-carteira-visao"></span><span id="v10-carteira-renda"></span><span id="v10-carteira-futuro"></span>';
  if (!cart) return topo + semCarteira(o);
  const partes = [topo], modelos = [], merc = cart.analise_mercado?.ativos || [];
  // o próximo passo da carteira e o valor de hoje pelas cotações
  let fazer = [];
  try { fazer = linhasDoHoje(m, dados, cart, ctx, o).filter(l => (/^carteira/.test(l.ir || '') || l.attr === 'data-levar-claude') && (l.tom !== 'info' || l.acao)); } catch { /* sem linhas */ }
  const [p1] = fazer, acao1 = gh && p1 ? p1.acao || (/aporte/i.test(p1.texto) ? { rotulo: 'Investir', attr: 'data-aporte-plano' } : null) : null;
  const cc = comeCotas(o.hoje || hojeBrasil(), cart);
  if (cc) modelos.push(detalheCv('det-comecotas', `Come-cotas em ${cc.data.slice(8, 10)}/${cc.data.slice(5, 7)}`, '<p class="cv-texto">No último dia útil de maio e de novembro esses fundos adiantam o IR: o valor líquido cai um pouco. É imposto, não perda.</p>'));
  const agora = [
    p1 && linhaCv({ titulo: p1.texto, sub: 'próximo passo', attr: acao1 ? '' : p1.attr || (/^carteira/.test(p1.ir || '') ? '' : `data-ir-aba="${esc(p1.ir)}"`), acao: acao1 ? { ...acao1, principal: true } : null }),
    secao(() => estimativaCv(o.estimativa, o, cart, modelos)),
    cc && linhaCv({ titulo: `Come-cotas nos ${cc.fundos} fundos de renda fixa`, sub: `em ${cc.data.slice(8, 10)}/${cc.data.slice(5, 7)}: é imposto, não perda`, attr: 'data-detalhe="det-comecotas"' }),
  ].filter(Boolean);
  if (agora.length) partes.push(listaCv(agora));
  if (gh) partes.push(acoesCv([{ rotulo: 'Aporte', attr: 'data-investir="aporte"' }, { rotulo: 'Resgate', attr: 'data-investir="resgate"' }, { rotulo: 'Dividendo', attr: 'data-investir="dividendo"' }, { rotulo: 'Valores', attr: 'data-investir="valores"' }]));
  // onde está o dinheiro: cada classe contra o alvo; tocar abre os ativos dela
  let aloc = null;
  try { aloc = alocacaoVsAlvo(cart); } catch { /* carteira sem estratégia */ }
  const ativos = variacaoAtivos(cart).filter(a => a.valor > 0).sort((a, b) => b.valor - a.valor), sub = a => [a.var != null ? `${a.var < 0 ? '−' : '+'}${pct1v(Math.abs(a.var * 100))} no mês` : '', valorVelho(cart, a.chave)].filter(Boolean).join(' · ');
  if (aloc?.linhas?.length) {
    const linhas = aloc.linhas.filter(l => l.atual > 0 || l.alvo > 0).sort((a, b) => b.atual - a.atual), lugares = valorPorFonte(cart), saude = saudeCarteira(aloc, reserva(cart));
    partes.push(secaoCv('Onde está o dinheiro', { id: 'v10-carteira-aloc', link: gh ? linkCv('Revisar estratégia', 'data-revisar-estrategia') : '' }), barrasAlvoCv(linhas.map((l, i) => {
      const d = l.pct - l.alvo, perto = Math.abs(d) < 0.5, doTipo = ativos.filter(a => a.classe === l.classe);
      modelos.push(detalheCv(`det-classe-${i}`, l.nome, `${linhasDet([['Vale', esc(brl(l.atual))], ['Agora × alvo', `${pct1v(l.pct)} × ${pct1v(l.alvo)}`], [l.falta > 0 ? 'Falta para o alvo' : 'Acima do alvo', esc(brl(Math.abs(l.falta)))]])}
        ${doTipo.length ? `<h3 class="detalhe-sub">${doTipo.length} ${doTipo.length === 1 ? 'ativo' : 'ativos'}</h3>${linhasDet(doTipo.map(a => [a.nome, esc(brl(a.valor)), sub(a)]))}` : ''}
        <p class="cv-texto">${perto ? 'No alvo: segue só o que o plano manda.' : d > 0 ? 'Acima do alvo: o dinheiro novo vai para o que falta, sem vender nada.' : 'Abaixo do alvo: entra na frente na ordem dos aportes.'}${l.tese ? ` ${esc(l.tese)}` : ''}</p>`));
      return { rotulo: l.nome, valor: brl0(l.atual), direita: pct1v(l.pct), atual: l.pct, alvo: l.alvo, detalhe: `det-classe-${i}` };
    })), `<p class="cv-nota">${{ Saudável: 'Carteira saudável', Atenção: 'Carteira pede atenção' }[saude.estado] || saude.estado}: ${saude.fiel}% fiel ao alvo da estratégia, o risco laranja.${lugares ? ` ${lugares.map(f => `${esc(f.nome)} ${esc(brl0(f.valor))}`).join(', ')}.` : ''}</p>`);
  }
  if (ativos.length) partes.push(secaoCv('Seus ativos', { id: 'v10-carteira-ativos', contagem: ativos.length, link: gh ? linkCv('Pesquisar', 'data-pesquisar=""') : '' }), cortada(ativos.map((a, i) => {
    if (!gh) {
      const cl = aloc?.linhas.find(l => l.classe === a.classe), mk = merc.find(x => String(x.n || '').toLowerCase() === a.nome.toLowerCase());
      modelos.push(detalheCv(`det-ativo-${i}`, a.nome, `${linhasDet([['Valor', esc(brl(a.valor))], a.var != null ? ['Variação no mês', `${a.var < 0 ? '−' : '+'}${pct1v(Math.abs(a.var * 100))}`] : null, ['Peso na carteira', pct1v(a.pct * 100)], cl ? [cl.nome, pct1v(cl.pct), `alvo ${pct1v(cl.alvo)} para a classe`] : null])}
        ${mk ? `<p class="cv-texto"><b>${ROTULO_MERCADO[tomMercado(mk.urgencia)]}:</b> ${comNegrito(mk.acao || '')}</p>` : ''}`));
    }
    return linhaCv({ titulo: a.nome, sub: esc([sub(a), `${pct1v(a.pct * 100)} da carteira`].filter(Boolean).join(' · ')), valor: esc(brl(a.valor)), attr: gh ? `data-ativo-abrir="${esc(a.chave)}"` : `data-detalhe="det-ativo-${i}"` });
  }), 'cv:ativos', o, 5));
  // v11.7 (pedido do Bruno: seguir a ordem do banco): compra que ainda não liquidou e resgate que ainda não caiu na conta
  partes.push(secao(() => {
    const a = o.hoje && aLiquidar(dados, cart, listaAtivos(cart), o.hoje);
    if (!a) return '';
    const nota = [a.aporte ? 'As compras já contam no patrimônio daqui; o banco só mostra depois de liquidar.' : '', a.resgate ? 'O resgate já saiu da carteira e entra no caixa no dia do crédito.' : ''].filter(Boolean).join(' ');
    return `${secaoCv('A liquidar', { contagem: a.itens.length })}${linhasDet(a.itens.map(i => [i.nome, esc(brl(i.valor)), `${i.tipo === 'aporte' ? 'compra, entra no banco' : 'resgate, cai na conta'} ${i.ate.slice(8, 10)}/${i.ate.slice(5, 7)}`]))}<p class="cv-nota">${nota}</p>`;
  }));
  // v11.10 (A4): a carteira contra o CDI, pela rentabilidade do app do Itaú (o Claude grava dos prints)
  partes.push(secao(() => {
    const r = rentabilidadeVsCdi(cart);
    if (!r || !Number.isFinite(r.carteira) || !Number.isFinite(r.cdi)) return '';
    const pc = v => `${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`, n = r.meses.length;
    const dm = s => (/^\d{4}-\d{2}-\d{2}$/.test(s || '') ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(2, 4)}` : /^\d{4}-\d{2}$/.test(s || '') ? `${MESES[Number(s.slice(5)) - 1].slice(0, 3)}/${s.slice(2, 4)}` : '');
    const grafico = n >= 2 ? `${linhaRegua({ pontos: r.meses.map(x => ({ v: x.acumCarteira, dica: `${dm(x.mes)}: carteira ${pc(x.carteira)} no mês (${pc(x.acumCarteira)} no ano) · CDI ${pc(x.cdi)} (${pc(x.acumCdi)})` })), outra: r.meses.map(x => x.acumCdi), partes: 4,
      rotulos: Object.fromEntries(r.meses.map((x, i) => [i, dm(x.mes).slice(0, 3)]).filter(([i]) => n < 8 || (n - 1 - i) % 2 === 0)), rotulo: 'Carteira e CDI, acumulado mês a mês' })}<p class="cv-legenda"><span><i class="s1"></i>carteira</span><span><i class="s2"></i>CDI</span></p>` : '';
    return `${secaoCv('Carteira × CDI', { link: `<span class="cv-nota">${esc(r.modalidade)}, Itaú</span>` })}${fatosCv([{ rotulo: 'Carteira', valor: pc(r.carteira) }, { rotulo: 'CDI', valor: pc(r.cdi) }, { rotulo: 'do CDI', valor: r.pctDoCdi != null ? pc(r.pctDoCdi) : '–' }])}${grafico}
      <p class="cv-nota">${r.de ? `De ${dm(r.de)} ` : ''}${r.ate ? `a ${dm(r.ate)}` : ''}${r.rendimento != null ? `, ${esc(brl(r.rendimento))} de rendimento` : ''}. ${r.carteira < r.cdi ? 'A carteira rendeu menos que o CDI no período: a renda fixa sozinha teria rendido mais.' : 'A carteira rendeu mais que o CDI no período.'}</p>`;
  }));
  // as gavetas do alto: o que mudou no mês, a renda e para onde vai
  const r = resultadoDoMes(cart);
  if (r.base != null && r.patrimonio != null) {
    const v = (x, s) => esc(`${x < 0 ? '−' : s && x > 0 ? '+' : ''}${brl(Math.abs(x))}`);
    const frase = (r.resgates || 0) > Math.abs(r.mercado || 0) && r.patrimonio < r.base ? `A queda foi <b>resgate</b> (dinheiro que foi para o caixa e para o plano), não prejuízo: o mercado ${r.mercado < 0 ? `tirou ${esc(brl0(-r.mercado))}` : `rendeu ${esc(brl0(r.mercado))}`}.`
      : `O mercado ${(r.mercado || 0) < 0 ? `tirou ${esc(brl0(-(r.mercado || 0)))}` : `rendeu ${esc(brl0(r.mercado || 0))}`} no mês${r.aportes ? ` e entraram ${esc(brl0(r.aportes))} de aportes` : ''}.`;
    modelos.push(detalheCv('det-mudou', 'O que mudou no mês', `${linhasDet([['No fim do mês passado', v(r.base)], ['Aportes', v(r.aportes || 0, true)], ['Resgates', v(-(r.resgates || 0), true)], ['Mercado', v(r.mercado || 0, true)], ['Agora', v(r.patrimonio)]])}<p class="cv-texto">${frase}</p>`));
  }
  const chaves = Object.keys(cart.historico_mensal || {}).sort().slice(-12), divs = chaves.map(k => Number(cart.historico_mensal[k].dividendos) || 0);
  const fechados = divs.slice(0, -1).filter(v => v > 0), media = fechados.length ? fechados.reduce((s, v) => s + v, 0) / fechados.length : divs.at(-1) || 0;
  modelos.push(detalheCv('det-renda', `Renda média: ${brl0(media)} por mês`, divs.some(v => v > 0) ? `${colunasRegua({ itens: divs.map((v, i) => ({ rotulo: rotuloMes(chaves[i]).curto.toLowerCase(), valor: v, marcada: i === divs.length - 1, dica: `${rotuloMes(chaves[i]).curto}: ${brl(v)}` })), rotulo: `Dividendos dos últimos ${divs.length} meses` })}
    <p class="cv-texto">${esc(brl(divs.at(-1)))} em ${esc(rotuloMes(chaves.at(-1)).longo.toLowerCase())}${r.emAndamento ? ' até agora' : ''}. FIIs pagam isento de IR: é renda líquida.</p>` : '<p class="cv-nota">Nenhum dividendo registrado nos últimos 12 meses.</p>'));
  modelos.push(secao(() => futuroCv(m, ctx, cart)));
  partes.push(...modelos);
  return partes.join('');
}

// Para onde vai: a projeção do painel (patrimônio, inclui a conta), com e sem o 13º e o PPR, e a de cada ativo (quem calcula é o
// Claude, `projecao_ativos` em projeto.txt)
function futuroCv(m, ctx, cart) {
  const fut = (m.plp?.meses || []).filter(x => Number.isFinite(x.patrimonio));
  if (fut.length < 2) return '';
  const taxa = m.plp.TAXA_MENSAL || 0.00643, ult = fut.at(-1), n = fut.length;
  const extra = ctx.mesPassou ? 0 : (m.tl?.porDia || []).filter(p => p.dia >= ctx.diaHoje).flatMap(p => p.eventos || []).filter(e => e.valor > 0 && e.status !== 'confirmado' && /13º|ppr/i.test(e.desc)).reduce((s, e) => s + e.valor, 0);
  const com = (v, k) => v + extra * (1 + taxa) ** (k + 1), anos = Object.fromEntries(fut.map((x, i) => [i, x]).filter(([i, x]) => i === 0 || x.ano !== fut[i - 1].ano).map(([i, x]) => [i, String(x.ano)]));
  const proj = (cart.projecao_ativos?.ativos || []).filter(a => a?.ativo && Array.isArray(a.anos) && a.anos.length), fim = a => a.anos[a.anos.length - 1], pct = v => `${String(Math.round(Number(v) * 10) / 10).replace('.', ',')}% ao ano`;
  return detalheCv('det-futuro', `Em ${`${ult.mesLabel}/${ult.ano}`.toLowerCase()}: ${brl0(ult.patrimonio)}`, `${linhaRegua({ pontos: fut.map(x => ({ v: x.patrimonio, dica: `${`${x.mesLabel}/${x.ano}`.toLowerCase()}: ${brl0(x.patrimonio)}` })), de: Math.min(...fut.map(x => x.patrimonio)) * 0.9, rotulos: anos, outra: extra ? fut.map((x, k) => com(x.patrimonio, k)) : null, rotulo: `Projeção do patrimônio até ${ult.ano}` })}
    ${extra ? `<p class="cv-texto">Investindo o 13º e o PPR (${esc(brl0(extra))}), chega a <b>${esc(brl0(com(ult.patrimonio, n - 1)))}</b>: é a linha mais apagada.</p>` : ''}
    <p class="cv-nota">Projeção do painel a ${esc((taxa * 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 }))}% ao mês, com a conta junto. É uma estimativa, não uma promessa.</p>
    ${proj.length ? `<h3 class="detalhe-sub">Cada ativo, sem aportes novos</h3>${linhasDet(proj.map(a => [a.nome || nomeAtivo(a.ativo), esc(brl0(fim(a).valor)), esc([`em ${fim(a).ano}`, Number.isFinite(Number(a.taxa_anual)) ? pct(a.taxa_anual) : '', a.premissa || ''].filter(Boolean).join(' · '))]))}` : ''}`);
}

// ---------- v11.3 (Repaginação 360, Meia-noite): o Plano — o lugar das Análises e do "Tudo do painel" ----------
// A revisão do mês (os 5 números do consultor), a sobra com destino (com a conferência do mês que vem), os potes (metas,
// reserva, dólar), a linha do tempo das decisões (passos do plano com Feito) e "O Claude notou". Depois, o que as Análises
// tinham (análises do Claude, alertas, mercado, conferir, meses fechados e o Tudo do painel); a nota de saúde sai.
function planoCv(m, dados, ctx, o) {
  const cart = o.carteira, gh = !!o.github, hoje = o.hoje || hojeBrasil(), partes = [], modelos = [], como = [];
  const ddmmIso = iso => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
  // 1. a revisão do mês
  let rev = [];
  try { rev = revisaoDoMes(m, dados, cart, ctx, o.hoje || undefined); } catch { /* sem motor */ }
  if (rev.length) {
    const fmt = x => (x.pct != null ? pct1v(x.pct * 100) : x.meses != null ? `${String(Math.round(x.meses * 10) / 10).replace('.', ',')} meses` : x.dif != null ? brl0(Math.abs(x.dif)) : brl0(x.valor));
    const exp = {
      poup: () => [[['Sobra projetada do mês', esc(brl(m.c.saldoProj ?? m.c.saldo))], ['Entrou no mês', esc(brl(m.c.receitas))]], 'Taxa de poupança: quanto do que entrou sobra. Consultores olham a média do ano — meses com 13º e PPR puxam para cima.'],
      pl: x => [[['Patrimônio líquido', esc(brl(x.valor))], ['Investido', esc(brl(m.c.patInvest ?? 0))], ['Na conta', esc(brl(m.c.caixa ?? 0))], x.faturas > 0 && ['Fatura do cartão a pagar', esc(brl(-x.faturas))]].filter(Boolean), 'Tudo o que vocês têm (investido e conta) menos o que devem (a fatura). Vale olhar a direção a cada fechamento.'],
      res: x => [[['Guardado', esc(brl(x.atual))], ['Meta', esc(brl(x.alvo))], x.custo && ['Custo da família por mês (média dos meses fechados)', esc(brl(x.custo))], ['Só as contas fixas por mês', esc(brl(m.c.fixas)), `${String(Math.round((x.atual / m.c.fixas) * 10) / 10).replace('.', ',')} meses`]].filter(Boolean), 'Quantos meses a família vive só com a reserva, gastando como gasta hoje (contas, cartão e o resto). O comum é de 3 a 6 meses. Fica em liquidez diária para não precisar de cheque especial.'],
      cart: () => [[['Fatura até agora', esc(brl(m.c.itau))], ['Meta do mês', esc(brl(limiteDoCartao(dados)))]], 'Acima de 80% o mês aperta; acima de 100% a fatura come a sobra do mês que vem.'],
      ritmo: x => [[['Gasto livre até o dia ' + x.dia, esc(brl(x.gasto))], ['O ritmo que fecha na meta', esc(brl(x.ideal))]], x.dif > 0 ? `Está ${brl0(x.dif)} acima do ritmo: o que passar disso sai da sobra.` : 'Dentro do ritmo.'],
    };
    como.push(secaoCv('Como estamos', { link: '<span class="cv-nota">revisão do mês</span>' }), listaCv(rev.map(x => {
      const [ls, nota] = exp[x.id](x);
      modelos.push(detalheCv(`det-rev-${x.id}`, `${x.rotulo}: ${fmt(x)}${x.id === 'ritmo' ? (x.dif > 0 ? ' acima do ritmo' : ' abaixo do ritmo') : ''}`, `${linhasDet(ls)}<p class="cv-texto">${esc(nota)}</p>`));
      return linhaCv({ titulo: x.rotulo, sub: esc(x.sub), valor: `<span class="${x.tom === 'ruim' ? 'cai' : ''}">${esc(fmt(x))}</span>`, attr: `data-detalhe="det-rev-${x.id}"` });
    })));
  }
  // 4. o que há para fazer, numa lista só (v14.1, fazer.js): contas vencidas, passos do plano e o que o Claude anotou
  const passos = cart?.plano_acao?.passos || [], lim = new Date(Date.parse(`${hoje}T12:00:00Z`) + 7 * 864e5).toISOString().slice(0, 10);
  let itens = [];
  try { itens = paraFazer(dados, cart, hoje, { vencidas: ctx.mesPassou && gh ? [] : proximasContas(m, dados, o.agora || new Date(), { vencidas: true }).filter(x => x.vencida) }); } catch (e) { console.warn('Para fazer:', e); }
  const grupo = (titulo, lista, urg) => (lista.length ? `<h3 class="grupo-cv">${titulo}</h3>${listaCv(lista.map((x, i) => {
    const det = x.nota ? `det-fazer-${titulo.length}-${i}` : '', q = x.quando;
    if (det) modelos.push(detalheCv(det, x.titulo, `<p class="cv-texto">${esc(x.nota)}</p><p class="cv-nota">Anotação do Claude${q ? ` · ${ddmmIso(q)}${q.slice(0, 4) !== hoje.slice(0, 4) ? `/${q.slice(0, 4)}` : ''}` : ''}</p>`));
    const sub = [x.feito || (q ? `${q < hoje ? 'era ' : ''}${ddmmIso(q)}${q.slice(0, 4) !== hoje.slice(0, 4) ? `/${q.slice(2, 4)}` : ''}` : ''), x.valor ? brl(x.valor) : '', x.tipo === 'pendencia' && !x.feito ? 'do Claude' : x.tipo === 'imposto' ? 'Imposto de Renda' : ''].filter(Boolean).map(esc).join(' · ');
    const acao = x.tipo === 'imposto' ? null : x.tipo === 'conta' ? ['Paguei', `data-pagar="${esc(x.ref)}"`] : x.tipo === 'passo' ? (x.n != null ? ['Feito', `data-passo="${esc(x.n)}"`] : null) : [x.feito ? 'Tirar' : 'Feito', `data-pendencia="${x.indice}"`];
    return linhaCv({ marca: gh && acao ? { attr: acao[1], rotulo: acao[0] } : null, titulo: x.titulo, sub: urg ? `<span class="cai">${sub}</span>` : sub, attr: x.folha && (gh || x.folha.startsWith('ir:')) ? toqueIR(x.folha) : det ? `data-detalhe="${det}"` : '' });
  }))}` : '');
  // v14.0: abrir o mês novo, ou levar para a revisão o que o app fechou
  const rever = mesARevisar(dados), fechar = !gh ? null : ctx.mesPassou ? [`Abrir ${MESES[ctx.mes % 12]}`, 'o mês já acabou', 'data-virar-mes', 'Abrir'] : rever ? [`Revisar ${MESES[Number(rever.periodo.slice(5)) - 1]} com o Claude`, 'o app já fechou o mês', 'data-levar-claude', 'Levar'] : linhaUltimoDia(dados);
  const feitos = passos.filter(p => /conclu/i.test(p.status || '')).length, totalP = passos.filter(p => !/cancel/i.test(p.status || '')).length;
  if (itens.length || fechar) {
    const vivos = itens.filter(x => !x.feito), semana = vivos.filter(x => x.quando && x.quando <= lim), depois = vivos.filter(x => !semana.includes(x));
    const todos = !!o.abertos?.has('fazer'), cabem = todos ? depois : depois.slice(0, 4);
    partes.push(secaoCv('Para fazer', { id: 'v10-analises-decisoes', contagem: vivos.length || null, link: totalP ? `<span class="cv-nota">plano: ${feitos} de ${totalP} feitos</span>` : '' }),
      fechar ? listaCv([linhaCv({ titulo: fechar[0], sub: fechar[1], acao: { rotulo: fechar[3], attr: fechar[2], principal: true } })]) : '',
      grupo('Agora', semana.filter(x => x.quando < hoje), true), grupo('Esta semana', semana.filter(x => x.quando >= hoje), false), grupo('Depois', cabem, false),
      depois.length > 4 ? linkCv(todos ? 'Ver menos' : `Ver todas (${depois.length})`, `data-${todos ? 'fechar' : 'abrir'}="fazer"`) : '',
      grupo('Parece feito', itens.filter(x => x.feito), false));
  }
  // 2. a sobra com destino: os aportes do plano e se eles cabem no pior dia do mês que vem
  let sd = null;
  try { sd = cart ? sobraComDestino(m, dados, cart, ctx) : null; } catch { /* sem plano */ }
  if (sd?.destinos.length) {
    const depois = sd.piso != null ? sd.piso - sd.total : null;
    partes.push(secaoCv('Para onde vai a sobra', { id: 'v10-analises-sobra', link: `<span class="cv-nota">${esc(brl(sd.total))} do plano</span>` }), blocoCv(`${listaCv(sd.destinos.map(d => linhaCv({ titulo: d.titulo, sub: d.quando ? (d.quando < hoje ? `era ${ddmmIso(d.quando)}` : `até ${ddmmIso(d.quando)}`) : sd.dia ? (sd.dia <= ctx.diaHoje ? 'já dá para fazer' : `a partir do dia ${sd.dia}`) : '', valor: esc(brl(d.valor)) })))}
      ${depois != null ? linhasDet([[`Pior dia dos próximos 12 meses${sd.mesPior ? ` (${sd.mesPior.toLowerCase()})` : ''}`, `<span class="${depois < 0 ? 'cai' : ''}">${esc(brl(depois))}</span>`, 'depois dos aportes']]) : ''}
      ${(() => { try { const oa = ondeAplicar(m, dados, cart, ctx); return oa?.modo === 'aplicar' ? listaCv([linhaCv({ titulo: 'Além do plano, sobra para aplicar', sub: 'ver onde pôr', valor: esc(brl(oa.valor)), attr: 'data-ir-aba="mais/sobra"' })]) : ''; } catch { return ''; } })()}
      ${sd.divisao ? `<p class="cv-texto"><b>Sugestão do app:</b> ${esc(sd.divisao.passo.titulo)} com ${esc(brl0(sd.divisao.agora))} agora e ${esc(brl0(sd.divisao.depois))} no mês que vem. O pior dia dos próximos 12 meses fica em ${esc(brl0(sd.divisao.piso))}.</p>` : !sd.planoPassa ? `<p class="cv-nota">Cabe: os aportes não deixam a conta abaixo da folga de ${esc(brl0(sd.folga))}.</p>` : `<p class="cv-nota">Não cabe inteiro: faltam ${esc(brl0(sd.planoPassa))} para manter a folga de ${esc(brl0(sd.folga))} na conta.</p>`}`));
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
  if (potes.length || gh) partes.push(secaoCv('Metas', { id: 'v10-analises-metas', contagem: potes.length || null, link: gh ? linkCv('Nova meta', 'data-meta="nova"') : '' }), potes.length ? barrasAlvoCv(potes.map(p => ({ rotulo: p.nome, valor: p.valor, direita: `${Math.round(p.pct * 100)}%`, atual: Math.min(100, p.pct * 100), alvo: 100, nota: p.sub, attr: p.attr }))) : '<p class="cv-nota">Uma meta diz quanto e até quando: a troca do carro, uma viagem.</p>');
  partes.push(...como);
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
  if (notas.length) partes.push(secaoCv('Vale olhar', { id: 'v10-analises-olhar', contagem: notas.length }), listaCv(notas.map(([n, t, s]) => linhaCv({ titulo: t, sub: esc(s), valor: n === 'Alerta' ? '' : esc(n), classe: 'longa' }))));
  // 6. o que as Análises tinham (sem a nota de saúde): análises do Claude, alertas, mercado, conferir, meses fechados, Tudo do painel
  partes.push(analisesCv(m, dados, ctx, o), ...modelos);
  return partes.join('');
}

function analisesCv(m, dados, ctx, o) {
  const cart = o.carteira;
  const partes = [], modelos = [];
  // análises do Claude: um cartão por análise, a mais nova primeiro
  const validas = (l, de) => (Array.isArray(l) ? l.filter(a => a && (a.titulo || a.texto)).map(a => ({ ...a, de })) : []);
  const lista = [...validas(dados.analises, 'caixa'), ...validas(cart?.analises, 'carteira')].sort((a, b) => String(b.data || '').localeCompare(String(a.data || '')));
  // v11.14 (A2): só as abertas no carrossel — as dos últimos 30 dias que o Claude não marcou como resolvidas; as outras
  // (eram 46) numa dobra "Anteriores", com título e data
  const desde = new Date(Date.parse(`${o.hoje || hojeBrasil()}T12:00:00Z`) - 30 * 864e5).toISOString().slice(0, 10);
  // v12.9: à vista só a rodada mais nova de cada lado (caixa, carteira): as velhas traziam conselho já cancelado
  const ultima = { caixa: '', carteira: '' };
  for (const a of lista) if (!a.resolvida && String(a.data || '') > ultima[a.de]) ultima[a.de] = String(a.data);
  const abertas = lista.filter(a => !a.resolvida && String(a.data || '') >= desde && a.data === ultima[a.de]), anteriores = lista.filter(a => !abertas.includes(a));
  if (anteriores.length) modelos.push(detalheCv('det-analises-anteriores', `Análises anteriores (${anteriores.length})`, listaCv(anteriores.map(a => linhaCv({ titulo: a.titulo || '', sub: esc([a.data ? ddmm(a.data) : '', a.de === 'carteira' ? 'carteira' : 'caixa', a.resolvida ? 'resolvida' : ''].filter(Boolean).join(' · ')) })))));
  if (lista.length) {
    partes.push(secaoCv('Do Claude', { contagem: abertas.length || null, link: anteriores.length ? linkCv(`Anteriores (${anteriores.length})`, 'data-detalhe="det-analises-anteriores"') : '' }),
      abertas.length ? cortada(abertas.map((a, i) => {
        modelos.push(detalheCv(`det-analise-${i}`, a.titulo || 'Análise do Claude', `${a.texto ? `<p class="cv-texto">${esc(a.texto)}</p>` : ''}${a.acao ? `<p class="cv-texto"><b>O que fazer:</b> ${esc(a.acao)}</p>` : ''}<p class="cv-nota">${esc([a.de === 'carteira' ? 'Carteira' : 'Caixa', a.data ? ddmm(a.data) : ''].filter(Boolean).join(', '))}</p>`));
        return linhaCv({ titulo: a.titulo || a.texto, sub: esc(a.acao || a.texto || ''), classe: 'corta', attr: `data-detalhe="det-analise-${i}"` });
      }), 'analises-claude', o, 4) : '<p class="cv-nota">Nenhuma análise nova nos últimos 30 dias.</p>');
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
    if (resumo360.length || fazer.length || ver) partes.push(blocoCv(`${ver ? `<p class="cv-resumo">${chip(TOM_VEREDITO[ver.tom], ROTULO_VEREDITO[ver.tom])}</p><p class="cv-texto">${comNegrito(ver.texto)}</p>${tudo && typeof ver.porque === 'string' && ver.porque.trim() ? `<p class="cv-texto"><b>Por quê:</b> ${comNegrito(ver.porque)}</p>` : ''}${Object.entries(PROPOSITOS).filter(([k]) => tudo && typeof ver.propositos?.[k] === 'string' && ver.propositos[k].trim()).map(([k, nome]) => `<p class="cv-texto"><b>${nome}:</b> ${comNegrito(ver.propositos[k])}</p>`).join('')}` : ''}${(tudo ? resumo360 : []).map(([t, x]) => `<p class="cv-texto"><b>${t}:</b> ${comNegrito(x)}</p>`).join('')}${fazer.length ? `<p class="cv-texto"><b>O que fazer:</b></p>${listaCv((tudo ? fazer : fazer.slice(0, 4)).map(t => linhaCv({ titulo: t, classe: 'longa' })))}` : ''}${botao}`));
    if (tudo && cen.length) partes.push('<h3 class="grupo-cv">O cenário, tema por tema</h3>', listaCv(cen.map((t, i) => {
      const tema = TEMAS_360[t.tema] || t.tema || 'Mercado', titulo = t.titulo || tema;
      modelos.push(detalheCv(`det-cen-${i}`, titulo, `${t.numero ? `<p class="cv-resumo"><b>${esc(t.numero)}</b> ${esc(tema)}</p>` : ''}
        ${t.leitura ? `<p class="cv-texto">${comNegrito(t.leitura)}</p>` : ''}${t.efeito ? `<p class="cv-texto"><b>Na sua carteira:</b> ${comNegrito(t.efeito)}</p>` : ''}
        <p class="cv-nota">${esc([t.fonte, t.data ? ddmm(t.data) : ''].filter(Boolean).join(' · '))}</p>`));
      return linhaCv({ titulo, sub: comNegrito(t.leitura || t.efeito || ''), valor: t.numero && t.numero.length <= 12 ? esc(t.numero) : '', classe: 'corta', attr: `data-detalhe="det-cen-${i}"` });
    })));
  }
  // mercado: uma linha por ativo, o que pede ação primeiro; tocar abre a ação inteira e o porquê
  if (tudo && merc.length) partes.push(secaoCv('Mercado', { id: 'v10-analises-mercado', contagem: merc.length }), cortada([...merc].sort((a, b) => ORDEM_TOM[tomMercado(a.urgencia)] - ORDEM_TOM[tomMercado(b.urgencia)]).map((a, i) => {
    const tom = tomMercado(a.urgencia);
    modelos.push(detalheCv(`det-merc-${i}`, a.n, `${linhasDet([['Situação', ROTULO_MERCADO[tom]], a.classe && ['Classe', esc(a.classe)], typeof a.dm === 'number' && ['No mês', sinal(a.dm)], typeof a.dm === 'number' && a.bench && [a.bench, sinal(a.benchm)], RESULTADO_ATIVO[a.resultado] && ['Resultado', RESULTADO_ATIVO[a.resultado]]])}
      <p class="cv-texto"><b>Ação:</b> ${comNegrito(a.acao || '')}</p>${a.expl ? `<p class="cv-texto">${comNegrito(a.expl)}</p>` : ''}
      <p class="cv-nota">Opinião do Claude a partir da sua estratégia e do mercado${a.data_ref ? ` em ${esc(ddmm(a.data_ref))}` : ''}. Não é recomendação profissional.</p>`));
    return linhaCv({ titulo: a.n, sub: `<span class="${tom === 'ruim' ? 'cai' : ''}">${ROTULO_MERCADO[tom]}</span>: ${comNegrito(a.acao || '')}`, valor: typeof a.dm === 'number' ? sinal(a.dm) : '', classe: 'corta', attr: `data-detalhe="det-merc-${i}"` });
  }), 'mercado-ativos', o, 6), '<p class="cv-nota">Opinião do Claude a partir da sua estratégia e do mercado. Não é recomendação profissional.</p>');
  // conferir caixa × carteira
  if (cart) {
    let itens = [];
    try { itens = itensConferencia(m, dados, cart, ctx); } catch { /* sem conferência */ }
    const pend = [...itens.filter(i => i.tom === 'ruim'), ...itens.filter(i => i.tom === 'atencao')], certos = itens.filter(i => !pend.includes(i));
    if (itens.length) partes.push(secaoCv('Conferir caixa × carteira', { id: 'v10-analises-conferir', contagem: pend.length ? `${pend.length} a ver` : null }), blocoCv(`${listaCv((o.abertos?.has('conferir') ? pend : pend.slice(0, 2)).map(i => linhaCv({ icone: iconeTom(i.tom), titulo: i.titulo, sub: i.texto || '', classe: 'longa' })))}${pend.length > 2 && !o.abertos?.has('conferir') ? linkCv(`Ver os ${pend.length}`, 'data-abrir="conferir"') : ''}${certos.length ? listaCv([linhaCv({ icone: iconeTom('bom'), titulo: `${certos.length} ${certos.length === 1 ? 'ponto bate' : 'pontos batem'}`, sub: esc(certos.map(i => i.titulo).join(' · ')), classe: 'longa' })]) : ''}`));
  }
  const hist = secao(() => fechadosCv(dados));
  if (hist) partes.push(secaoCv('Meses fechados', { id: 'v10-analises-historico' }), hist);
  partes.push(...modelos);
  return partes.join('');
}

function fechadosCv(dados) {
  const lista = (dados.mesesFechados || []).filter(m => m.resultado && typeof m.resultado.saldo === 'number').slice(-8);
  return lista.length < 2 ? '' : colunasRegua({ itens: lista.map((m, i) => ({ rotulo: MES3[Number(m.periodo.split('-')[1]) - 1].toLowerCase(), valor: m.resultado.saldo, marcada: i === lista.length - 1, dica: `${m.periodoLabel || m.periodo}: ${m.resultado.saldo >= 0 ? '+' : ''}${brl(m.resultado.saldo)}` })), rotulo: 'Sobra de cada mês fechado' });
}

// v11.1–11.3: as telas da Meia-noite (o Cartão é uma vista do Mês: telaCartao.js)
export const TELAS_CV = { mes: mesCv, carteira: patrimonioCv, analises: planoCv };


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

// Outro mês escolhido na Conta: o número e a frase estão no alto (cabeca.js); aqui, as contas dele
export function telaDoMes(mes, m, dados, opcoes = {}) {
  const gh = !!opcoes.github, nome = nomeMes(mes);
  if (mes < dados.periodo) {
    const f = (dados.mesesFechados || []).find(x => x.periodo === mes);
    if (!f) return `<p class="cv-nota">${esc(nome)} não está no histórico deste painel.</p>`;
    const r = f.resultado || {}, v = x => esc(brl(x));
    return `${secaoCv('Como fechou')}${listaCv([
      linhaCv({ titulo: 'Entrou', valor: v(r.receitaTotal ?? 0) }), linhaCv({ titulo: 'Contas fixas', valor: v(-(r.fixasTotal ?? 0)) }), linhaCv({ titulo: 'Variáveis, com o cartão', valor: v(-(r.variaveisTotal ?? 0)) }),
      ...(Number.isFinite(f.itau) ? [linhaCv({ titulo: 'Fatura do Itaú', sub: 'já dentro das variáveis', valor: v(f.itau), attr: 'data-ver-cartao' })] : []),
      ...(Number.isFinite(r.saldoSalario) ? [linhaCv({ titulo: 'Só com o salário', valor: `<span class="${r.saldoSalario < 0 ? 'cai' : ''}">${v(r.saldoSalario)}</span>` })] : []),
    ])}${f.notas ? `${secaoCv('Anotação do mês')}<p class="cv-texto">${esc(f.notas)}</p>` : ''}${gh ? acoesCv([{ rotulo: 'Corrigir este mês', attr: `data-mes-fechado="${esc(mes)}"` }]) : ''}`;
  }
  // futuro
  const x = m?.p12?.meses?.length ? resumoMeses(m.p12.meses)[mesesEntre(dados.periodo, mes) - 1] : null;
  if (!x) return `<p class="cv-nota">A projeção do painel não chega a ${esc(nome)}.</p>`;
  const conhecidos = dados.valoresConhecidos || [], fatura = faturasDoCartao(m, dados).find(f => f.ym === mes);
  const itemDe = desc => {
    for (const lista of ['despesasFixas', 'receitas', 'obrigacoesCaixa']) {
      const it = (dados[lista] || []).find(y => y.descricao === desc);
      if (it) return { lista, id: it.id };
    }
    return null;
  };
  // v11.22: as entradas agendadas no app entram na projeção (motor.js); tocar tira, como na lista de agendados
  const entradasApp = (dados.entradasFuturasApp || []).filter(e => e.mes === mes), [ano, mm] = mes.split('-').map(Number);
  const daApp = e => e.valor > 0 && entradasApp.find(a => a.descricao === e.desc && Math.abs(a.valor - e.valor) < 0.005), dia = d => diaCv(d, SEMANA[new Date(ano, mm - 1, d).getDay()]);
  const evs = x.evs.filter(e => Math.abs(e.valor) >= 0.005).map(e => { // conta que não se repete fica com 0 no motor
    const app = daApp(e), valor = `${e.valor > 0 ? '+' : ''}${esc(brl(Math.abs(e.valor)))}`;
    if (app) return linhaCv({ icone: dia(e.dia), titulo: e.desc, sub: `lançada no app${gh ? ', toque para tirar' : ''}`, valor, attr: gh ? `data-entrada-futura="${esc(app.id)}"` : '' });
    const ref = gh && itemDe(e.desc), sabido = ref && conhecidos.some(v => v.lista === ref.lista && v.id === ref.id && v.mes === mes);
    return linhaCv({ icone: dia(e.dia), titulo: nomeCurto(e.desc), sub: sabido ? 'valor deste mês já informado' : e.est ? 'estimado' : ref ? 'toque para mudar só este mês' : '', valor, attr: ref ? `data-valor-futuro="${esc(`${ref.lista}|${ref.id}|${mes}`)}"` : '' });
  });
  const foraDoMotor = entradasApp.filter(a => !x.evs.some(e => daApp(e) === a)); // painel com outro código: lista à parte
  const d0 = pad(Math.min(Number((opcoes.hoje || '').slice(8, 10)) || 1, new Date(ano, mm, 0).getDate()));
  return `${secaoCv('O que entra e o que sai', { contagem: evs.length || null, link: gh ? `<span>${linkCv('A pagar', `data-nova-conta="despesa" data-nova-data="${mes}-${d0}"`)}${linkCv('Entrada', `data-nova-conta="receita" data-nova-data="${mes}-${d0}"`)}</span>` : '' })}
    ${listaCv([...evs, ...foraDoMotor.map(e => linhaCv({ icone: dia(e.dia || 1), titulo: e.descricao, sub: 'lançada no app, entra quando o mês abrir', valor: `+${esc(brl(e.valor))}` })),
      ...(fatura ? [linhaCv({ titulo: `Fatura de ${nome.toLowerCase()}`, sub: 'o que já está comprometido no cartão', valor: esc(brl(fatura.valor)), attr: 'data-ver-cartao' })] : [])])}`;
}
