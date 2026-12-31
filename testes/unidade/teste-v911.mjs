// v9.11 — seletor de mês: quais meses aparecem, mês fechado, projeção (conta que se repete tocável) e fatura do mês
import { htmlAba, mesesDoSeletor, telaDoMes } from '../../app/telas.js';
import { cabecaDaTela } from '../../app/cabeca.js';
import { htmlTopoCarvao } from '../../app/v10.js';
let n = 0, f = 0; const ok = (nome, c, x = '') => { n++; if (!c) f++; console.log((c ? 'PASSA ' : 'FALHA ') + nome + (x ? ' — ' + x : '')); };
const dados = {
  periodo: '2026-11', despesasFixas: [{ id: 'fix-aluguel', descricao: 'Aluguel', valor: 2000, dia: 7 }], receitas: [], obrigacoesCaixa: [],
  mesesFechados: [{ periodo: '2026-09', resultado: { saldo: 10 } }, { periodo: '2026-10', fechadoEm: '2026-10-31', itau: 5000, resultado: { receitaTotal: 9000, fixasTotal: 4000, variaveisTotal: 5100, saldo: -100 }, lancamentosApp: [{ data: '2026-10-22', descricao: 'Loja X', valor: 26.7, cat: 'Games' }] }],
  historicoItau: [{ mes: 'Outubro', valor: 5000, status: 'fechado' }],
  valoresConhecidos: [{ mes: '2026-12', lista: 'despesasFixas', id: 'fix-aluguel', valor: 2100 }],
};
const mes = (abertura, final, evs) => ({ label: 'x', abertura, final, min: abertura - 500, minDia: 10, evs });
const m = { p12: { meses: [mes(1000, 1500, [{ dia: 7, desc: 'Aluguel', valor: -2000 }, { dia: 30, desc: 'Salário', valor: 2500 }]), mes(1500, 1400, [{ dia: 7, desc: 'Aluguel', valor: -2000 }])] }, cf: { meses: [{ chave: '2026-12', ano: 2026, mes: 12, total: 700, ativas: [] }], recorrentes: [] } };
ok('meses: fechados, o atual e os da projeção', mesesDoSeletor(dados, m).join() === '2026-09,2026-10,2026-11,2026-12,2027-01');
m.c = { itau: 0, caixa: 0, receitas: 0 }; m.tl = { porDia: [{ dia: 1, saldo: 0, eventos: [] }] };
m.p12.meses.forEach((x, i) => Object.assign(x, { ano: i ? 2027 : 2026, mes: i ? 1 : 12, porDia: [{ dia: 7, saldo: x.min, eventos: x.evs.slice(0, 1) }, { dia: 30, saldo: x.final, eventos: x.evs.slice(1) }] }));
const alto = (mesVer, vista) => cabecaDaTela('mes', m, dados, null, new Date('2026-11-12T12:00:00-03:00'), { mesVer, vista, github: true }), sel = htmlTopoCarvao(alto('2026-12'));
ok('mês que vem: setas para nov e jan, e o nome volta para o mês aberto', /data-mes-ver="2026-11"/.test(sel) && /data-mes-ver="2027-01"/.test(sel) && /topo-mes-nome" data-mes-ver=""/.test(sel));
ok('último mês: seta para frente desligada', /disabled aria-label="Próximo mês"/.test(htmlTopoCarvao(alto('2027-01'))));
const fechado = telaDoMes('2026-10', m, dados, { github: true });
ok('mês fechado: sobra, totais e "Corrigir"', alto('2026-10').eyebrow === 'Faltou em outubro' && alto('2026-10').valor === -100 && /data-mes-fechado="2026-10"/.test(fechado) && /9\.000,00/.test(fechado));
ok('Rafael (sem token) não vê "Corrigir"', !/data-mes-fechado/.test(telaDoMes('2026-10', m, dados)));
const fut = telaDoMes('2026-12', m, dados, { github: true, hoje: '2026-11-12' });
ok('projeção: sobra prevista e a conta que se repete abre o valor só daquele mês', alto('2026-12').valor === 500 && /data-valor-futuro="despesasFixas\|fix-aluguel\|2026-12"/.test(fut) && /valor deste mês já informado/.test(fut));
ok('projeção: lançar já com a data daquele mês', /data-nova-data="2026-12-12"/.test(fut));
const cartao = mesVer => htmlAba('mes', m, dados, { hoje: '2026-11-12', abertos: new Set(['cartao-mes']), mesVer });
ok('cartão no mês que vem: a fatura daquele mês; no Resumo, uma linha leva a ela', alto('2026-12', 'cartao').eyebrow === 'Fatura de dezembro' && /data-ver-cartao/.test(fut));
ok('cartão no mês fechado: fatura e compras do app', alto('2026-10', 'cartao').valor === 5000 && /Loja X/.test(cartao('2026-10')));
console.log(`${n - f}/${n}`); process.exit(f ? 1 : 0);
