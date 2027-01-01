// Resposta parcial do Claude (v9.6) — usada pelo app (importar) e pelo conector MCP (worker/mcp.js).
// v9.6: resposta parcial do Claude — em vez do arquivo inteiro (a carteira tem ~75 KB e o caixa ~200 KB; escrever tudo
// de novo é o que mais demora), só os campos que mudaram: {"lastro_parcial": "carteira"|"caixa", "data", ...campos}.
// Só os campos da lista entram (nunca posições, valores ou o mês); análises novas somam às de antes (mesmo título troca).
import { conferirAlvos, derivarTarget, mudancasEstrategia } from './ficha.js';
import { posicao, valoresAtivos } from './carteira.js';
import { conhecidosNaProjecao } from './lancamentos.js';
import { rodarMotor } from './motor.js';
import { errosDoImovel } from './imovel.js';
import { errosDoIR, juntarIR } from './ir.js';
export const CAMPOS_PARCIAIS = {
  // v9.10: meta de alocação e análise de mercado também (o PLANO não conseguia corrigi-las fora do fechamento)
  carteira: { plano_aportes: 'lista', meta_dolarizacao: 'objeto', estrategia: 'objeto', analises: 'lista', metas: 'lista', fichas_ativos: 'objeto', plano_acao: 'objeto', projecao_ativos: 'objeto', target_allocation: 'objeto', analise_mercado: 'objeto', rentabilidade_banco: 'objeto' },
  caixa: { analises: 'lista', orcamentos: 'lista', capacidadeAporte: 'objeto', valoresConhecidos: 'lista', imovel: 'objeto', ir: 'objeto' },
};
export const NOME_CAMPO = { rentabilidade_banco: 'rentabilidade do Itaú', projecao_ativos: 'projeção de cada ativo', fichas_ativos: 'fichas dos ativos', plano_aportes: 'plano de aportes', meta_dolarizacao: 'meta de dólar', estrategia: 'estratégia', analises: 'análises', metas: 'metas', orcamentos: 'orçamentos', capacidadeAporte: 'capacidade de aporte', valoresConhecidos: 'valores conhecidos', imovel: 'compra do imóvel', ir: 'Imposto de Renda', plano_acao: 'plano de ação', target_allocation: 'meta de alocação', analise_mercado: 'análise de mercado' };

