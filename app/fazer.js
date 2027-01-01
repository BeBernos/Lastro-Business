// O que há para fazer, numa lista só (v14.1): a conta vencida, o passo do plano (carteira) e o que o Claude anotou em
// `pendencias` (caixa). A mesma coisa escrita em dois ou três lugares aparece uma vez. O Hoje mostra o que é desta semana;
// o Plano, tudo. Funções puras.
import { contaDoPasso, LISTAS_PAGAVEIS, registrar } from './lancamentos.js';
import { norm } from './categorias.js';
import { darfsAbertos } from './ir.js';

const aberto = p => !/conclu|decidid|cancel/i.test(p.status || '');
const FRACAS = new Set(['conta', 'pagar', 'pago', 'parcela', 'valor', 'lancar', 'conferir', 'receber', 'para', 'pelo', 'pela', 'com', 'que', 'dos', 'das', 'mes', 'pix', 'ate', 'novo', 'nova']);
const palavras = t => new Set(norm(t).split(/[^a-z0-9/ºª]+/).filter(x => (x.length > 2 || /^(ir|\d+[ºª])$/.test(x)) && !FRACAS.has(x)));
const mesmaCoisa = (a, b) => { const p = palavras(b); return [...palavras(a)].filter(x => p.has(x)).length >= 2; };

// "Celular novo: decisão em aberto até 16/02. …" → { titulo, nota, quando }. A data é a primeira que ainda não passou; se o
// texto diz que venceu, a que passou. Dia/mês sem ano = o mais perto de hoje. "7/8" (parcela) não é data.
export function lerPendencia(texto, hoje) {
  const t = String(texto || '').trim(), corte = t.search(/:\s|\.\s|\s[—–]\s/);
  const titulo = (corte > 0 && corte <= 70 ? t.slice(0, corte) : t.length > 70 ? `${t.slice(0, 67).replace(/\s+\S*$/, '')}…` : t).replace(/\.$/, '');
  const nota = corte > 0 && corte <= 70 ? t.slice(corte + 1).replace(/^[\s:—–]+/, '') : t.length > 70 ? t : '';
  const meio = Date.parse(`${hoje}T12:00:00Z`), datas = [...t.matchAll(/\b(\d{2})\/(\d{2})(?:\/(\d{4}))?\b/g)].map(([, d, m, a]) => {
    if (!(d >= 1 && d <= 31 && m >= 1 && m <= 12)) return null;
    const ano = Number(hoje.slice(0, 4)), em = y => `${y}-${m}-${d}`;
    return a ? em(a) : [ano - 1, ano, ano + 1].map(em).sort((x, y) => Math.abs(Date.parse(x) - meio) - Math.abs(Date.parse(y) - meio))[0];
  }).filter(Boolean);
  const mes = t.match(/\b(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-zç]*\/(\d{2})\b/i); // "em abr/27"
  if (mes) datas.push(`20${mes[2]}-${String('janfevmarabrmaijunjulagosetoutnovdez'.indexOf(mes[1].toLowerCase()) / 3 + 1).padStart(2, '0')}-01`);
  const quando = datas.find(x => x >= hoje) || (/venceu|atrasad/i.test(t) ? datas.at(-1) : null) || '';
  return { titulo: titulo[0]?.toUpperCase() + titulo.slice(1), nota: nota && nota[0].toUpperCase() + nota.slice(1), quando };
}

