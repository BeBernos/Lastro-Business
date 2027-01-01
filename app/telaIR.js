// v15.7 — a vista do Imposto de Renda, dentro do Mais: quanto vai pagar ou receber, o que falta juntar, a conta aberta e as fichas
// prontas para copiar. Só desenha: toda conta é do ir.js. Os toques (data-imposto) abrem as folhas de folhasIR.js. Não importa do app.js.
import { brl, brl0, esc } from './graficos.js';
import { colunasRegua, valorCv } from './regua.js';
import { acoesCv, linhaCv, linkCv, listaCv, secaoCv } from './carvao.js';
import { INFORME, PAGAMENTOS, TABELAS, anoDoIR, contaDoIR, faltasDoIR, fichasDoIR } from './ir.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const nomeMes = ym => MESES[Number(ym.slice(5, 7)) - 1], maiusc = t => t.replace(/^./, c => c.toUpperCase());
const ddmm = d => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

// O ano na tela fica só na memória: abrir de novo volta ao ano da declaração em jogo
export const estadoIR = { ano: null };
export const anoNaTela = hoje => estadoIR.ano || anoDoIR(hoje);
const outrosAnos = hoje => { const a = Number(hoje.slice(0, 4)); return [a - 2, a - 1, a].filter(x => x !== anoNaTela(hoje) && x >= Math.min(...Object.keys(TABELAS))); };
// um toque: abre uma folha (data-imposto) ou leva a outra tela ("ir:aba/sub")
export const toqueIR = folha => (folha.startsWith('ir:') ? `data-ir-aba="${esc(folha.slice(3))}"` : `data-imposto="${esc(folha)}"`);

export function cabecaDoIR(dados, cart, hoje) {
  const ano = anoNaTela(hoje), c = contaDoIR(dados, cart, ano, hoje), base = { titulo: 'Mais', sub: `o dinheiro de ${ano}` }, n = faltasDoIR(c, dados, cart, hoje).length;
  if (!c.renda) return { ...base, eyebrow: `Imposto de Renda de ${ano}`, valor: 0, frase: 'Falta a renda do ano: registre um holerite ou o informe da empresa', grafico: '', fatos: [] };
  const paga = c.resultado > 0, estimados = c.informe.renda != null ? 0 : c.meses.filter(m => m.origem !== 'holerite').length;
  return { ...base, eyebrow: `${c.entregue ? 'Declarado' : paga ? 'A pagar' : 'A receber'} em ${ano + 1}`, valor: Math.abs(c.resultado),
    frase: c.entregue ? `Entregue em ${ddmm(c.entregue)}, pela ${c.melhor}: ${paga ? 'imposto a pagar' : 'imposto a receber'}` : `Pela ${c.melhor}, <b class="rg-v">${esc(brl0(c.vantagem))}</b> melhor que a ${c.melhor === 'completa' ? 'simplificada' : 'completa'}${estimados ? `. ${plural(estimados, 'mês ainda é estimado', 'meses ainda são estimados')}` : ''}`,
    grafico: colunasRegua({ hoje: hoje.slice(0, 4) === String(ano) ? Number(hoje.slice(5, 7)) - 1 : null, rotulo: `Imposto descontado do salário em cada mês de ${ano}`,
      itens: c.meses.map(m => ({ rotulo: nomeMes(m.mes).slice(0, 3), valor: m.irrf, prevista: m.origem !== 'holerite', dica: `${maiusc(nomeMes(m.mes))}: ${brl(m.irrf)} descontados${m.origem === 'holerite' ? '' : ', pela estimativa'}` })) }),
    fatos: [{ rotulo: 'Imposto do ano', valor: valorCv(c.devido), attr: 'data-ir-aba="mais/ir-conta"' }, { rotulo: 'Já descontado', valor: valorCv(c.retido), attr: 'data-ir-aba="mais/ir-conta"' }, { rotulo: 'Falta juntar', valor: n ? plural(n, 'item', 'itens') : 'nada', attr: 'data-ir-aba="mais/ir-falta"' }] };
}