export function lerParcial(texto) {
  if (!/^\s*\{/.test(texto)) return null;
  try {
    const o = JSON.parse(texto);
    return o && typeof o === 'object' && o.lastro_parcial in CAMPOS_PARCIAIS ? o : null;
  } catch {
    return null;
  }
}
export function juntarParcial(base, parcial) {
  const campos = CAMPOS_PARCIAIS[parcial?.lastro_parcial];
  if (!campos || !base) throw new Error('Este arquivo não é uma resposta parcial que o Lastro entenda.');
  const dados = { ...base };
  const mudou = [];
  for (const [k, tipo] of Object.entries(campos)) {
    if (!(k in parcial)) continue;
    const v = parcial[k];
    const certo = tipo === 'lista' ? Array.isArray(v) : v && typeof v === 'object' && !Array.isArray(v);
    if (!certo) throw new Error(`O campo "${k}" veio num formato errado — peça ao Claude para corrigir.`);
    // v9.12.4: o painel da carteira quebra (Visão pela metade) com ativo urgente sem variação nenhuma — o PLANO de 13/11
    // gravou os Tesouros novos assim. Recusa com o motivo, para o Claude corrigir.
    if (k === 'analise_mercado') {
      const sem = (v.ativos || []).filter(a => a?.urgencia === 'alta' && a.d7 == null && a.dm == null).map(a => a.n);
      if (sem.length) throw new Error(`Na análise de mercado, ativo com urgência "alta" precisa de "d7" ou "dm" com número (use 0 se ainda não há histórico): ${sem.join(', ')}.`);
      const falta = faltasDa360(base, v);
      if (falta.length) throw new Error(erro360(falta));
    }
    if (k === 'estrategia') conferirAlvos(v.alvos); // v9.13: alvos que não somam 100% quebrariam a meta do painel
    if (k === 'rentabilidade_banco') { dados.rentabilidade_banco = juntarRentabilidade(base.rentabilidade_banco, v); mudou.push(k); continue; }
    if (k === 'imovel') dados.imovel = Object.fromEntries(Object.entries({ ...base.imovel, ...v }).filter(([, x]) => x != null)); // v15.6: só os campos que vieram; os pagamentos registrados ficam
    else if (k === 'ir') dados.ir = juntarIR(base.ir, v); // v15.7: cada lista junta pelo id
    else if (k === 'fichas_ativos') dados.fichas_ativos = { ...(base.fichas_ativos || {}), ...v }; // ficha nova troca só a daquele ativo
    else if (k === 'analises') {
      const titulos = new Set(v.map(a => a?.titulo));
      dados.analises = [...(base.analises || []).filter(a => !titulos.has(a?.titulo)), ...v];
    } else if (k === 'estrategia') dados.estrategia = 'pausados' in v || !base.estrategia?.pausados ? v : { ...v, pausados: base.estrategia.pausados }; // as pausas são do Bruno
    else dados[k] = v;
    mudou.push(k);
  }
  if (!mudou.length) throw new Error('O arquivo não trouxe nada que o Lastro saiba juntar.');
  const ignorados = Object.keys(parcial).filter(k => !(k in campos) && k !== 'lastro_parcial' && k !== 'data');
  // v9.13: com alvos na estratégia, a meta do painel (target_allocation) é sempre calculada deles — uma fonte só
  const alvo = parcial.lastro_parcial === 'carteira' && (mudou.includes('estrategia') || mudou.includes('target_allocation')) && derivarTarget(dados.estrategia);
  if (alvo) {
    const igual = (x, y) => JSON.stringify(Object.entries(x || {}).sort()) === JSON.stringify(Object.entries(y || {}).sort());
    if ('target_allocation' in parcial && !igual(parcial.target_allocation, alvo)) ignorados.push('target_allocation (calculado da estratégia)');
    dados.target_allocation = alvo;
    const i = mudou.indexOf('target_allocation'), difere = !igual(base.target_allocation, alvo);
    if (difere && i < 0) mudou.push('target_allocation');
    if (!difere && i >= 0) mudou.splice(i, 1);
  }
  if (!mudou.length) throw new Error(alvo ? 'A meta de alocação (target_allocation) é calculada da estratégia: para mudá-la, mude estrategia.alvos.' : 'O arquivo não trouxe nada que o Lastro saiba juntar.');
  const estrategia = mudou.includes('estrategia') ? mudancasEstrategia(base.estrategia, dados.estrategia, dados.meta_dolarizacao) : [];
  return { dados, mudou, ignorados, estrategia };
}

// ---------- v11.29: análise 360 da carteira (regra do Bruno, 10/12/2026) ----------
// Toda análise de mercado da carteira cobre o cenário (temas abaixo, cada um com número, leitura, efeito na carteira, fonte
// e data), como a carteira foi, cada ativo com valor (por quê, foi bem/mal e o que fazer), o efeito no plano, o que fazer e
// o veredito final (promissor, cautela ou ruim: "estou indo bem ou não?", pedido do Bruno no mesmo dia).
// Faltou algo, não grava: a lista diz o que falta, para o Claude completar numa volta só.
export const TEMAS_360 = { selic: 'Copom e Selic', fed: 'Fed e juros dos EUA', fiscal: 'contas do governo (fiscal)', inflacao: 'inflação (IPCA)', cambio: 'dólar (câmbio)', juros: 'juros futuros e Tesouro', bolsa: 'bolsa (Ibovespa)', fiis: 'FIIs (IFIX)', exterior: 'bolsas lá fora (S&P 500 e mundo)', ouro: 'ouro', cripto: 'cripto' };
const CAMPOS_TEMA = ['numero', 'leitura', 'efeito', 'fonte', 'data'];
const RESULTADOS = ['bem', 'mal', 'neutro'];
export const VEREDITOS = ['promissor', 'cautela', 'ruim'];
// v11.29.1: o propósito da carteira, nas palavras do Bruno (10/12; liquidez = 4º, sugerido e aceito no mesmo dia) — o
// veredito julga a carteira por cada um
export const PROPOSITOS = { diversificacao: 'Diversificar', protecao: 'Proteger do cenário brasileiro', crescimento: 'Crescer o patrimônio', liquidez: 'Liquidez' };
const cheio = t => typeof t === 'string' && t.trim().length > 0;
export function faltasDa360(carteira, am, hoje = null) {
  const f = [];
  if (hoje && am?.data_geral !== hoje) f.push(`data_geral tem de ser a de hoje (${hoje}): a análise usa o mercado do dia`);
  const cen = Array.isArray(am?.cenario) ? am.cenario : [];
  for (const [tema, nome] of Object.entries(TEMAS_360)) {
    const t = cen.find(x => x?.tema === tema);
    if (!t) f.push(`cenario sem o tema "${tema}" (${nome})`);
    else { const sem = CAMPOS_TEMA.filter(k => !cheio(String(t[k] ?? ''))); if (sem.length) f.push(`no tema "${tema}" falta ${sem.join(', ')}`); }
  }
  const v = am?.veredito;
  if (!VEREDITOS.includes(v?.tom) || !cheio(v?.texto) || !cheio(v?.porque)) f.push(`"veredito": a análise final — {tom: "promissor", "cautela" ou "ruim", texto: o cenário é bom ou ruim para o Bruno e se a carteira está indo bem ou não, porque: o porquê, com os números que levaram a isso}${v ? ` (falta ${[!VEREDITOS.includes(v.tom) && 'tom', !cheio(v.texto) && 'texto', !cheio(v.porque) && 'porque'].filter(Boolean).join(', ')})` : ''}`);
  const semProp = Object.keys(PROPOSITOS).filter(k => !cheio(v?.propositos?.[k]));
  if (v && semProp.length) f.push(`no veredito, "propositos" precisa de um texto para cada propósito da carteira (está cumprindo ou não, e por quê): falta ${semProp.join(', ')}`);
  if (!cheio(am?.carteira)) f.push('"carteira": como a carteira foi (rendimento × CDI, Ibovespa e IFIX; alocação × alvo; dólar × meta)');
  if (!cheio(am?.plano)) f.push('"plano": o efeito no plano (aportes, estratégia, meta de dólar) — mantém ou muda, e por quê');
  if (!Array.isArray(am?.o_que_fazer) || !am.o_que_fazer.some(cheio)) f.push('"o_que_fazer": a lista do que fazer agora (com data e valor quando houver)');
  const cartoes = Array.isArray(am?.ativos) ? am.ativos : [];
  const cobertos = new Set(cartoes.flatMap(a => [a?.ativo, ...(Array.isArray(a?.cobre) ? a.cobre : [])]).filter(Boolean));
  const naCarteira = carteira?.historico_mensal ? Object.entries(valoresAtivos(posicao(carteira).h)).filter(([, v]) => v > 0).map(([k]) => k) : [];
  const fora = naCarteira.filter(k => !cobertos.has(k));
  if (fora.length) f.push(`ativos sem cartão (cada ativo com valor precisa de um, com "ativo" = a chave ou listado em "cobre"): ${fora.join(', ')}`);
  for (const a of cartoes) {
    const sem = [!cheio(a?.expl) && 'expl (o porquê)', !cheio(a?.acao) && 'acao (o que fazer)', !RESULTADOS.includes(a?.resultado) && 'resultado ("bem", "mal" ou "neutro")'].filter(Boolean);
    if (sem.length) f.push(`no ativo ${a?.n || a?.ativo || '?'} falta ${sem.join(', ')}`);
  }
  return f;
}
export const erro360 = falta => `A análise da carteira não está completa (regra 360: cenário, carteira, cada ativo, plano, o que fazer e veredito). Nada foi gravado. Falta: ${falta.join('; ')}.`;

// Gravação da carteira pelo conector: a análise de mercado tem de ser de hoje, e análise nova só entra com a de hoje
// (mexer nas que já existem, mesmo título, como marcar "resolvida", continua livre). Devolve o motivo da recusa ou null.
export function conferirGravacaoCarteira(atual, campos, hoje) {
  const am = campos?.analise_mercado;
  if (am && am.data_geral !== hoje) return erro360([`data_geral tem de ser a de hoje (${hoje}): a análise usa o mercado do dia`]);
  const titulos = new Set((atual?.analises || []).map(a => a?.titulo));
  const novas = Array.isArray(campos?.analises) && campos.analises.some(a => !titulos.has(a?.titulo));
  if (novas && !am && atual?.analise_mercado?.data_geral !== hoje) return erro360(['análise nova na carteira sem a analise_mercado de hoje: mande junto a analise_mercado completa (formato_escrita mostra o formato). Sem ela, só dá para mexer nas análises que já existem (mesmo título), como marcar "resolvida"']);
  return null;
}

// ---------- v11.10: rentabilidade da carteira no app do Itaú × CDI (pedido do Bruno, 02/12/2026) ----------
// { modalidade: 'ajustada', fonte, atualizado_em, meses: [{ mes: 'AAAA-MM', carteira_pct, cdi_pct }],
//   acumulado: { de, ate, carteira_pct, cdi_pct, pct_do_cdi, rendimento } }. Os % são do mês (não acumulados), em pontos
// (3,89% = 3.89). O Bruno manda o histórico em partes: mês novo soma, mês repetido troca; o acumulado é o mais novo.
const PCT = v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 100;
export function juntarRentabilidade(base, novo) {
  const meses = Array.isArray(novo?.meses) ? novo.meses : [];
  for (const m of meses) {
    if (!/^\d{4}-\d{2}$/.test(m?.mes || '') || !PCT(m.carteira_pct) || !PCT(m.cdi_pct)) {
      throw new Error(`Em rentabilidade_banco.meses, cada mês precisa de "mes" (AAAA-MM), "carteira_pct" e "cdi_pct" com número — veio ${JSON.stringify(m)}.`);
    }
  }
  const a = novo?.acumulado;
  if (a && (!PCT(a.carteira_pct) || !PCT(a.cdi_pct))) throw new Error('Em rentabilidade_banco.acumulado, "carteira_pct" e "cdi_pct" precisam de número.');
  if (!meses.length && !a) throw new Error('rentabilidade_banco veio sem meses e sem acumulado.');
  const porMes = new Map((base?.meses || []).map(m => [m.mes, m]));
  for (const m of meses) porMes.set(m.mes, { mes: m.mes, carteira_pct: m.carteira_pct, cdi_pct: m.cdi_pct });
  return {
    ...(base || {}), ...novo,
    meses: [...porMes.values()].sort((x, y) => x.mes.localeCompare(y.mes)),
    ...(a || base?.acumulado ? { acumulado: a || base.acumulado } : {}),
  };
}

// ---------- v12.7.1: a conferência única (pedido do Bruno, 18/12) ----------
// Todo dado que entra passa por aqui: lançamento no app (executarLancamento), importar arquivo, gravar e fechamento pelo
// conector. Confere a forma (o que o app e o painel precisam para não quebrar): listas do caixa com id único, valor em
// número, dia de 1 a 31 e status conhecido; meses da carteira em AAAA-MM com valores em número e sem negativo.
const LISTAS_CONFERIDAS = ['receitas', 'despesasFixas', 'despesasVariaveis', 'obrigacoesCaixa', 'resgates', 'ajustesCaixa'];
const STATUS_CONHECIDOS = ['confirmado', 'pendente', 'parcial'];
const numero = v => typeof v === 'number' && Number.isFinite(v);
export function errosDosDados(dados, arquivo) {
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) return ['os dados têm de ser um objeto JSON'];
  const erros = [];
  if (arquivo === 'caixa') {
    if (!/^\d{4}-\d{2}$/.test(dados.periodo || '')) erros.push('periodo tem de ser AAAA-MM');
    if (dados.caixaInicial != null && !numero(dados.caixaInicial)) erros.push('caixaInicial tem de ser um número');
    for (const lista of LISTAS_CONFERIDAS) {
      if (dados[lista] == null) continue;
      if (!Array.isArray(dados[lista])) { erros.push(`${lista} tem de ser uma lista`); continue; }
      const ids = new Set();
      for (const it of dados[lista]) {
        if (!it || typeof it !== 'object') { erros.push(`${lista}: item que não é objeto`); continue; }
        const nome = `${lista} "${it.descricao || it.id || '?'}"`;
        if (!it.id) erros.push(`${nome} sem id`);
        else if (ids.has(it.id)) erros.push(`${lista}: id repetido ${it.id}`);
        else ids.add(it.id);
        if (!numero(it.valor)) erros.push(`${nome}: valor tem de ser um número (veio ${JSON.stringify(it.valor)})`);
        if (it.dia != null && !(Number.isInteger(it.dia) && it.dia >= 1 && it.dia <= 31)) erros.push(`${nome}: dia tem de ser de 1 a 31 (veio ${JSON.stringify(it.dia)})`);
        if (it.status != null && !STATUS_CONHECIDOS.includes(it.status)) erros.push(`${nome}: status "${it.status}" não existe (use ${STATUS_CONHECIDOS.join(', ')})`);
      }
    }
    const g = dados.antesDeFechar; // v15.5: o mês que fechou, como estava (virada.js)
    if (g != null && !(/^\d{4}-\d{2}$/.test(g.periodo || '') && g.periodo < dados.periodo && Array.isArray(g.foram) && g.dados && typeof g.dados === 'object')) erros.push('antesDeFechar é do app: não mude');
    erros.push(...errosDoImovel(dados.imovel), ...errosDoIR(dados.ir));
    // v13.0: as contas são do app: dado que o motor não consegue calcular deixaria a família sem tela
    for (const h of dados.historicoItau || []) if (h?.composicao && !(numero(h.composicao.parcelas) && numero(h.composicao.agendado))) erros.push(`historicoItau ${h.mes}: composicao precisa de parcelas e agendado em número`);
    if (!erros.length) try { // dado de forma errada também aparece como conta sem número (v14.3)
      const { c, p12 } = rodarMotor(conhecidosNaProjecao(dados));
      if (![c.caixa, c.itau, c.saldoProj, p12.meses.at(-1)?.final].every(Number.isFinite)) erros.push('as contas do mês ou da projeção não dão um número com estes dados');
    } catch (e) { erros.push(`o motor não consegue calcular com estes dados (${e.message})`); }
  } else {
    const h = dados.historico_mensal;
    if (!h || typeof h !== 'object' || Array.isArray(h)) return ['historico_mensal tem de ser um objeto mês → dados do mês'];
    for (const [mes, m] of Object.entries(h)) {
      if (!/^\d{4}-\d{2}$/.test(mes)) erros.push(`historico_mensal: o mês "${mes}" tem de ser AAAA-MM`);
      if (!m || typeof m !== 'object') { erros.push(`historico_mensal ${mes} não é um objeto`); continue; }
      for (const k of ['patrimonio_total', 'patrimonio_parcial', 'dividendos', 'aportes', 'resgates']) if (m[k] != null && !numero(m[k])) erros.push(`${mes}: ${k} tem de ser um número (veio ${JSON.stringify(m[k])})`);
      const ver = (o, onde) => { for (const [k, v] of Object.entries(o || {})) {
        if (v && typeof v === 'object') ver(v, `${onde}${k}.`);
        else if (!numero(v) || v < 0) erros.push(`${mes}: ${onde}${k} tem de ser um número de 0 para cima (veio ${JSON.stringify(v)})`);
      } };
      ver(m.ativos, 'ativos.');
      for (const [t, v] of Object.entries(m.dividendos_detalhe || {})) if (!numero(v)) erros.push(`${mes}: dividendo de ${t} tem de ser um número (veio ${JSON.stringify(v)})`);
    }
    for (const [t, c] of Object.entries(dados.custo_medio?.ativos || {})) if (c?.qtd != null && !(numero(c.qtd) && c.qtd >= 0)) erros.push(`custo_medio de ${t}: qtd tem de ser um número de 0 para cima (veio ${JSON.stringify(c.qtd)})`);
  }
  return erros;
}
// Só recusa o que ESTA gravação estragou: um defeito que já estava no publicado não trava o Bruno (regra 2: avisar, não travar).
export function errosNovos(antes, depois, arquivo) {
  const velhos = new Set(antes ? errosDosDados(antes, arquivo) : []);
  return errosDosDados(depois, arquivo).filter(e => !velhos.has(e));
}
export const textoRecusa = erros => `Nada foi gravado: os dados ficariam quebrados (${erros.slice(0, 3).join('; ')}${erros.length > 3 ? `; e mais ${erros.length - 3}` : ''}).`;

