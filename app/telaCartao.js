// v14.4 (30/12/2026): o Cartão, uma vista do Mês ("Resumo · Cartão · Detalhes"). O Bruno escolheu o desenho "barras dos
// meses mais lista": em cima uma barra por fatura (fechadas, a aberta e as próximas; tocar troca o mês), a fatura do mês
// escolhido e, embaixo, a lista dela com busca, por dia, categoria ou loja. A lista é a mesma para qualquer mês.
// Nenhuma conta da fatura nasce aqui: o valor, a meta e o ritmo vêm de cartao.js, motor.js e fatura.js; este arquivo junta e
// desenha. Funções puras. Não importa do app.js nem do telas.js.
import { brl, brl0, esc } from './graficos.js';
import { blocoCv, linhaCv, linkCv, listaCv } from './carvao.js';
import { adivinharCategoria, iconeCategoria, mesmaCategoria, nomeCategoria, nomeLoja } from './categorias.js';
import { cobrancasEmDobro, composicaoFatura, comTermos, dataDaCompra, filtrarExtrato, quandoCompra, textoDobro } from './extrato.js';
import { cartaoDo, lojaDaParcela } from './fatura.js';
import { cartaoDoMes, deOutros, metasDoCartao, parecemDeOutros, totalDeOutros } from './cartao.js';
import { faturasFechadas } from './motor.js';
import { orcamentoDoMes } from './indicadores.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const pad = n => String(n).padStart(2, '0');
const centavos = v => Math.round(v * 100) / 100;
const gasto = itens => centavos(itens.reduce((s, i) => s - i.valor, 0));
const ddmm = d => (d?.length === 10 ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : '');
const semParenteses = t => String(t || '').replace(/\s*\([^)]*\)/g, '').trim();
const nomeMes = (ym, atual) => `${MESES[Number(ym.slice(5)) - 1]}${ym.slice(0, 4) === atual.slice(0, 4) ? '' : ` de ${ym.slice(0, 4)}`}`;
export const mesesEntre = (a, b) => { const [a1, m1] = a.split('-').map(Number), [a2, m2] = b.split('-').map(Number); return (a2 - a1) * 12 + (m2 - m1); };

// o número da parcela num mês futuro (o `atual` guardado é o de hoje)
export function parcelaNoMes(p, chave) {
  const [, tot] = String(p.atual || '').split('/').map(Number);
  return tot && p.ultimaParcela ? { num: tot - mesesEntre(chave, p.ultimaParcela), tot } : null;
}
// Qual parcelamento guardado é o que o motor listou (o nome lá é o começo do texto). Dois com o mesmo nome (as duas da
// Samsung): o valor da parcela decide.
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

// ---------- os dados ----------
// Todas as faturas, da mais velha à última prevista: { ym, tipo: 'fechada' | 'aberta' | 'futura', valor, compras, recorrentes, parcelas }
export function faturasDoCartao(m, dados) {
  const c = m?.c || {}, futuras = m?.cf?.meses || [], recorrentes = centavos((m?.cf?.recorrentes || []).reduce((s, r) => s + r.media, 0));
  return [
    ...faturasFechadas(dados).filter(f => f.ym < dados.periodo).map(f => ({ ...f, tipo: 'fechada' })),
    { ym: dados.periodo, tipo: 'aberta', valor: c.itau || 0, compras: c.gastoLivre || 0, recorrentes: c.agendado || 0, parcelas: c.parcelas || 0 },
    ...futuras.map(f => ({ ym: f.chave, tipo: 'futura', valor: centavos(f.total), compras: centavos(f.lancado), recorrentes, parcelas: centavos(f.total - f.lancado - recorrentes), ativas: f.ativas })),
  ];
}