// → [{ tipo: 'conta' | 'passo' | 'pendencia' | 'imposto', titulo, nota, quando, valor, ref ("lista|id"), n (passo), indice (pendência), feito }]
// Em ordem de data; sem data vem depois e o que parece feito, por último. vencidas = as contas a pagar que já passaram do dia.
export function paraFazer(dados, cart, hoje, { vencidas = [] } = {}) {
  const itens = vencidas.filter(v => v.valor < 0).map(v => ({ tipo: 'conta', titulo: `Pagar ${v.desc}`, nota: '', quando: v.data, valor: -v.valor, ref: `${v.lista}|${v.item}` }));
  const passos = cart?.plano_acao?.passos || [];
  for (const p of passos.filter(aberto)) {
    const k = contaDoPasso(p, dados), ref = k ? `${k.lista}|${k.id}` : '', ja = ref && itens.find(x => x.ref === ref);
    if (ja) Object.assign(ja, { n: p.n });
    else itens.push({ tipo: 'passo', titulo: p.titulo || '', nota: '', quando: /^\d{4}-\d{2}-\d{2}/.test(p.quando || '') ? p.quando.slice(0, 10) : '', valor: Number(p.valor) || 0, n: p.n, ref });
  }
  // v15.7: a guia de uma venda na bolsa, que vence sozinha, e a declaração, de março a maio
  for (const b of darfsAbertos(dados, cart, hoje)) itens.push({ tipo: 'imposto', titulo: 'Pagar o imposto da venda na bolsa', nota: '', quando: b.vence, valor: b.darf, folha: `darf:${b.mes}` });
  const anoIR = Number(hoje.slice(0, 4)) - 1;
  if (dados?.ir && ['03', '04', '05'].includes(hoje.slice(5, 7)) && !dados.ir.entregues?.[anoIR]) itens.push({ tipo: 'imposto', titulo: `Entregar a declaração de ${anoIR}: o prazo costuma ser o fim de maio`, nota: '', quando: '', valor: 0, folha: 'ir:mais/ir' });
  const contas = LISTAS_PAGAVEIS.flatMap(lista => (dados?.[lista] || []).filter(x => x.id && x.id !== 'var-itau').map(x => ({ lista, x })));
  const pessoas = new Set((dados?.entradasFuturasApp || []).filter(e => e.faturaDe).map(e => norm(e.quemPaga)));
  (dados?.pendencias || []).forEach((bruto, indice) => {
    const texto = typeof bruto === 'string' ? bruto : bruto?.texto || bruto?.descricao || '';
    if (!texto.trim()) return;
    const p = lerPendencia(texto, hoje), n = texto.match(/plano_acao\s+(\d+)|\bpasso\s+(\d+)/i), passoN = n && (n[1] || n[2]);
    // já está na lista por outro caminho: a anotação do Claude vai junto, como o porquê
    const dono = itens.find(x => (passoN && String(x.n) === passoN) || (x.tipo !== 'pendencia' && mesmaCoisa(p.titulo, x.titulo)));
    if (dono) { dono.nota ||= texto; dono.pendencias = [...(dono.pendencias || []), indice]; return; }
    const passo = passos.find(x => !aberto(x) && ((passoN && String(x.n) === passoN) || mesmaCoisa(p.titulo, x.titulo || '')));
    const c = contas.find(({ x }) => mesmaCoisa(p.titulo, x.descricao || ''));
    const feito = passo ? 'o plano já diz que foi feito' : c?.x.status === 'confirmado' ? 'já está pago no app' : pessoas.has(norm(p.titulo)) ? 'o app já espera esse dinheiro, fatura por fatura' : '';
    itens.push({ tipo: 'pendencia', ...p, texto, indice, valor: 0, ...(c && !feito ? { ref: `${c.lista}|${c.x.id}`, quando: p.quando || (c.x.dia ? `${dados.periodo}-${String(c.x.dia).padStart(2, '0')}` : '') } : {}), ...(feito ? { feito } : {}) });
  });
  return itens.sort((a, b) => !!a.feito - !!b.feito || (a.quando || '9').localeCompare(b.quando || '9'));
}

// Feito: a anotação sai do caixa (o histórico guarda o texto, e o Claude vê que foi o Bruno quem tirou)
export function tirarPendencia(dados, { indice, texto }, hoje) {
  const d = structuredClone(dados), l = d.pendencias || [], atual = typeof l[indice] === 'string' ? l[indice] : l[indice]?.texto || l[indice]?.descricao;
  if (!l[indice] || atual !== texto) throw new Error('Essa anotação mudou — busque a atualização.');
  l.splice(indice, 1);
  return registrar(d, hoje, `Feito, da lista do Claude: ${texto.slice(0, 160)}${texto.length > 160 ? '…' : ''}`);
}