// ---------- v9.17: fechamento pelo conector ----------
// O Claude grava o fechamento como rascunho (worker/mcp.js) e o Bruno aplica no app. Antes de guardar, o conector confere
// que o JSON novo não perde nada do publicado: meses fechados, histórico da carteira, aportes ligados ao caixa e os campos
// do Lastro que atravessam os meses (a lista "não podem sumir" do projeto.txt; os de cada mês, como lancamentosApp, podem
// recomeçar ao abrir o mês novo).
export const CAMPOS_PROTEGIDOS = {
  caixa: ['categoriasApp', 'orcamentos', 'capacidadeAporte', 'valoresConhecidos', 'ordemApp', 'descricoesApp', 'cartaoFechaDia', 'gastosGrandes', 'imovel', 'ir'],
  carteira: ['meta_dolarizacao', 'plano_aportes', 'metas', 'fichas_ativos', 'estrategia', 'rentabilidade_banco'],
};

export function conferirFechamento(atual, novo, arquivo, hoje = null) {
  const erros = [];
  let dados = novo;
  if (typeof novo === 'string') {
    try { dados = JSON.parse(novo); } catch { return { erros: ['o JSON veio cortado ou inválido'], resumo: null, dados: null }; }
  }
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) return { erros: ['os dados têm de ser um objeto JSON'], resumo: null, dados: null };
  for (const k of CAMPOS_PROTEGIDOS[arquivo] || []) if (k in atual && !(k in dados)) erros.push(`sumiu o campo ${k}`);
  erros.push(...errosNovos(atual, dados, arquivo).filter(e => !e.startsWith('periodo '))); // o período tem a conta própria abaixo
  let resumo;
  if (arquivo === 'caixa') {
    if (!/^\d{4}-\d{2}$/.test(dados.periodo || '')) erros.push('periodo tem de ser AAAA-MM');
    else if (dados.periodo < atual.periodo) erros.push(`o período voltou de ${atual.periodo} para ${dados.periodo}`);
    const tem = new Set((dados.mesesFechados || []).map(m => m?.periodo));
    for (const m of atual.mesesFechados || []) if (!tem.has(m.periodo)) erros.push(`sumiu o mês fechado ${m.periodo}`);
    resumo = { periodo: [atual.periodo, dados.periodo], mesesFechados: [(atual.mesesFechados || []).length, (dados.mesesFechados || []).length], caixaInicial: dados.caixaInicial, fatura: [atual, dados].map(d => (d.despesasVariaveis || []).find?.(x => x?.id === 'var-itau')?.valor) };
  } else {
    const ha = atual.historico_mensal || {}, hn = dados.historico_mensal || {};
    const comCaixa = h => (h?.fluxos || []).filter(f => f?.idCaixa).length;
    for (const mes of Object.keys(ha)) {
      if (!(mes in hn)) erros.push(`sumiu o mês ${mes} do histórico`);
      else if (comCaixa(hn[mes]) < comCaixa(ha[mes])) erros.push(`sumiram aportes/resgates do caixa em ${mes}`);
    }
    // v11.29: análise de mercado nova no fechamento também passa pela regra 360
    if (dados.analise_mercado && JSON.stringify(dados.analise_mercado) !== JSON.stringify(atual.analise_mercado)) {
      const falta = faltasDa360(dados, dados.analise_mercado, hoje);
      if (falta.length) erros.push(erro360(falta));
    }
    const ultimo = h => { const k = Object.keys(h).sort().at(-1); return [k, k ? h[k].patrimonio_total ?? h[k].patrimonio_parcial : null]; };
    const [ma, pa] = ultimo(ha), [mn, pn] = ultimo(hn);
    resumo = { mes: [ma, mn], patrimonio: [pa, pn] };
  }
  return { erros, resumo, dados };
}