// O que está numa fatura, item a item, com os campos do extrato (extrato.js) mais `tipo`: 'compra' | 'rec' | 'parcela' (o que os botões filtram)
const TIPO = { livre: 'compra', agendado: 'rec', parcelas: 'parcela' };
export function itensDe(f, m, dados) {
  const it = cartaoDo(dados) || {};
  if (f.tipo === 'aberta') return composicaoFatura(dados).grupos.flatMap(g => g.itens).map(i => ({ ...i, tipo: TIPO[i.bloco] || 'compra' }));
  const item = (tipo, chave, x) => comTermos({ tipo, chave, data: '', detalhe: '', ...x, descricao: nomeLoja(semParenteses(x.descricao)), categoria: nomeCategoria(x.categoria || 'Others'), valor: -x.valor });
  if (f.tipo === 'futura') {
    const compras = dados.faturaProximoCiclo?.ciclo === f.ym ? dados.faturaProximoCiclo.comprasNovas || [] : [], parcelas = it.parcelamentos || [];
    return [
      ...compras.map((x, n) => {
        const compra = (it.lancamentosApp || []).findIndex(r => r.proximaFatura === f.ym && r.data === x.data && r.descricao === x.descricao && Math.abs(r.valor - x.valor) < 0.005);
        return item('compra', `compra|${n}`, { data: x.data || '', descricao: x.descricao, categoria: x.cat, valor: x.valor, abrir: compra < 0 ? {} : { compra } });
      }),
      ...(m.cf.recorrentes || []).map((r, assinatura) => item('rec', `assinatura|${assinatura}`, { data: r.dia ? `${f.ym}-${pad(r.dia)}` : '', descricao: r.cat, detalhe: 'recorrente', categoria: it.assinaturas?.[assinatura]?.cat || adivinharCategoria(r.cat), valor: r.media, abrir: { assinatura } })),
      ...f.ativas.map((p, n) => {
        const i = indiceParcelamento(parcelas, p.nome, p.valor), x = parcelas[i], data = x ? x.dataCompra || dataDaCompra(x.item, dados.periodo, x.atual) : '', k = parcelaNoMes(p, f.ym);
        return item('parcela', `parcela|${n}`, { data, descricao: p.nome, categoria: x?.cat || adivinharCategoria(p.nome), valor: p.valor, abrir: x ? { parcelamento: i } : {},
          detalhe: [k ? `parcela ${k.num}/${k.tot}${k.num === k.tot ? ', a última' : ''}` : '', data && `compra ${quandoCompra(data)}`].filter(Boolean).join(' · ') });
      }),
    ].sort((a, b) => b.data.localeCompare(a.data));
  }
  // fechada: as compras que ficaram guardadas e, por categoria, o resto que só ficou como total
  const fechado = (dados.mesesFechados || []).find(x => x.periodo === f.ym) || {};
  const compras = [...(fechado.lancamentosApp || []).filter(r => !r.proximaFatura), ...(fechado.compras || [])].filter(r => Number.isFinite(r.valor) && r.valor)
    .map((r, n) => item('compra', `compra|${n}`, { data: r.data || '', descricao: r.descricao || r.loja || 'Compra', categoria: r.cat, valor: r.valor, detalhe: r.parcelas ? `parcela ${r.parcelas}` : r.recorrente ? 'recorrente' : '' }));
  const resto = (f.categorias || []).map((c, n) => {
    const nome = nomeCategoria(c.cat);
    return item('compra', `semdetalhe|${n}`, { descricao: nome, categoria: c.cat, valor: centavos(c.valor - gasto(compras.filter(i => mesmaCategoria(i.categoria, nome)))) });
  }).filter(i => i.valor < -0.05);
  return [...compras.sort((a, b) => b.data.localeCompare(a.data)), ...resto];
}