export function irCv(dados, cart, hoje, o = {}) {
  const gh = o.github, ano = anoNaTela(hoje), c = contaDoIR(dados, cart, ano, hoje), ir = dados.ir || {}, partes = ['<span id="v10-mais-ir"></span>'], p = (...x) => partes.push(...x), nota = t => `<p class="cv-nota">${t}</p>`;
  const toca = folha => (gh && folha ? toqueIR(folha) : ''), link = (texto, folha) => (gh ? linkCv(texto, toqueIR(folha)) : ''), abre = (id, texto, aberto) => linkCv(aberto ? 'Ver menos' : texto, `data-${aberto ? 'fechar' : 'abrir'}="${id}"`);
  const faltas = faltasDoIR(c, dados, cart, hoje), passou = hoje > `${ano}-12-31`, anos = outrosAnos(hoje).map(a => linkCv(`Ver ${a}`, `data-ir-ano="${a}"`)).join(' ');

  p(secaoCv('Falta juntar', { id: 'v10-mais-ir-falta', contagem: faltas.length || null }), faltas.length ? listaCv(faltas.map(f => linhaCv({ titulo: f.titulo, sub: f.urgente ? `<span class="cai">${esc(f.porque)}</span>` : esc(f.porque), attr: toca(f.folha) })))
    : nota(c.entregue ? 'A declaração deste ano já foi entregue.' : ano < anoDoIR(hoje) ? 'O prazo desta declaração já passou: aqui é só para consultar.' : passou ? 'Tudo no lugar: dá para preencher a declaração pelas fichas.' : 'Tudo em dia por enquanto.'));

  const d = c.deducoes, dep = ir.dependentes || [], x = (titulo, sub, valor, folha = '', menos = false) => linhaCv({ titulo, sub: esc(sub), valor: `${menos && valor ? '−' : ''}${esc(brl(valor))}`, attr: toca(folha) });
  const holerites = c.meses.filter(m => m.origem === 'holerite').length, soSaude = c.pagamentos.filter(y => PAGAMENTOS[y.codigo]?.[1] === 'saude');
  p(secaoCv('A conta', { id: 'v10-mais-ir-conta', link: anos }), listaCv([
    x('Renda tributável', c.informe.renda != null ? 'pelo informe da empresa' : `${plural(holerites, 'holerite', 'holerites')}${holerites < 12 ? ` e ${12 - holerites} ${12 - holerites === 1 ? 'mês estimado' : 'meses estimados'}` : ''}; 13º e PPR ficam fora`, c.renda),
    x('INSS', 'descontado no salário', d.inss, '', true),
    x('Dependentes', dep.length ? dep.map(y => y.nome).join(', ') : 'nenhum registrado', d.dependentes, dep.length ? `dependente:${dep[0].id}` : 'dependente:novo', true),
    x('Saúde', soSaude.length ? `${plural(soSaude.length, 'pagamento', 'pagamentos')}, sem a parte reembolsada` : 'nenhum pagamento registrado', d.saude, '', true),
    ...(d.instrucao ? [x('Escola e faculdade', `até ${brl(3561.5)} por pessoa`, d.instrucao, '', true)] : []), ...(d.previdencia ? [x('Previdência PGBL', 'até 12% da renda', d.previdencia, '', true)] : []),
    x('Imposto pela completa', `sobre ${brl(c.completa.base)}${c.melhor === 'completa' ? ': é a melhor' : ''}`, c.completa.imposto),
    x('Imposto pela simplificada', `desconto único de ${brl(c.simplificada.deducoes)}${c.melhor === 'simplificada' ? ': é a melhor' : ''}`, c.simplificada.imposto),
    ...(c.exterior ? [x('Aplicações no exterior', '15% sobre o ganho do ano', c.exterior)] : []),
    x('Já descontado na fonte', 'sai do imposto', c.retido, '', true), x(c.resultado > 0 ? 'Falta pagar' : 'Volta para você', c.resultado > 0 ? 'em até 8 parcelas' : 'a restituição', Math.abs(c.resultado)),
  ]), c.melhor === 'simplificada' && c.completa.deducoes < c.simplificada.deducoes ? nota(`Cada recibo de saúde só baixa o imposto depois de mais ${esc(brl(c.simplificada.deducoes - c.completa.deducoes))} em deduções. Guarde mesmo assim: a conta decide sozinha.`) : '',
  c.provisoria ? nota(`A Receita ainda não publicou a tabela de ${ano}: a conta usa a última.`) : '');

  const mesesAbertos = o.abertos?.has('ir-meses'), fora = (ir.holerites || []).filter(h => h.mes.startsWith(`${ano}-`) && h.tipo !== 'mensal');
  const linhaMes = m => { const h = (ir.holerites || []).find(y => y.mes === m.mes && y.tipo === 'mensal'); return linhaCv({ titulo: maiusc(nomeMes(m.mes)), sub: m.origem === 'holerite' ? esc(`${brl0(m.irrf)} de imposto e ${brl0(m.inss)} de INSS`) : m.origem === 'previsto' ? 'ainda vai cair: estimado' : 'sem holerite: estimado', valor: esc(brl(m.bruto)), attr: toca(h ? `holerite:${h.id}` : `holerite:novo:${m.mes}`) }); };
  p(secaoCv('Salário', { id: 'v10-mais-ir-salario', link: link('Registrar', 'holerite:novo') }), listaCv([...(mesesAbertos ? c.meses.map(linhaMes) : []),
    ...fora.map(h => linhaCv({ titulo: { 13: '13º salário', ppr: 'PPR ou PLR', ferias: 'Férias' }[h.tipo], sub: esc(`${nomeMes(h.mes)}${h.tipo === 'ferias' ? '' : ': imposto só na fonte'}`), valor: esc(brl(h.bruto)), attr: toca(`holerite:${h.id}`) }))]), abre('ir-meses', 'Ver os 12 meses', mesesAbertos));

  const pg = [...c.pagamentos].reverse(), todos = o.abertos?.has('ir-pagos'), nomeDe = id => dep.find(y => y.id === id)?.nome;
  p(secaoCv('Saúde, escola e outros', { id: 'v10-mais-ir-pagos', contagem: pg.length || null, link: link('Registrar', 'pagamento:novo') }), pg.length ? listaCv((todos ? pg : pg.slice(0, 5)).map(y => linhaCv({ titulo: y.nome || PAGAMENTOS[y.codigo][0], sub: esc([ddmm(y.data), nomeDe(y.quem), y.reembolso && `reembolso de ${brl0(y.reembolso)}`, PAGAMENTOS[y.codigo][1] && !y.comprovante && 'sem recibo'].filter(Boolean).join(' · ')), valor: esc(brl(y.valor)), attr: toca(`pagamento:${y.id}`) })))
    : nota('Consulta, terapia, exame, escola: registre cada um com o que o plano devolveu. O que vale é o recibo ou a nota, com o CPF ou CNPJ de quem atendeu.'), pg.length > 5 ? abre('ir-pagos', `Ver os ${pg.length}`, todos) : '');

  const vendas = c.vendas;
  p(secaoCv('Vendas na bolsa', { id: 'v10-mais-ir-bolsa', contagem: vendas.length || null, link: link('Registrar', 'venda:novo') }), vendas.length ? listaCv([
    ...vendas.map(v => linhaCv({ titulo: `${String(v.ativo).toUpperCase()} em ${ddmm(v.data)}`, sub: v.custo == null ? '<span class="cai">falta o preço de compra</span>' : esc(`custou ${brl(v.custo)}: ${v.valor >= v.custo ? 'lucro' : 'prejuízo'} de ${brl(Math.abs(v.valor - v.custo))}`), valor: esc(brl(v.valor)), attr: toca(`venda:${v.id}`) })),
    ...c.bolsa.filter(b => b.darf).map(b => linhaCv({ titulo: `Guia de ${nomeMes(b.mes)}`, sub: b.pago ? esc(`paga em ${ddmm(b.pago)}`) : `<span class="${hoje > b.vence ? 'cai' : ''}">${hoje > b.vence ? 'venceu' : 'vence'} em ${ddmm(b.vence)}</span>`, valor: esc(brl(b.darf)), attr: toca(`darf:${b.mes}`) })),
  ]) : nota('Nenhuma venda de ETF, fundo imobiliário ou ação neste ano. Vendeu com lucro, o imposto é pago no mês seguinte, e o app avisa.'));

  const abertas = Object.entries(INFORME).filter(([k]) => c.informe[k] != null);
  if (passou || abertas.length) p(secaoCv('Conferir com o informe da empresa', { id: 'v10-mais-ir-informe', link: link(abertas.length ? 'Mudar' : 'Digitar', 'informe') }), abertas.length ? listaCv(abertas.map(([k, nome]) => { const dif = c.informe[k] - c.somado[k], tem = c.somado[k] > 0; return linhaCv({ titulo: nome, sub: !tem ? 'o app não tinha este número' : Math.abs(dif) < 1 ? 'bate com os holerites' : `<span class="cai">${esc(`os holerites somam ${brl(c.somado[k])}`)}</span>`, valor: esc(brl(c.informe[k])) }); }))
    : nota('Quando o informe chegar, digite os 5 números. O app compara com os holerites e passa a usar os do informe.'));

  const fichas = fichasDoIR(c, dados);
  p(secaoCv('Fichas para copiar', { id: 'v10-mais-ir-fichas', link: linkCv('Planilha', 'data-imposto="planilha"') }), listaCv(fichas.map(f => linhaCv({ titulo: f.titulo, sub: esc(`${plural(f.itens.length, 'item', 'itens')}${f.itens.some(i => i.estimado) ? ', com valores a confirmar' : ''}`), attr: `data-imposto="ficha:${f.id}"` }))),
    gh ? `<div class="v12-atalhos">${[['Novo bem', 'bem:novo'], ['Novo rendimento', 'rendimento:novo'], ['Novo dependente', 'dependente:novo']].map(([t, f]) => `<button type="button" ${toqueIR(f)}>${t}</button>`).join('')}</div>` : '',
    nota('As fichas têm os mesmos nomes do programa da Receita. Toque num campo para copiar. O app não envia a declaração: confira tudo com os informes antes de entregar.'),
    gh && passou ? acoesCv([{ rotulo: c.entregue ? 'Ainda não entreguei' : 'Já entreguei a declaração', attr: 'data-imposto="entregue"' }]) : '');
  return partes.join('');
}