// Mudanças por partes: o caixa real tem ~200 KB, grande demais para uma chamada só. {dados} troca tudo; {mudancas} troca o
// valor em cada caminho ("receitas/0/valor", "historico_mensal/2026-12"); {acrescentar} soma itens no fim de uma lista.
export function aplicarMudancas(base, { dados, mudancas, acrescentar } = {}) {
  const r = JSON.parse(JSON.stringify(dados ?? base));
  const ir = (caminho, criar) => {
    const partes = String(caminho).split('/').filter(Boolean);
    if (!partes.length) throw new Error('caminho vazio');
    let o = r;
    for (const p of partes.slice(0, -1)) {
      if (o[p] == null && criar) o[p] = {};
      o = o[p];
      if (o == null || typeof o !== 'object') throw new Error(`o caminho ${caminho} não existe`);
    }
    return [o, partes.at(-1)];
  };
  for (const [c, v] of Object.entries(mudancas || {})) { const [o, k] = ir(c, true); o[k] = v; }
  for (const [c, itens] of Object.entries(acrescentar || {})) {
    const [o, k] = ir(c, false);
    if (!Array.isArray(o[k])) throw new Error(`${c} não é uma lista`);
    o[k].push(...(Array.isArray(itens) ? itens : [itens]));
  }
  return r;
}