const NOMES = { v: 'Ainda vai cobrar', j: 'Já cobradas neste mês', c: 'Compras já feitas', s: 'Sem dia certo', r: 'Recorrentes', p: 'Parcelas de compras antigas', z: 'Só o total, sem cada compra' };
const ORDEM = 'vjc'; // antes dos dias; o resto das letras vem depois deles
// Junta os itens por dia, categoria ou loja: [{ k, nome, total, itens }]. hoje = 'AAAA-MM-DD', ou '' com o mês já virado.
export function agrupar(itens, modo, { f, hoje = '', tipo = '' }) {
  const chave = i => {
    const k = i.chave.split('|')[0];
    if (modo === 'cat') return i.categoria || nomeCategoria('Others');
    if (k === 'semdetalhe') return modo === 'loja' ? NOMES.z : 'z';
    if (modo === 'loja') return i.descricao;
    if (f.tipo === 'futura') return { compra: 'c', rec: 'r', parcela: 'p' }[i.tipo];
    if (i.tipo === 'rec' && f.tipo === 'aberta') { if (hoje && i.data > hoje) return 'v'; if (tipo === 'rec') return 'j'; }
    if (k === 'parcela' && i.data.slice(0, 7) !== f.ym) return 'p';
    return i.data.length === 10 ? i.data : 's';
  };
  const grupos = new Map();
  for (const i of itens) { const k = chave(i); grupos.set(k, [...(grupos.get(k) || []), i]); }
  const dia = d => `${d === hoje ? 'Hoje' : SEMANA[new Date(`${d}T12:00:00Z`).getUTCDay()]}, ${Number(d.slice(8))} de ${MESES[Number(d.slice(5, 7)) - 1]}`;
  const peso = k => (k.length > 1 ? 1 : ORDEM.includes(k) ? 0 : 2);
  const lista = [...grupos].map(([k, l]) => ({ k, nome: modo === 'dia' ? NOMES[k] || dia(k) : k, total: gasto(l), itens: l }));
  if (modo !== 'dia') return lista.sort((a, b) => b.total - a.total);
  return lista.sort((a, b) => peso(a.k) - peso(b.k) || (peso(a.k) === 1 ? b.k.localeCompare(a.k) : ORDEM.concat('srpz').indexOf(a.k) - ORDEM.concat('srpz').indexOf(b.k)));
}

// ---------- o desenho ----------
const ABRIR = { compra: 'data-compra', compraFatura: 'data-compra-fatura', parcelamento: 'data-parcelamento', assinatura: 'data-assinatura' };
const LISTA = { compra: 'lancamentosApp', parcelamento: 'parcelamentos', assinatura: 'assinaturas' };
function linhaDoItem(i, { modo, grupo = '', gh, it }) {
  const [k, v] = Object.entries(i.abrir || {})[0] || [], guardado = it?.[LISTA[k]]?.[v], so = i.chave.startsWith('semdetalhe|');
  const outroValor = k === 'assinatura' && Math.abs(guardado?.valor + i.valor) > 0.004 ? `${brl(guardado.valor)} nos outros meses` : '';
  const quando = i.tipo === 'parcela' || so ? '' : modo !== 'dia' ? ddmm(i.data) : 'vjr'.includes(grupo) && i.data ? `dia ${Number(i.data.slice(8))}` : grupo === 'c' ? ddmm(i.data) : '';
  const detalhe = String(i.detalhe || '').split(' · ').filter(t => t && !/^(app|SMS|estorno|fatura do Itaú|registradas)/.test(t)).map(t => (t === 'recorrente' ? 'todo mês' : t));
  return linhaCv({
    icone: iconeCategoria(i.categoria || 'Others', 'peq'), titulo: so ? (modo === 'dia' ? i.categoria : 'Só o total, sem cada compra') : i.descricao,
    sub: esc([modo !== 'cat' && !(so && modo === 'dia') ? i.categoria : '', quando, ...detalhe, guardado?.quemPaga ? `${guardado.quemPaga} paga` : '', outroValor].filter(Boolean).join(' · ')),
    valor: `${i.valor > 0 ? '−' : ''}${esc(brl(Math.abs(i.valor)))}`, valorSub: i.valor > 0 ? 'estorno' : '', attr: gh && ABRIR[k] ? `${ABRIR[k]}="${esc(v)}"` : '',
  });
}

