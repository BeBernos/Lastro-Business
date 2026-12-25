// v13.1 — um teste por conserto (o que só quebra noutra data ou com outros números está no teste-futuro.mjs).
//   node testes/unidade/teste-v131.mjs
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const R = '../../app/';
const { acertarComBanco, caixaHoje, guardarComposicao, lancarCartao, lancarPix, levarFeitos, novoItem, pareceLancado, somaMeses } = await import(R + 'lancamentos.js');
const { faturasFechadas, rodarMotor } = await import(R + 'motor.js');
const { proximasContas } = await import(R + 'resumo.js');
const { cobrancasEmDobro, textoDobro } = await import(R + 'extrato.js');
const { conferirNumeros } = await import(R + 'conferencia.js');
const { gerarDemo } = await import(R + 'demo/gerar.js');

let falhas = 0;
const confere = (nome, cond, extra = '') => { if (!cond) falhas++; console.log(cond ? 'PASSA' : 'FALHA', nome, cond ? '' : extra); };
const HOJE = '2026-12-20', demo = () => gerarDemo(HOJE).cf;
const comprar = (d, x) => lancarCartao(d, { cat: 'Clothing', data: HOJE, ...x }, HOJE);
const livres = d => faturasFechadas(d).map(f => Math.round(f.livre));

// 1. parcelar muito hoje não deixa as faturas passadas mais baratas
const base = demo(), cheio = comprar(comprar(base, { valor: 6000, descricao: 'Loja A', parcelas: 3 }), { valor: 4000, descricao: 'Loja B', parcelas: 2 });
confere('compra parcelada hoje não mexe no gasto livre das faturas fechadas', livres(base).join() === livres(cheio).join(), `${livres(base)} × ${livres(cheio)}`);
const fim = d => rodarMotor(d).p12.meses[0].porDia.at(-1).saldo;
confere('e a projeção cai com as parcelas (antes, subia)', fim(cheio) < fim(base));

// 2. a virada do mês guarda a composição da fatura que fechou
const per = base.periodo, novo = structuredClone(base); novo.periodo = somaMeses(per, 1);
novo.historicoItau = [...base.historicoItau, { mes: 'Dezembro', valor: 5000, status: 'fechado' }].slice(-6);
const c = guardarComposicao(base, novo).historicoItau.at(-1).composicao;
confere('mês novo aplicado: a fatura que fechou leva parcelas e assinaturas', c && c.parcelas >= 0 && c.agendado > 0, JSON.stringify(c));
confere('mesmo mês: nada muda', guardarComposicao(base, structuredClone(base)).historicoItau.every(h => !h.composicao));

// 3. mês virado: as contas do mês novo aparecem
const m = rodarMotor(base), depois = proximasContas(m, base, new Date('2027-01-04T12:00:00-03:00'));
confere('4 de janeiro, dezembro sem fechar: aparecem contas de janeiro', depois.length > 0 && depois.every(x => x.data >= '2027-01-04'), JSON.stringify(depois.slice(0, 2)));

// 4. Uber provisório + final
const pend = comprar(base, { valor: 27.94, descricao: 'Uber PENDING', cat: 'Transportation' });
confere('ao lançar o final, avisa da cobrança provisória', !!pareceLancado(pend, { valor: 31.4, data: HOJE, loja: 'Uber *TRIP' }));
confere('valor muito diferente não avisa', !pareceLancado(pend, { valor: 80, data: HOJE, loja: 'Uber *TRIP' }));
const dois = comprar(pend, { valor: 31.4, descricao: 'Uber *TRIP', cat: 'Transportation' });
const par = cobrancasEmDobro(dois).filter(x => x.pendente);
confere('as duas na fatura viram um par, com o valor da provisória', par.length === 1 && Math.abs(par[0].valor - 27.94) < 0.005 && !/undefined|NaN/.test(textoDobro(par[0])), JSON.stringify(par));

// 5. Conferir com o banco depois da virada: o caixa passa a bater e o acerto cai no dia de hoje, não num dia inventado de dezembro
const jan = '2027-01-04', certo = acertarComBanco(base, { saldo: caixaHoje(base, jan) + 100 }, jan);
confere('acerto em janeiro com dezembro aberto: o caixa bate', Math.abs(caixaHoje(certo, jan) - caixaHoje(base, jan) - 100) < 0.01, `${caixaHoje(certo, jan)} × ${caixaHoje(base, jan)}`);
confere('e o acerto leva a data de verdade', JSON.stringify(certo).includes(jan));

// 5b. o que foi pago ou recebido em janeiro antes do fechamento não some nem conta duas vezes quando o mês abre
let antes = novoItem(base, { tipo: 'receita', descricao: 'Reembolso Y', valor: 250, data: jan, pago: true, categoria: 'extraordinaria' }, jan, 1);
antes = lancarPix(antes, { valor: 300, descricao: 'Oficina', categoria: 'Transportation', data: jan, parcelas: 3 }, jan, 2);
confere('lançado em janeiro com dezembro aberto: o caixa de hoje já conta', Math.abs(caixaHoje(antes, jan) - caixaHoje(base, jan) - 150) < 0.01);
const abre = lista => { const n = gerarDemo('2027-01-04').cf; n.entradasFuturasApp = lista ? structuredClone(antes.entradasFuturasApp) : []; n.parcelamentosExternos = lista ? structuredClone(antes.parcelamentosExternos) : []; return n; };
for (const [caso, crua] of [['o Claude deixou nas listas de futuros', abre(true)], ['o Claude esqueceu de vez', abre(false)]]) {
  const x = levarFeitos(antes, crua);
  confere(`mês aberto, ${caso}: entra uma vez só no caixa`, Math.abs(caixaHoje(x, jan) - caixaHoje(crua, jan) - 150) < 0.01 && !x.entradasFuturasApp.length, `${caixaHoje(x, jan) - caixaHoje(crua, jan)}`);
  const p = x.parcelamentosExternos;
  confere(`mês aberto, ${caso}: as outras 2 parcelas continuam`, p.length === 1 && p[0].atual === '2/3' && p[0].primeiraParcela === '2027-02' && p[0].ultimaParcela === '2027-03' && !p[0].feitoEm, JSON.stringify(p));
  confere(`mês aberto, ${caso}: rodar de novo não repete`, caixaHoje(levarFeitos(antes, x), jan) === caixaHoje(x, jan) && levarFeitos(antes, x).parcelamentosExternos.length === 1);
}

// 6. recorrente comprada depois de o cartão fechar entra na próxima fatura e continua sendo recorrente
const rec = comprar(base, { valor: 39.9, descricao: 'Streaming X', recorrente: true, proximaFatura: true });
confere('recorrente na próxima fatura fica nas assinaturas', JSON.stringify(rec.despesasVariaveis.find(x => x.id === 'var-itau').assinaturas).includes('Streaming X'));

// 7. o app confere as próprias faturas previstas
confere('a conferência não acusa a demonstração', !conferirNumeros(m, base).some(x => x.id === 'cartao'));
process.exit(falhas ? 1 : 0);
