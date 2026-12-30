// A fatura do cartão num lugar só (v14.3). Funções puras.
//
// Até a v14.1 a fatura morava em dois lugares: os totais guardados (categorias, valor, composicao) e a lista de compras,
// parcelas e recorrentes. Cada lançamento acertava os dois à mão, e bastava um esquecer para a planilha não bater com a tela
// (30/12/2026). Agora manda a lista: a fatura é a soma do que está nela (`itensDaFatura`) mais o que o Claude registrou só
// como total por categoria. Os totais guardados são uma cópia, que só o `refazerFatura` escreve.
import { adivinharCategoria, categoriasAtivas, listaDoPainel, mesmaCategoria } from './categorias.js';

const centavos = v => Math.round(v * 100) / 100;
const soma = l => centavos(l.reduce((s, x) => s + x.valor, 0));
const SOBRA = 0.05; // diferença de arredondamento das parcelas: não é compra
export const cartaoDo = d => (d?.despesasVariaveis || []).find(x => x.id === 'var-itau');
export const lojaDaParcela = p => String(p.item || '').split(/ \(| — /)[0].trim();

// "Loja — parcela R$X" ou, sem a palavra parcela, o último valor do texto ("Leiturinha — Theo — R$42,19")
export const valorParcela = p => (Number.isFinite(p.valor) ? p.valor : Number((String(p.item || '').match(/parcela\s*R\$\s*([\d.]*\d(?:,\d+)?)/i) || String(p.item || '').match(/R\$\s*([\d.]*\d(?:,\d+)?)(?!.*R\$)/))?.[1].replace(/\./g, '').replace(',', '.')) || 0);
// Parcela ou recorrente com valor diferente só num mês: `valorNoMes` { mes, valor }. Nos outros vale o de sempre.
export const valorNoMes = (x, ym) => (x.valorNoMes?.mes === ym ? x.valorNoMes.valor : valorParcela(x));

// recorrente com `foraDoMes` = período do painel não é cobrada nesta fatura (volta nas próximas)
export const cobradaNoMes = (a, periodo) => a?.foraDoMes !== periodo;
// parcelada depois do fechamento: a 1ª parcela é da fatura seguinte
const aindaNaoComecou = (p, ym) => { const n = Number(String(p.atual || '').split('/')[1]), mes = x => Number(x.slice(0, 4)) * 12 + Number(x.slice(5)); return !!p.ultimaParcela && n > 0 && mes(p.ultimaParcela) - n + 1 > mes(ym); };
// A compra que já representa o parcelamento 1/N ou a recorrente deste mês (senão contaria duas vezes). Uma para cada: com duas
// de mesmo nome (dois Spotify), as compras são das últimas, e a que veio sem compra continua na conta.
const parDe = (lista, x, compras) => compras[compras.length - (lista.length - lista.indexOf(x))] || null;
const nestaFatura = (it, f) => (it.lancamentosApp || []).filter(r => !r.proximaFatura && f(r));
export const compraDaParcela = (it, p) => {
  const loja = x => (/^1\//.test(x.atual || '') && String(x.item).split(' (compra')[0]) || null, l = loja(p);
  return l && String(p.item).includes(' (compra') ? parDe(it.parcelamentos.filter(x => loja(x) === l), p, nestaFatura(it, r => r.parcelas && r.descricao === l)) : null;
};
export const compraDaRecorrente = (it, a) => parDe((it.assinaturas || []).filter(x => x.nome === a.nome), a, nestaFatura(it, r => r.recorrente && !r.ultima && r.descricao === a.nome));

// O que está na fatura aberta: [{ tipo: 'compra' | 'parcela' | 'assinatura' | 'fatura', indice, cat, valor }]. tipo e indice
// dizem de onde veio (lancamentosApp, parcelamentos, assinaturas, compras). É a lista da tela, da planilha e dos totais.
export function itensDaFatura(d) {
  const it = cartaoDo(d), itens = [], por = (tipo, lista, f) => (lista || []).forEach((x, indice) => { const r = f(x); if (r?.valor) itens.push({ tipo, indice, ...r }); });
  if (!it) return itens;
  por('compra', it.lancamentosApp, r => !r.proximaFatura && { cat: r.cat || '', valor: r.valor, bloco: r.recorrente ? 'agendado' : r.antecipacao ? 'parcelas' : 'livre' });
  por('parcela', it.parcelamentos, p => !(p.saiDaFaturaA_partir_de <= d.periodo) && !aindaNaoComecou(p, d.periodo) && !compraDaParcela(it, p)
    && { cat: p.cat || adivinharCategoria(lojaDaParcela(p)) || '', valor: valorNoMes(p, d.periodo), bloco: 'parcelas' });
  por('assinatura', it.assinaturas, a => cobradaNoMes(a, d.periodo) && !compraDaRecorrente(it, a) && { cat: a.cat || adivinharCategoria(a.nome) || '', valor: valorNoMes(a, d.periodo), bloco: 'agendado' });
  por('fatura', it.compras, c => Number.isFinite(c.valor) && { cat: c.cat || '', valor: c.valor, bloco: 'livre' });
  return itens;
}

// parcelas e recorrentes de uma categoria: já entraram inteiras, não andam no ritmo do dia a dia
export const fixoNaCategoria = (d, cat) => soma(itensDaFatura(d).filter(i => i.bloco !== 'livre' && mesmaCategoria(i.cat, cat)));

const porCategoria = (itens, lista) => {
  const cats = [];
  for (const { cat, valor } of itens) {
    const c = cats.find(x => mesmaCategoria(x.cat, cat || 'Others', lista));
    if (c) c.valor = centavos(c.valor + valor); else cats.push({ cat: cat || 'Others', valor: centavos(valor) });
  }
  return cats;
};

// O que foi registrado só como total, sem dizer as compras: { categorias, parcelas, agendado }. Categoria com mais compras do
// que valor toma a diferença das que têm sobra (primeiro da que cobre com o valor mais parecido, depois da maior).
export function restoDaFatura(d) {
  const it = cartaoDo(d), lista = listaDoPainel(d) || categoriasAtivas(), itens = itensDaFatura(d), comp = it?.composicao || {};
  if (!it) return { categorias: [], parcelas: 0, agendado: 0 };
  const guardadas = it.categorias?.length ? it.categorias : it.valor > 0 ? [{ cat: 'Others', valor: it.valor }] : [];
  const saldo = porCategoria([...guardadas, ...itens.map(i => ({ ...i, valor: -i.valor }))], lista);
  for (const falta of saldo.filter(x => x.valor < -0.004)) {
    const cobre = x => x.valor >= -falta.valor - 0.004;
    for (const de of saldo.filter(x => x.valor > 0.004).sort((a, b) => (cobre(b) - cobre(a)) || (cobre(a) ? a.valor - b.valor : b.valor - a.valor))) {
      const v = Math.min(-falta.valor, de.valor);
      de.valor = centavos(de.valor - v); falta.valor = centavos(falta.valor + v);
      if (falta.valor > -0.005) break;
    }
  }
  const sobra = (guardado, bloco) => { const v = centavos((guardado || 0) - soma(itens.filter(i => i.bloco === bloco))); return v > SOBRA ? v : 0; };
  return { categorias: saldo.filter(x => x.valor > SOBRA), parcelas: sobra(comp.parcelas, 'parcelas'), agendado: itens.some(i => i.bloco === 'agendado') || it.assinaturas?.length ? 0 : comp.agendado || 0 };
}

// O Claude mudou a lista (fechamento) e não os totais: eles acompanham. Se mudou os totais também, valem os dele.
export function seguirLista(novo, antes) {
  const cats = d => JSON.stringify([cartaoDo(d)?.categorias, d.periodo]);
  return refazerFatura(novo, cats(novo) === cats(antes) ? restoDaFatura(antes) : undefined);
}

// Escreve a cópia guardada (categorias, valor, composicao) a partir da lista. Muda o `d` recebido e o devolve. Quem mexe na
// lista passa o resto de antes (`restoDaFatura(dados)`): o que saiu dela não pode virar "sem detalhe".
export function refazerFatura(d, resto = restoDaFatura(d)) {
  const it = cartaoDo(d);
  if (!Array.isArray(it?.categorias)) return d;
  const lista = listaDoPainel(d) || categoriasAtivas(), itens = itensDaFatura(d), novas = porCategoria([...itens, ...resto.categorias], lista);
  // as categorias que já estavam ficam na ordem e com o nome que tinham
  const de = c => novas.find(x => mesmaCategoria(x.cat, c.cat, lista)), velhas = it.categorias.filter((c, i, l) => l.findIndex(x => mesmaCategoria(x.cat, c.cat, lista)) === i);
  it.categorias = [...velhas.filter(de).map(c => ({ ...c, valor: de(c).valor })), ...novas.filter(x => !velhas.some(c => mesmaCategoria(c.cat, x.cat, lista)))].filter(c => Math.abs(c.valor) > 0.004);
  it.valor = soma(it.categorias);
  const bloco = b => soma(itens.filter(i => i.bloco === b)), parcelas = centavos(bloco('parcelas') + resto.parcelas), agendado = centavos(bloco('agendado') + resto.agendado);
  it.composicao = { ...it.composicao, parcelas, agendado, gastoLivre: centavos(it.valor - parcelas - agendado) };
  return d;
}