// ---------- v12.5: juntar duas versões que partiram da mesma (revisão de 18/12/2026) ----------
// base = a versão de onde as duas partiram; local = a deste aparelho; outra = a que chegou depois (o Claude pelo conector,
// outro aparelho, ou o fechamento do Claude). O que só um lado mudou, vale; o que os dois mudaram junta por dentro (objeto
// por chave, lista por id); se ainda assim bater no mesmo ponto, vence `quem(caminho)` ('local' ou 'outra') — por padrão
// a outra nos campos que só o Claude grava (CAMPOS_PARCIAIS) e o aparelho no resto. Devolve { dados, conflitos }.
const igualJ = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// chave de cada item de lista: o id; sem id, o número e o título (os passos do plano de ação: mesmo passo = mesmo n e título)
// v15.5: o valor conhecido é da conta e do mês (a mesma conta aparece em vários meses); mês fechado, pelo mês; fatura do histórico,
// pelo nome do mês; linha do histórico de mudanças, por ela mesma. Chave repetida na lista = não dá para juntar item a item.
const chaveItem = x => (x?.id != null ? `id:${x.lista && x.mes ? `${x.lista}|${x.mes}|` : ''}${x.id}` : x?.n != null && x?.titulo != null ? `n:${x.n}|${x.titulo}` : x?.periodo ? `p:${x.periodo}` : x?.acao ? `a:${x.data}|${x.acao}` : x?.mes && x.status && x.categorias ? `m:${x.mes}` : null);
const comId = l => Array.isArray(l) && l.length > 0 && l.every(x => x && typeof x === 'object' && !Array.isArray(x) && chaveItem(x)) && new Set(l.map(chaveItem)).size === l.length;
const ehObj = v => v && typeof v === 'object' && !Array.isArray(v);
// somar (v15.5): o que mudou dos dois lados recebe as duas mudanças. Número soma a diferença (o saldo de janeiro com um Pix a mais em
// dezembro); lista sem id (compras, parcelamentos) ganha o que entrou aqui e perde o que saiu aqui; categorias da fatura, por nome
export function juntarTres(base, local, outra, arquivo, quem, { somar = false } = {}) {
  const doClaude = CAMPOS_PARCIAIS[arquivo] || {};
  const vence = quem || (caminho => (caminho[0] in doClaude ? 'outra' : 'local'));
  const conflitos = [];
  const junta = (b, l, o, caminho) => {
    if (igualJ(l, o) || igualJ(o, b)) return l;
    if (igualJ(l, b)) return o;
    if (ehObj(b) && ehObj(l) && ehObj(o)) {
      const r = {};
      for (const k of new Set([...Object.keys(l), ...Object.keys(o)])) {
        const v = junta(b[k], l[k], o[k], [...caminho, k]);
        if (v !== undefined) r[k] = v;
      }
      return r;
    }
    if ((comId(l) || comId(o)) && [b, l, o].every(x => x == null || comId(x) || (Array.isArray(x) && !x.length))) {
      const porId = x => new Map((x || []).map(i => [chaveItem(i), i]));
      const B = porId(b), L = porId(l), O = porId(o);
      // a ordem: a da outra versão quando ela reordenou ou trocou a lista (plano novo do Claude), senão a deste aparelho
      const ordem = [...new Set([...(igualJ(l, b) ? o : l) || [], ...(igualJ(l, b) ? l : o) || []].map(chaveItem))];
      const r = [];
      for (const id of ordem) { const v = junta(B.get(id), L.get(id), O.get(id), [...caminho, id]); if (v !== undefined) r.push(v); }
      return r;
    }
    if (somar && [b, l, o].every(Number.isFinite)) return Math.round((o + l - b) * 100) / 100;
    if (somar && [b, l, o].every(Array.isArray)) {
      if ([b, l, o].every(x => x.every(i => i?.cat && Number.isFinite(i.valor) && Object.keys(i).length === 2))) return [...new Set([...o, ...l].map(i => i.cat))].map(cat => { const v = x => x.find(i => i.cat === cat)?.valor || 0; return { cat, valor: Math.round((v(o) + v(l) - v(b)) * 100) / 100 }; });
      const sem = (x, y) => { const fora = y.map(i => JSON.stringify(i)); return x.filter(i => { const k = fora.indexOf(JSON.stringify(i)); if (k >= 0) fora.splice(k, 1); return k < 0; }); };
      return [...sem(o, sem(b, l)), ...sem(l, b)];
    }
    conflitos.push(caminho.join('/'));
    return vence(caminho) === 'outra' ? o : l;
  };
  return { dados: junta(base || {}, local || {}, outra || {}, []), conflitos };
}
