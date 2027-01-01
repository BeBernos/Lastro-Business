// v12.8: o app confere as próprias contas. Os números errados de dezembro/2026 (salário das férias em todos os meses,
// reserva contada duas vezes, sobra que faltaria em fevereiro) tinham uma coisa em comum: ninguém somava de volta. Aqui o
// app refaz a conta por outro caminho e diz o que não bate. Funções puras; aparece em Plano › Conferir e no Diagnóstico.
import { brl, brl0, esc } from './graficos.js';
import { posicao } from './carteira.js';
import { composicaoFatura } from './extrato.js';
import { alocacaoVsAlvo } from './estrategia.js';
import { livreDeVerdade, piorAFrente } from './indicadores.js';
import { ondeAplicar } from './v12.js';
import { contaDaCompra, financiado } from './imovel.js';
import { anoDoIR, contaDoIR } from './ir.js';
import { hojeBrasil } from './lancamentos.js';

const soma = l => l.reduce((t, v) => t + (Number(v) || 0), 0);

// → [{ id, titulo, texto }] só do que não bate; vazio = tudo certo. Conta que quebra também é resposta ("não deu para conferir").
export function conferirNumeros(m, dados, cart, ctx) {
  const out = [];
  const tenta = (id, titulo, fn) => { try { const texto = fn(); if (texto) out.push({ id, titulo, texto }); } catch (e) { out.push({ id, titulo, texto: `Não deu para conferir (${esc(e.message)}).` }); } };

  // v14.3: a lista de compras (a da planilha) contra o número das telas. Antes comparava dois totais guardados, e os dois
  // podiam estar errados juntos
  tenta('fatura', 'Fatura não bate com as compras', () => {
    const it = (dados.despesasVariaveis || []).find(x => x.id === 'var-itau');
    if (!it) return '';
    const lista = composicaoFatura(dados).total, cats = soma((it.categorias || []).map(c => c.valor)), tela = m?.c?.itau ?? it.valor;
    return Math.max(Math.abs(lista - tela), Math.abs(cats - tela)) > 0.005 ? `A fatura está em ${brl(tela)}, as compras dela somam ${brl(lista)} e as categorias, ${brl(cats)}.` : '';
  });

  // o salário que a projeção pôs em cada mês × o que os dados dizem dele, lido direto dos campos (sem as funções da projeção)
  tenta('salario', 'Salário errado na projeção', () => {
    const itens = (dados.receitas || []).filter(r => r.categoria === 'salario'), nomes = new Set(itens.map(r => r.descricao));
    const conhecido = (id, mes) => (dados.valoresConhecidos || []).find(v => v.lista === 'receitas' && v.id === id && v.mes === mes)?.valor;
    const base = r => (r.editadoApp && r.editadoApp < dados.periodo ? undefined : r.valorProximos ?? r.valorBase) ?? r.valor;
    const errados = (m?.p12?.meses || []).map(x => {
      const naConta = soma((x.porDia || []).flatMap(p => p.eventos || []).filter(e => e.valor > 0 && nomes.has(e.desc)).map(e => e.valor));
      return { label: x.label, naConta, certo: soma(itens.map(r => conhecido(r.id, `${x.ano}-${String(x.mes).padStart(2, '0')}`) ?? r.valorBaseFuturo ?? base(r))) };
    }).filter(x => x.naConta > 0 && Math.abs(x.naConta - x.certo) > 1);
    return errados.length ? `${esc(errados[0].label)} está com ${brl0(errados[0].naConta)} e o certo é ${brl0(errados[0].certo)}${errados.length > 1 ? ` (e mais ${errados.length - 1} ${errados.length === 2 ? 'mês' : 'meses'})` : ''}.` : '';
  });

  // v13.1: a projeção do cartão contra o que as faturas foram de verdade: prever menos da metade do que se gasta é
  // sinal de conta errada, mesmo que nenhuma parte pareça errada sozinha (era o caso com muitas parcelas novas).
  tenta('cartao', 'Faturas previstas baixas demais', () => {
    const fechadas = (dados.historicoItau || []).filter(h => h.status === 'fechado' && h.valor > 0).slice(-3).map(h => h.valor);
    const previstas = (m?.p12?.meses || []).slice(1, 7).map(x => -((x.evs || []).find(e => /^Fatura do cartão/.test(e.desc))?.valor || 0));
    const media = l => soma(l) / l.length;
    return fechadas.length && previstas.length && media(previstas) < media(fechadas) * 0.55
      ? `Os próximos meses contam com faturas de ${brl0(media(previstas))} e as 3 últimas foram de ${brl0(media(fechadas))}: a projeção pode estar otimista.` : '';
  });

  // v15.6: a compra do imóvel: as partes somam o que se deve, a dívida acaba no fim e, levada para a projeção, a parcela está lá
  if (dados.imovel) tenta('imovel', 'A conta do imóvel não fecha', () => {
    const im = dados.imovel, hoje = hojeBrasil(), f = financiado(im, hoje), c = contaDaCompra(im, { hoje }), sim = f?.sim || c.sim;
    if (!f && Math.abs(c.saldo.chaves - c.usado - c.financiar - c.falta) > 0.02) return `FGTS, banco e entrada somam ${brl(c.usado + c.financiar + c.falta)} e a dívida nas chaves é ${brl(c.saldo.chaves)}.`;
    if (sim && sim.saldos.at(-1) > 1) return `No fim do prazo ainda sobrariam ${brl(sim.saldos.at(-1))} a pagar ao banco.`;
    const g = im.naProjecao && (dados.gastosGrandes || []).find(x => x.id === 'imovel-parcela'), ult = m?.p12?.meses?.at(-1);
    return g && ult && g.mes <= `${ult.ano}-${String(ult.mes).padStart(2, '0')}` && !(ult.evs || []).some(e => e.desc.includes(g.nome)) ? 'A parcela do banco não está na projeção.' : '';
  });

  // v15.7: o Imposto de Renda: resultado = imposto − retido, e a declaração escolhida é mesmo a mais barata
  if (dados.ir) tenta('ir', 'A conta do Imposto de Renda não fecha', () => {
    const hoje = hojeBrasil(), c = contaDoIR(dados, cart, anoDoIR(hoje), hoje), menor = Math.min(c.completa.imposto, c.simplificada.imposto) + c.exterior;
    return Math.abs(c.devido - menor) > 0.02 || Math.abs(c.devido - c.retido - c.resultado) > 0.02 ? `O imposto seria ${brl(menor)} e a tela mostra ${brl(c.devido)}.` : '';
  });

  if (!cart) return out;

  tenta('classes', 'Classes somam mais que a carteira', () => {
    const al = alocacaoVsAlvo(cart), total = posicao(cart).total;
    return al && al.base > total + 1 ? `As classes somam ${brl0(al.base)} e a carteira tem ${brl0(total)}: algum valor entrou duas vezes.` : '';
  });

  // o que o app manda aplicar não pode derrubar o caixa abaixo da folga em nenhum dia da projeção
  tenta('sobra', 'Sobra para aplicar maior do que o caixa aguenta', () => {
    const pior = piorAFrente(m), o = ondeAplicar(m, dados, cart, ctx);
    if (!pior || o?.modo !== 'aplicar') return '';
    const l = livreDeVerdade(m, dados, cart, ctx), fica = pior.saldo - l.aportes - o.valor;
    return fica < l.folga - 1 ? `Aplicando ${brl0(l.aportes + o.valor)}, a conta cairia para ${brl0(fica)} em ${pior.dia} de ${esc(pior.mes)}, abaixo da folga de ${brl0(l.folga)}.` : '';
  });
  return out;
}