const PARTES = [['parcela', 'Parcelas', 'parcelas'], ['rec', 'Recorrentes', 'recorrentes'], ['compra', 'Compras', 'compras']];
function barras(faturas, atual, limite, periodo) {
  const max = Math.max(limite, ...faturas.map(f => f.valor), 1), pct = v => `${+((v / max) * 100).toFixed(1)}%`;
  return `<section class="ct-q ct-barras">
    <p class="ct-topo"><span>Toque num mês</span>${limite ? `<span class="ct-leg-meta">meta ${esc(brl0(limite))}</span>` : ''}</p>
    <div class="ct-meses"><div class="ct-faixa" role="group" aria-label="Faturas mês a mês">
      ${limite ? `<i class="ct-meta" style="--v:${+(limite / max).toFixed(4)}"></i>` : ''}
      ${faturas.map(f => `<button type="button" data-mes-ver="${f.ym === periodo ? '' : f.ym}" aria-pressed="${f === atual}" aria-label="${esc(`${nomeMes(f.ym, periodo)}, ${brl(f.valor)}, ${f.tipo === 'futura' ? 'já comprometido' : f.tipo}`)}">
        <span class="ct-col">${f.tipo === 'fechada' ? `<i style="height:${pct(f.valor)}"></i>` : [...PARTES].reverse().map(([k, , campo]) => (f[campo] > 0 ? `<i class="ct-${k}" style="height:${pct(f[campo])}"></i>` : '')).join('')}</span><small>${MESES[Number(f.ym.slice(5)) - 1].slice(0, 3)}</small></button>`).join('')}
    </div></div>
    <p class="ct-leg"><span><i></i>fechada</span><span><i class="ct-compra"></i>compras</span><span><i class="ct-rec"></i>recorrentes</span><span><i class="ct-parcela"></i>parcelas</span></p>
  </section>`;
}

function quadroDaFatura(f, faturas, m, dados, ctx, o, tipo) {
  const mes = nomeMes(f.ym, dados.periodo), dois = l => (l.length ? `<div class="ct-dois-num">${l.map(([r, v, s, cls = '']) => `<p><span>${r}</span><b class="num ${cls}">${esc(brl(v))}</b><span>${esc(s)}</span></p>`).join('')}</div>` : '');
  const quadro = (rotulo, sub, resto = '') => `<section class="ct-q ct-fatura"><p class="ct-rot">Fatura de ${esc(mes)}${rotulo}</p><b class="ct-num num">${esc(brl(f.valor))}</b><p class="ct-sub">${sub}</p>${resto}</section>`;
  if (f.tipo === 'fechada') {
    const fechadas = faturas.filter(x => x.tipo === 'fechada'), media = centavos(fechadas.reduce((s, x) => s + x.valor, 0) / fechadas.length), dif = centavos(f.valor - media);
    const guardado = (dados.mesesFechados || []).find(x => x.periodo === f.ym);
    return quadro(guardado?.editadoApp ? ', fechada e corrigida no app' : ', fechada', fechadas.length > 1 ? `<b>${esc(brl(Math.abs(dif)))}</b> ${dif > 0 ? 'acima' : 'abaixo'} da média das ${fechadas.length} faturas, ${esc(brl(media))}` : 'a primeira fatura guardada',
      `${f.meta ? `<p class="ct-sub">${f.casa > f.meta ? `Passou <b>${esc(brl(f.casa - f.meta))}</b> da meta do mês, ${esc(brl0(f.meta))}.` : `Dentro da meta do mês, ${esc(brl0(f.meta))}.`}</p>` : ''}${o.github && guardado ? `<button type="button" class="botao-sec" data-mes-fechado="${esc(f.ym)}">Corrigir este mês</button>` : ''}`);
  }
  const k = cartaoDoMes(m.c, dados), meta = f.tipo === 'aberta' ? k.limite : (() => { const x = metasDoCartao(dados, mesesEntre(dados.periodo, f.ym) + 1).at(-1); return x ? centavos(x.meta + totalDeOutros(dados, f.ym)) : 0; })();
  const total = Math.max(meta, f.valor) || 1, partes = PARTES.filter(([, , campo]) => f[campo] > 0);
  const composicao = `<div class="ct-comp" aria-hidden="true">${partes.map(([t, , campo]) => `<i class="ct-${t}" style="width:${+((f[campo] / total) * 100).toFixed(1)}%"></i>`).join('')}<i class="ct-livre"></i></div>
    <div class="ct-tipos" role="group" aria-label="Mostrar só uma parte">${partes.map(([t, nome, campo]) => `<button type="button" data-ct-tipo="${t}" aria-pressed="${tipo === t}"><span><i class="ct-${t}"></i>${nome}</span><b class="num">${esc(brl(f[campo]))}</b></button>`).join('')}</div>`;
  if (f.tipo === 'futura') {
    // o que acabou na fatura de antes: some desta
    const antes = (cartaoDo(dados)?.parcelamentos || []).filter(p => p.ultimaParcela && mesesEntre(p.ultimaParcela, f.ym) === 1);
    const acabou = antes.length ? `${antes.length === 1 ? `A parcela de ${nomeLoja(lojaDaParcela(antes[0]))} acabou` : `${antes.length} parcelas acabaram`} no mês anterior.` : 'Sem contar as compras que você ainda vai fazer.';
    return quadro(', o que já está comprometido', esc(acabou), `${f.valor ? composicao : ''}${meta ? dois([[f.valor > meta ? 'Já passa da meta em' : 'Livre até a meta', Math.abs(meta - f.valor), `a meta prevista é ${brl0(meta)}`]]) : ''}`);
  }
  const fecha = dados.cartaoFechaDia ? dados.cartaoFechaDia - 1 : ctx.dias, vence = dados.calendario?.faturaCartao;
  return quadro(ctx.mesPassou ? ', falta fechar o mês' : ', aberta', `fecha dia ${fecha}${vence ? ` · vence ${vence} de ${MESES[ctx.mes % 12]}` : ''}`, `${f.valor ? composicao : ''}${dois([
    ...(k.limite ? [[k.passou ? 'Passou da meta' : 'Ainda cabe', k.passou || k.cabe, k.porDia ? `${brl(k.porDia)} por dia` : `a meta é ${brl0(k.limite)}`, k.passou ? 'cai' : '']] : []),
    ...(k.ritmo && !ctx.mesPassou ? [['No ritmo, fecha em', k.ritmo, !k.limite ? '' : k.ritmo > k.limite ? `passa ${brl(k.ritmo - k.limite)} da meta` : `a meta é ${brl0(k.limite)}`, k.limite && k.ritmo > k.limite ? 'cai' : '']] : [])])}`);
}

