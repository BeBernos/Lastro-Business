// De quem é cada compra do cartão e quanto cabe na fatura (v14.1). Funções puras.
//
// Compra que outra pessoa paga: a marca mora na compra (`quemPaga: "Pai"` em lancamentosApp e em parcelamentos). A fatura
// continua com o total do banco; o que é do outro não ocupa a meta (limiteDoCartao), sai do ritmo e do orçamento, e vira uma
// entrada a receber no dia em que a fatura vence (espelharDeOutros refaz a cada lançamento: ninguém digita).
import { norm } from './categorias.js';
import { registrar, somaMeses } from './lancamentos.js';
import { compromissosFuturos, faturaCartao, faturasFechadas } from './motor.js';
import { brlTexto as brl } from './formato.js';
import { lojaDaParcela, refazerFatura, valorNoMes } from './fatura.js';

const centavos = v => Math.round(v * 100) / 100;
const soma = l => centavos(l.reduce((s, x) => s + x.valor, 0));
const cartao = d => (d?.despesasVariaveis || []).find(x => x.id === 'var-itau');
const primeira = p => /^1\//.test(p.atual || '');

// O que é de outra pessoa na fatura de um mês: [{ pessoa, descricao, valor, cat, livre }]. `livre` = conta como gasto do
// mês (compra nova, 1ª parcela); as outras parcelas são compromisso antigo. Sem nenhuma marca, vale o que o Claude
// escreveu em `reembolsos` ("Pai — roupas…"), o jeito antigo.
export function deOutros(d, ym = d.periodo) {
  const it = cartao(d);
  if (!it) return [];
  const aberta = ym === d.periodo;
  const compras = (it.lancamentosApp || []).filter(r => r.quemPaga && (aberta ? !r.proximaFatura : r.proximaFatura === ym && !r.parcelas));
  const parcelas = (it.parcelamentos || []).filter(p => p.quemPaga && (!p.saiDaFaturaA_partir_de || ym < p.saiDaFaturaA_partir_de) && !(aberta && primeira(p)));
  const itens = [...compras.map(r => ({ pessoa: r.quemPaga, descricao: r.descricao, valor: r.valor, cat: r.cat, livre: true, compra: r })),
    ...parcelas.map(p => ({ pessoa: p.quemPaga, descricao: lojaDaParcela(p), valor: valorNoMes(p, ym), cat: p.cat, livre: false }))];
  if (itens.length || !aberta || [...(it.lancamentosApp || []), ...(it.parcelamentos || [])].some(x => x.quemPaga)) return itens;
  return (it.reembolsos || []).filter(r => r.valor > 0).map(r => ({ pessoa: String(r.descricao || 'Outra pessoa').split(/ — | \(|:/)[0].trim(), descricao: r.descricao, valor: r.valor, livre: true, recebido: /confirmad|recebid/i.test(r.status || '') }));
}
export const totalDeOutros = (d, ym) => soma(deOutros(d, ym));

// ---------- a meta que se ajusta (v14.1) ----------
// O limite saudável (regras.limiteSaudavelItau) é aonde se quer chegar; a meta do mês é o próximo degrau. O que já vem de
// parcelas e recorrentes não se corta, então o degrau é no resto: 10% menos que a média do gasto livre das 3 últimas
// faturas. Nunca acima da média das faturas (parcelar não afrouxa a meta), nunca com menos da metade do gasto livre de
// costume (meta impossível ninguém olha) e nunca abaixo do limite. Meta cumprida não sobe no mês seguinte, a não ser que as
// parcelas empurrem. O Bruno pode fixar a dele em regras.metaCartao
// ({ valor, mes? }: com `mes`, só naquele). → um item por mês, deste em diante, contando que cada meta seja cumprida:
// [{ ym, meta, destino, comprometido, livre, mediaLivre, fixa }]
export function metasDoCartao(d, quantos = 1) {
  const destino = d?.regras?.limiteSaudavelItau || 0;
  if (!destino) return [];
  const minhas = d.regras.metaCartao, media = (l, f) => l.reduce((s, x) => s + f(x), 0) / l.length, atual = faturaCartao(d);
  const hist = faturasFechadas(d).slice(-3), deParcela = ym => soma(deOutros(d, ym).filter(x => !x.livre));
  return [null, ...compromissosFuturos(d, quantos - 1).meses].map(futuro => {
    const ym = futuro ? futuro.chave : d.periodo, ult = hist.slice(-3);
    const comprometido = centavos((futuro ? futuro.total - futuro.lancado : atual.comprometido) - deParcela(ym));
    const livre = ult.length ? media(ult, x => x.livre) : 0, fixa = minhas?.valor > 0 && (!minhas.mes || minhas.mes === ym);
    const passado = ult.at(-1), teto = passado?.meta && passado.casa <= passado.meta ? passado.meta : Infinity; // cumpriu: não volta para trás
    const degrau = ult.length ? Math.max(Math.min(media(ult, x => x.casa), comprometido + livre * 0.9, teto), comprometido + livre / 2) : 0;
    const meta = fixa ? minhas.valor : Math.max(destino, Math.round(degrau / 50) * 50);
    // o mês aberto entra na média com a meta ou com o que já foi, se passou dela
    hist.push(futuro ? { meta, casa: meta, livre: Math.max(0, meta - comprometido) } : { meta, casa: Math.max(meta, atual.valor - totalDeOutros(d)), livre: Math.max(meta - comprometido, atual.gastoLivre - soma(deOutros(d).filter(x => x.livre)), 0) });
    return { ym, meta, destino, comprometido, livre: centavos(Math.max(0, meta - comprometido)), mediaLivre: centavos(livre), fixa };
  });
}
// valor vazio = volta para a automática; alcance 'mes' ou 'todos'. destino = o limite saudável
export function mudarMetaDoCartao(dados, { valor, alcance = 'todos', destino }, hoje) {
  const d = structuredClone(dados), r = (d.regras ||= {}), feito = [];
  for (const v of [valor, destino]) if (v != null && !(v > 0 && v < 1e6)) throw new Error('Digite um valor maior que zero.');
  if (destino && destino !== r.limiteSaudavelItau) { r.limiteSaudavelItau = centavos(destino); feito.push(`limite saudável ${brl(destino)}`); }
  if (valor) { r.metaCartao = { valor: centavos(valor), ...(alcance === 'mes' ? { mes: d.periodo } : {}) }; feito.push(`${brl(valor)}${alcance === 'mes' ? ' só neste mês' : ''}`); }
  else if (r.metaCartao) { delete r.metaCartao; feito.push('automática'); }
  if (!feito.length) throw new Error('Nada mudou.');
  return registrar(d, hoje, `Meta do cartão: ${feito.join(', ')}.`);
}

// Quanto a fatura pode ter sem passar da meta do mês: a meta é sobre o gasto da casa, o dos outros não a ocupa. É o único
// lugar de onde as telas tiram o teto do cartão.
export function limiteDoCartao(d) {
  const [m] = metasDoCartao(d);
  return m ? centavos(m.meta + totalDeOutros(d)) : 0;
}

// Os números do cartão que se repetem no app (Hoje, topo, Mês, Mais, revisão do mês): fatura, meta, quanto cabe ou quanto
// passou, quanto dá por dia e onde fecha no ritmo. c: o mês do motor. Tela nenhuma refaz esta conta (v14.3).
export function cartaoDoMes(c, dados) {
  const limite = limiteDoCartao(dados), fatura = c?.itau || 0, sobra = limite ? centavos(limite - fatura) : 0;
  return { fatura, limite, cabe: Math.max(0, sobra), passou: Math.max(0, -sobra), porDia: centavos(c?.tetoPorDia || 0), ritmo: c?.itauProjetado || 0, uso: limite ? fatura / limite : 0 };
}

// Fora do ritmo diário: a compra pontual grande e a compra de outra pessoa (uma vez só, se for as duas coisas)
export function foraDoRitmo(d) {
  const it = cartao(d), pontuais = it?.pontuaisGrandes || [];
  const pontual = r => pontuais.some(x => Math.abs(x.valor - r.valor) < 0.005 && String(x.descricao).startsWith(r.descricao));
  return soma([...pontuais, ...deOutros(d).filter(x => x.livre && !(x.compra && pontual(x.compra)))]);
}

const slug = t => norm(t).replace(/[^a-z0-9]+/g, '-');
// O que cada pessoa tem a pagar, fatura por fatura: a entrada cai no mês seguinte, no dia em que a fatura vence
function entradasDeOutros(d) {
  const fim = (cartao(d)?.parcelamentos || []).filter(p => p.quemPaga).map(p => p.ultimaParcela || '').sort().at(-1) || '';
  const proxima = somaMeses(d.periodo, 1), ate = fim > proxima ? fim : proxima, saida = [];
  for (let ym = d.periodo; ym <= ate; ym = somaMeses(ym, 1)) {
    const itens = deOutros(d, ym).filter(x => !x.recebido);
    for (const pessoa of new Set(itens.map(x => x.pessoa))) {
      const ja = soma((d.receitas || []).filter(r => r.faturaDe === ym && r.quemPaga === pessoa));
      const valor = centavos(soma(itens.filter(x => x.pessoa === pessoa)) - ja);
      if (valor > 0.004) saida.push({ id: `outros-${slug(pessoa)}-${ym}`, mes: somaMeses(ym, 1), dia: d.calendario?.faturaCartao || 7, descricao: `${pessoa}: compras no cartão`, valor, categoria: 'extraordinaria', quemPaga: pessoa, faturaDe: ym, origem: 'app' });
    }
  }
  return saida;
}
// O caixa pronto para usar: a cópia da fatura refeita da lista e as entradas de quem divide o cartão. Todo dado que o app lê,
// importa ou grava passa por aqui (é o que garante o mesmo número em toda tela). Muda o `dados` recebido.
export const acertarCaixa = dados => espelharDeOutros(refazerFatura(dados));
// Devolve o mesmo caixa se nada mudou. A entrada que já caiu (mês virado e ainda não aberto) fica como foi marcada.
export function espelharDeOutros(dados) {
  const antes = dados.entradasFuturasApp || [], velhas = antes.filter(e => e.faturaDe);
  const novas = [...antes.filter(e => !e.faturaDe), ...entradasDeOutros(dados).map(e => velhas.find(v => v.id === e.id && v.feitoEm) || e)];
  return JSON.stringify(novas) === JSON.stringify(antes) ? dados : { ...dados, entradasFuturasApp: novas };
}

const PESSOAS = { pai: 'Pai', mae: 'Mãe', irmao: 'Irmão', irma: 'Irmã', sogro: 'Sogro', sogra: 'Sogra', cunhado: 'Cunhado', cunhada: 'Cunhada', tio: 'Tio', tia: 'Tia', primo: 'Primo', prima: 'Prima', amigo: 'Amigo', amiga: 'Amiga', empresa: 'Empresa' };
// "Presente, mas é meu pai que vai pagar" → Pai
export function quemPagaDaNota(nota) {
  const m = norm(nota || '').match(new RegExp(`\\b(${Object.keys(PESSOAS).join('|')})\\b[^.]*\\b(vai pagar|paga|pagou|vai reembolsar|reembolsa|vai devolver|devolve)\\b`));
  return m ? PESSOAS[m[1]] : '';
}
// compras da fatura aberta cuja observação diz que outra pessoa paga, e ninguém marcou
export const parecemDeOutros = d => (cartao(d)?.lancamentosApp || []).map((r, indice) => ({ ...r, indice, pessoa: r.quemPaga === undefined ? quemPagaDaNota(r.nota) : '' })).filter(r => r.pessoa && r.valor > 0);
// quem já pagou alguma coisa, para sugerir no formulário
export const pessoasQuePagam = d => [...new Set([...(cartao(d)?.lancamentosApp || []), ...(cartao(d)?.parcelamentos || []), ...(d.receitas || [])].map(x => x.quemPaga).filter(Boolean))];