function lista(todos, f, dados, ctx, o, { modo, tipo, busca }) {
  const gh = !!o.github, it = cartaoDo(dados) || {}, aberta = f.tipo === 'aberta', hoje = aberta && !ctx.mesPassou ? `${dados.periodo}-${pad(ctx.diaHoje)}` : '';
  const doTipo = todos.filter(i => !tipo || i.tipo === tipo), itens = filtrarExtrato(doTipo, { texto: busca }).itens;
  const grupos = agrupar(itens, modo, { f, hoje, tipo }), parcial = !!(tipo || busca.trim());
  let orc = [];
  if (aberta && modo === 'cat' && !parcial) try { orc = orcamentoDoMes(dados, ctx); } catch { /* sem orçamento */ }
  const limiteDe = g => orc.find(z => z.nome === g.nome), max = Math.max(1, ...grupos.map(g => Math.max(g.total, limiteDe(g)?.limite || 0))) / 0.95;
  const linhas = (l, grupo) => `<ul class="ct-lista">${l.map(i => linhaDoItem(i, { modo, grupo, gh, it: f.tipo === 'fechada' ? null : it })).join('')}</ul>`;
  const desenho = grupos.map(g => {
    if (modo === 'dia') return `<div class="ct-g"><h3><span>${esc(g.nome)}</span><b class="num">${esc(brl(g.total))}</b></h3>${linhas(g.itens, g.k)}</div>`;
    const id = `ct|${modo}|${g.k}`, ver = !!busca.trim() || !!o.abertos?.has(id), ob = limiteDe(g), pix = ob?.pix > 0 ? `, contando ${brl(ob.pix)} no Pix` : '';
    const nota = !ob ? `${g.itens.length} ${g.itens.length === 1 ? 'item' : 'itens'}` : ob.pct >= 1 ? `passou ${brl(-ob.sobra)} do orçamento de ${brl(ob.limite)}${pix}`
      : ob.ritmo > ob.limite ? `vai passar: no ritmo fecha em ${brl(ob.ritmo)} (orçamento ${brl(ob.limite)}${pix})` : `sobram ${brl(ob.sobra)} de ${brl(ob.limite)}${pix}`;
    return `<div class="ct-g"><button type="button" class="ct-abre${!ob ? '' : ob.pct >= 1 ? ' tom-ruim' : ob.ritmo > ob.limite ? ' tom-atencao' : ''}" data-ct-grupo="${esc(id)}" aria-expanded="${ver}">
      ${iconeCategoria(modo === 'cat' ? g.nome : g.itens[0].categoria || 'Others', 'peq')}<span class="ct-abre-txt"><span class="ct-abre-l"><b>${esc(g.nome)}</b><b class="num">${esc(brl(g.total))}</b></span>
      <span class="ct-trilho"><i style="width:${(Math.max(0, g.total / max) * 100).toFixed(1)}%"></i>${ob ? `<em style="left:${((ob.limite / max) * 100).toFixed(1)}%"></em>` : ''}</span><small>${esc(nota)}</small></span></button>${ver ? linhas(g.itens) : ''}</div>`;
  });
  // recorrente fora só desta fatura continua editável no filtro Recorrentes
  const fora = aberta && tipo === 'rec' && !busca.trim() ? (it.assinaturas || []).map((a, i) => ({ a, i })).filter(({ a }) => a.foraDoMes === dados.periodo) : [];
  if (fora.length) desenho.push(`<div class="ct-g"><h3><span>Fora desta fatura</span></h3><ul class="ct-lista">${fora.map(({ a, i }) => linhaCv({ icone: iconeCategoria(a.cat || adivinharCategoria(a.nome) || 'Others', 'peq'), titulo: a.nome, sub: 'volta no mês que vem', valor: esc(brl(a.valor)), attr: gh ? `data-assinatura="${i}"` : '' })).join('')}</ul></div>`);
  const soma = gasto(itens), dif = busca.trim() ? 0 : centavos((tipo ? f[PARTES.find(([t]) => t === tipo)[2]] : f.valor) - soma), assin = it.assinaturas || [], porMes = assin.reduce((s, a) => s + a.valor, 0);
  const links = [aberta && modo === 'cat' && gh ? linkCv('Orçamento', 'data-orcamento') : '', tipo === 'rec' && assin.length ? linkCv('Revisar', 'data-revisar-assinaturas') : '', tipo === 'rec' && gh ? linkCv('Nova recorrente', 'data-nova-recorrente') : '', aberta && !parcial ? linkCv('Planilha', 'data-planilha-fatura') : ''].join('');
  return `<div class="ct-cab"><span>${itens.length} ${itens.length === 1 ? 'item' : 'itens'}${parcial && tipo !== 'rec' && itens.length ? ` · <b class="num">${esc(brl(soma))}</b>` : ''}</span><span class="ct-links">${links}</span></div>
    <section class="ct-q ct-itens">${tipo === 'rec' && assin.length ? `<p class="cv-resumo"><b>${esc(brl(porMes))}</b> por mês · ${esc(brl(porMes * 12))} por ano</p>` : ''}
    ${desenho.length ? `<div class="ct-grupos">${desenho.join('')}</div>` : `<p class="cv-nota">${busca.trim() ? 'Nada nesta fatura com esse nome. Apague a busca para ver tudo.' : 'Nada nesta fatura ainda.'}</p>`}
    ${Math.abs(dif) > 0.05 && itens.length ? `<p class="cv-nota">${esc(brl(Math.abs(dif)))} ${dif > 0 ? 'ficaram registrados só como total, sem dizer de quê.' : 'a mais que o total: vieram registrados só como total noutra parte da fatura.'}</p>` : ''}
    ${orc.length ? '<p class="cv-legenda"><i></i>gasto<em></em>orçamento</p>' : ''}</section>`;
}

const LUPA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg>';
// o.mesVer: o mês escolhido (null = a fatura aberta); o.cartaoSel: { modo, tipo, busca }
export function cartaoCv(m, dados, ctx, o) {
  const faturas = faturasDoCartao(m, dados), f = faturas.find(x => x.ym === (o.mesVer || dados.periodo)) || faturas.find(x => x.tipo === 'aberta');
  const { modo = 'dia', tipo: pedido = '', busca = '' } = o.cartaoSel || {}, tipo = f.tipo === 'fechada' ? '' : pedido;
  const gh = !!o.github, todos = itensDe(f, m, dados), avisos = [];
  let gaveta = '';
  if (f.tipo === 'aberta' && !ctx.mesPassou) {
    // a mesma compra duas vezes (cobrada ou lançada em dobro): tocar mostra as duas, que abrem o editor
    const dobro = cobrancasEmDobro(dados);
    if (dobro.length) {
      avisos.push(`<button type="button" class="aviso11" data-detalhe="det-dobro"><span><b>${dobro.length === 1 ? `${esc(semParenteses(dobro[0].descricao))} pode estar em dobro` : `${dobro.length} compras podem estar em dobro`}</b><small>${dobro.length === 1 ? `${esc(textoDobro(dobro[0]))}: ` : ''}confira na fatura do Itaú: se foi cobrada uma vez só, apague ${dobro.every(x => x.pendente) ? 'a provisória' : 'a repetida'}</small></span><em>Ver</em></button>`);
      gaveta = `<template id="det-dobro"><h2 class="detalhe-titulo">Pode estar em dobro</h2>${listaCv(dobro.flatMap(x => x.itens.map(i => linhaDoItem(i, { modo: 'loja', gh, it: cartaoDo(dados) }))))}</template>`;
    }
    const l = gh ? parecemDeOutros(dados) : [], quem = [...new Set(l.map(x => x.pessoa))].join(' e ');
    if (l.length) avisos.push(`<button type="button" class="aviso11" data-marcar-outros><span><b>${l.length === 1 ? `${esc(nomeLoja(l[0].descricao))}: ${esc(quem)} paga?` : `${l.length} compras que ${esc(quem)} ${quem.includes(' e ') ? 'pagam' : 'paga'}?`}</b><small>pela sua observação · marcando, saem da sua meta e entram em "a receber"</small></span><em>Marcar</em></button>`);
  }
  // o que outra pessoa paga nesta fatura (cartao.js)
  const outros = f.tipo === 'aberta' ? deOutros(dados) : [], aReceber = (dados.entradasFuturasApp || []).filter(e => e.faturaDe === dados.periodo);
  const pagam = blocoCv(outros.length ? listaCv([...new Set(outros.map(x => x.pessoa))].map(p => {
    const e = aReceber.find(x => x.quemPaga === p), total = centavos(outros.filter(x => x.pessoa === p).reduce((s, x) => s + x.valor, 0));
    return linhaCv({ titulo: `${p} paga`, sub: esc(`fora da sua meta · ${e ? `${Math.abs(e.valor - total) > 0.004 ? `faltam ${brl(e.valor)}, ` : ''}a receber até ${pad(e.dia)}/${e.mes.slice(5)}` : 'já recebido'}`), valor: esc(brl(total)), attr: gh && e ? `data-entrada-futura="${esc(e.id)}"` : '' });
  })) : '');
  const op = (v, r) => `<label class="seg11-op"><input type="radio" name="ct-modo" value="${v}"${v === modo ? ' checked' : ''}><span>${r}</span></label>`;
  return `<div class="ct14">
    <div class="ct-dois" id="v10-cartao-fatura">${barras(faturas, f, cartaoDoMes(m.c, dados).limite, dados.periodo)}${quadroDaFatura(f, faturas, m, dados, ctx, o, tipo)}</div>
    ${avisos.join('')}${pagam}
    ${f.tipo === 'fechada' && !todos.length ? blocoCv('<p class="cv-nota">Deste mês ficou guardado só o total.</p>') : `<div class="ct-dois ct-filtros" id="v10-cartao-gastos"><label class="ct-busca" id="v10-cartao-parcelas">${LUPA}<input type="search" id="ctBusca" aria-label="Buscar na fatura" placeholder="Buscar loja ou categoria" autocomplete="off" value="${esc(busca)}"></label>
      <div class="seg11" role="radiogroup" aria-label="Juntar por">${op('dia', 'Por dia')}${op('cat', 'Categoria')}${op('loja', 'Loja')}</div></div>
    ${lista(todos, f, dados, ctx, o, { modo, tipo, busca })}`}
  </div>${gaveta}`;
}
