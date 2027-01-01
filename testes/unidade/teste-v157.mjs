// v15.7 — o Imposto de Renda: a tabela de cada ano, completa × simplificada, holerites e estimativa, custo na bolsa, vendas e guia, as fichas,
// o que falta e o que o conector grava. Sem dados reais: os valores são inventados e os de referência foram feitos à mão pelas tabelas.
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const R = new URL('../../app/', import.meta.url), imp = f => import(new URL(f, R));
const I = await imp('ir.js'), P = await imp('parcial.js'), T = await imp('telaIR.js'), V = await imp('virada.js'), L = await imp('lancamentos.js'), Inv = await imp('investimentos.js'), F = await imp('fazer.js');
const { gerarDemo } = await imp('demo/gerar.js'), { rodarMotor } = await imp('motor.js'), { conferirNumeros } = await imp('conferencia.js'), { contexto } = await imp('resumo.js');
const { cabecaDaTela } = await imp('cabeca.js'), { htmlTopoCarvao } = await imp('v10.js'), { htmlAba } = await imp('telas.js');
let ok = 0, falhas = 0;
const confere = (nome, cond, extra = '') => { if (cond) { ok++; console.log('PASSA', nome); } else { falhas++; console.log('FALHA', nome, extra); } };
const perto = (a, b, tol = 0.011) => Math.abs(a - b) <= tol, recusa = (nome, fn, re) => { let m = ''; try { fn(); } catch (e) { m = e.message; } confere(nome, re.test(m), m || 'não recusou'); };

// ---------- a tabela ----------
for (const [ano, t] of Object.entries(I.TABELAS)) for (const [i, [ate, , ]] of t.faixas.slice(0, -1).entries()) { const de = (x, k) => x * t.faixas[k][1] - t.faixas[k][2]; confere(`${ano}: a faixa ${i + 1} emenda na seguinte`, perto(de(ate, i), de(ate, i + 1), 0.02)); }
const t26 = I.tabelaDe(2026), t25 = I.tabelaDe(2025);
confere('2025: base de 100.000 dá 16.646,22', I.impostoAnual(100000, 120000, t25) === 16646.22, I.impostoAnual(100000, 120000, t25));
confere('2026: base de 100.000 dá 16.595,34', I.impostoAnual(100000, 120000, t26) === 16595.34, I.impostoAnual(100000, 120000, t26));
confere('2026: renda até 60 mil não paga', I.impostoAnual(48000, 60000, t26) === 0);
confere('2026: a redução some em 88.200', I.impostoAnual(70560, 88200, t26) >= 8499 && perto(I.impostoAnual(70560, 88200, t26), I.impostoAnual(70560, 88201, t26), 0.05));
confere('ano sem tabela publicada usa a última e avisa', I.tabelaDe(2031).provisoria && !t26.provisoria && I.tabelaDe(2031).simplificado === 17640);
confere('de janeiro a maio vale o ano que passou', I.anoDoIR('2027-05-31') === 2026 && I.anoDoIR('2027-06-01') === 2027);

// ---------- a conta ----------
const H = '2027-02-20', mensal = (m, x = {}) => ({ id: `h${m}`, mes: `2026-${String(m).padStart(2, '0')}`, tipo: 'mensal', bruto: 10000, inss: 900, irrf: 1500, ...x });
const ir = { dependentes: [{ id: 'f', nome: 'Filho', codigo: '21' }], holerites: [...Array.from({ length: 12 }, (_, i) => mensal(i + 1)), { id: 'd', mes: '2026-12', tipo: '13', bruto: 10000, inss: 900, irrf: 1500 }],
  pagamentos: [{ id: 'p1', data: '2026-03-10', codigo: '12', nome: 'Psi', doc: '1', valor: 200, reembolso: 150 }, { id: 'p2', data: '2026-04-10', codigo: '12', nome: 'Psi', doc: '1', valor: 200 }, { id: 'p3', data: '2026-04-10', codigo: '01', quem: 'f', valor: 9000, comprovante: true }, { id: 'p4', data: '2026-04-10', codigo: '36', valor: 90000, comprovante: true }, { id: 'p5', data: '2026-04-10', codigo: '70', valor: 30000 }] };
const d = { periodo: '2027-02', ir }, c = I.contaDoIR(d, null, 2026, H);
confere('renda = os 12 salários, sem o 13º', c.renda === 120000 && c.retido === 18000 && c.salario.decimo === 7600, `${c.renda} ${c.salario.decimo}`);
confere('saúde = pago menos o reembolso', c.deducoes.saude === 250, c.deducoes.saude);
confere('escola até o limite por pessoa; PGBL até 12%; aluguel não desconta', c.deducoes.instrucao === 3561.5 && c.deducoes.previdencia === 14400);
confere('completa: renda menos tudo', perto(c.completa.base, 120000 - 10800 - 2275.08 - 250 - 3561.5 - 14400) && c.completa.imposto === I.impostoAnual(c.completa.base, 120000, t26), c.completa.base);
confere('simplificada: 20% até o limite', c.simplificada.base === 120000 - 17640);
confere('fica com a menor, e o resultado é imposto menos retido', c.melhor === 'completa' && perto(c.resultado, c.completa.imposto - 18000));
const so = I.contaDoIR({ periodo: '2027-02', ir: { holerites: ir.holerites } }, null, 2026, H);
confere('sem deduções a simplificada ganha', so.melhor === 'simplificada' && perto(so.vantagem, so.completa.imposto - so.simplificada.imposto));
const comInforme = I.contaDoIR({ ...d, ir: { ...ir, informes: { 2026: { renda: 121000, irrf: 18100 } } } }, null, 2026, H);
confere('o informe vale mais que a soma, campo a campo', comInforme.renda === 121000 && comInforme.retido === 18100 && comInforme.deducoes.inss === 10800);
const fura = I.contaDoIR({ periodo: '2027-02', ir: { holerites: [mensal(2, { bruto: 9000 }), mensal(6, { bruto: 11000 })] } }, null, 2026, H).meses.map(m => `${m.bruto}${m.origem[0]}`).join(' ');
confere('mês sem holerite usa o anterior mais perto, marcado', fura === '9000e 9000h 9000e 9000e 9000e 11000h 11000e 11000e 11000e 11000e 11000e 11000e', fura);
// v15.7.1: em janeiro o caixa já virou, e a folha de agora ainda estima o ano que passou (a tela abria zerada)
{ const folha = { salarioBruto: 9000, trienio: 100, inssTeto: 900, dependentes: 1, deducaoPorDependente: 189.59, aliquotaIRRF: 0.275, parcelaDeduzirIRRF: 908.73 };
  for (const periodo of ['2026-12', '2027-01', '2027-05']) { const x = I.contaDoIR({ periodo, folha, ir: {} }, null, 2026, `${periodo}-28`); confere(`${periodo}: sem holerite, a renda de 2026 é estimada pela folha`, x.renda === 109200 && x.retido > 0 && x.meses.every(m => m.origem !== 'vazio'), x.renda); }
  const virado = gerarDemo('2027-01-01').cf; confere('e a tela de 1º de janeiro já abre com número', I.contaDoIR({ ...virado, ir: { dependentes: virado.ir.dependentes } }, null, 2026, '2027-01-01').renda > 0); }
confere('ano sem nada não inventa renda', I.contaDoIR({ periodo: '2027-02', folha: { salarioBruto: 9000 }, ir: {} }, null, 2025, H).renda === 0);
confere('mês que ainda vai cair é previsto, não falta', I.mesesDoAno({ periodo: '2026-07', ir: { holerites: [mensal(1)] } }, 2026, '2026-07-10').map(m => m.origem[0]).join('') === 'heeeeepppppp');
const ext = I.contaDoIR({ ...d, ir: { ...ir, rendimentos: [{ id: 'x', ano: 2026, ficha: 'exterior', nome: 'A', valor: 1000, imposto: 30 }, { id: 'y', ano: 2026, ficha: 'tributavel', nome: 'B', valor: 500, imposto: 10 }, { id: 'z', ano: 2025, ficha: 'isento', nome: 'C', valor: 9 }] } }, null, 2026, H);
confere('exterior: 15% do ganho menos o que já pagou lá', ext.exterior === 120 && perto(ext.devido, ext.completa.imposto + 120));
confere('outro rendimento tributável soma na renda e no retido; o de outro ano fica fora', ext.renda === 120500 && ext.retido === 18010 && ext.rendimentos.length === 2);

// ---------- a bolsa ----------
const mes = (fluxos = [], ativos = { etfs: { aaaa11: 1 }, fiis: { bbbb11: 1 } }) => ({ ativos, fluxos });
const cart = { target_allocation: {}, custo_medio: { ativos: { aaaa11: { qtd: 15, pm: 110 }, bbbb11: { qtd: 5, pm: 100 } } }, historico_mensal: {
  '2025-12': mes(), '2026-03': mes([{ tipo: 'resgate', ativo: 'aaaa11', valor: 1300, cotas: 10, data: '2026-03-10', idCaixa: 'v1' }, { tipo: 'resgate', ativo: 'bbbb11', valor: 400, cotas: 5, data: '2026-03-11', idCaixa: 'v2' }]),
  '2026-05': mes([{ tipo: 'resgate', ativo: 'bbbb11', valor: 1700, cotas: 10, custo: 1000, data: '2026-05-04', idCaixa: 'v3' }]), '2026-08': mes([{ tipo: 'aporte', ativo: 'aaaa11', valor: 600, cotas: 5, data: '2026-08-04' }]), '2027-02': mes() } };
// hoje 15 a 110 (1650); antes da compra de 5 por 600: 10 a 105; antes da venda de 10: 20 a 105
confere('custo em 31/12 de antes: desfaz compra e venda', JSON.stringify(I.custoEm(cart, 'aaaa11', '2025-12-31')) === '{"qtd":20,"pm":105,"custo":2100}', JSON.stringify(I.custoEm(cart, 'aaaa11', '2025-12-31')));
confere('compra sem o número de cotas: não inventa', I.custoEm({ ...cart, historico_mensal: { ...cart.historico_mensal, '2026-09': mes([{ tipo: 'aporte', ativo: 'aaaa11', valor: 100, data: '2026-09-01' }]) } }, 'aaaa11', '2026-08-31') === null);
confere('mês de antes do app, sem os ativos: não inventa', I.custoEm({ ...cart, historico_mensal: { ...cart.historico_mensal, '2026-01': { fluxos: [] } } }, 'aaaa11', '2025-12-31') === null && I.custoEm(cart, 'aaaa11', '2024-12-31') === null);
const vendas = I.vendasNaBolsa(cart, {});
confere('a venda de antes acha o custo pelo preço médio daquele dia', vendas[0].custo === 1050 && vendas[0].tipo === 'etf' && vendas[1].custo === 500 && vendas[1].tipo === 'fii' && vendas[2].custo === 1000, JSON.stringify(vendas));
const b = I.bolsaMesAMes(vendas);
confere('ETF: 15% do lucro, mesmo vendendo pouco', b[0].comum === 250 && b[0].darf === 37.5, JSON.stringify(b[0]));
confere('FII: o prejuízo de março abate o lucro de maio, e só o de FII', b[0].perdaFii === 100 && b[1].fii === 700 && b[1].darf === 120, JSON.stringify(b[1]));
confere('a guia vence no último dia útil do mês seguinte', b[0].vence === '2026-04-30' && I.bolsaMesAMes(vendas, { feriados: { '2026-04-30': 'x' } })[0].vence === '2026-04-29' && b[1].vence === '2026-06-30');
const acao = (valor, custo, m = '01', tipo = 'acao') => ({ id: `${m}${valor}`, data: `2026-${m}-10`, ativo: 'x', tipo, valor, custo });
confere('ação: isenta até 20 mil vendidos no mês; acima paga', I.bolsaMesAMes([acao(20000, 15000)])[0].darf === 0 && I.bolsaMesAMes([acao(20000, 15000)])[0].isento === 5000 && I.bolsaMesAMes([acao(20001, 15001)])[0].darf === 750);
const pouco = I.bolsaMesAMes([acao(140, 100, '01', 'etf'), acao(140, 100, '02', 'etf')]);
confere('menos de R$ 10 não gera guia: soma no mês seguinte', pouco[0].darf === 0 && pouco[1].darf === 12, JSON.stringify(pouco));
confere('venda registrada à mão troca a do app', I.vendasNaBolsa(cart, { vendas: [{ id: 'm', de: 'v1', data: '2026-03-10', ativo: 'aaaa11', tipo: 'etf', valor: 1300, custo: 1300 }] }).length === 3);
{ const { cf, cart: k } = gerarDemo('2026-10-20'), cm = k.custo_medio.ativos.ivvb11, x = L.novoResgate(cf, { ativo: 'ivvb11', nome: 'IVVB11', valor: 700, dia: 20, cotas: 2 }, '2026-10-20', 1), s = Inv.sincronizar(cf, x, k, '2026-10-20').cart, f = s.historico_mensal['2026-10'].fluxos.at(-1);
  confere('vender no app guarda o custo das cotas', f.custo === Math.round(cm.pm * 2 * 100) / 100, JSON.stringify(f));
  const abertos = I.darfsAbertos(x, s, '2026-10-20'), faz = F.paraFazer(x, s, '2026-10-20').find(y => y.tipo === 'imposto');
  confere('e o Para fazer avisa a guia, com o vencimento', abertos.length === 1 && perto(abertos[0].darf, (700 - 625) * 0.15) && faz?.quando === '2026-11-30' && faz.valor === abertos[0].darf, JSON.stringify(faz));
  confere('paga, some', !I.darfsAbertos(I.salvarIR(x, { darfs: { '2026-10': '2026-11-10' } }, 'teste', '2026-10-20'), s, '2026-10-20').length);
  confere('guia velha não é cobrada: 60 dias depois de vencer, só fica na lista de vendas', I.darfsAbertos(x, s, '2027-01-29').length === 1 && !I.darfsAbertos(x, s, '2027-01-30').length); }

// ---------- fichas ----------
const im = { nome: 'Casa Um', tipo: 'Casa', preco: 300000, compradoEm: '2025-09-20', pagamentos: [{ id: 1, data: '2025-09-20', valor: 30000, tipo: 'entrada', comprovante: true }, { id: 2, data: '2026-02-01', valor: 500, tipo: 'obra', quemPaga: 'Avó' }, { id: 3, data: '2026-03-01', valor: 500, tipo: 'obra', quemPaga: 'Avó' }, { id: 4, data: '2027-01-01', valor: 9, tipo: 'obra' }] };
const tudo = { ...d, imovel: im, ir: { ...ir, empresa: { nome: 'Firma', cnpj: '9' }, bens: [{ id: 'aaaa11', cnpj: '7', valores: { 2026: 1234 } }, { id: 'carro', grupo: '02', codigo: '01', nome: 'Carro', valores: { 2025: 50000, 2026: 50000 } }, { id: 'bbbb11', ignorar: true }] } };
const ct = I.contaDoIR(tudo, cart, 2026, H), bem = id => ct.bens.find(x => x.id === id), fichas = I.fichasDoIR(ct, tudo), campo = (f, i, nome) => fichas.find(x => x.id === f).itens[i].campos.find(x => x[0] === nome)?.[1];
confere('imóvel: o pago até cada 31/12, com o que outra pessoa pagou', bem('imovel').antes === 30000 && bem('imovel').agora === 31000 && bem('imovel').codigo === '12' && /comprado em 20\/09\/2025/.test(bem('imovel').texto), JSON.stringify(bem('imovel')));
confere('quem pagou a parcela vira doação, código 14', ct.rendimentos.some(r => r.codigo === '14' && r.nome === 'Avó' && r.valor === 1000));
confere('o valor digitado vale mais e guarda o que o app tinha', bem('aaaa11').agora === 1234 && bem('aaaa11').cnpj === '7' && bem('aaaa11').codigo === '06');
confere('bem à mão entra, e o ignorado sai', bem('carro').agora === 50000 && !bem('bbbb11'));
confere('a ficha junta as consultas do mesmo profissional', campo('pagamentos', 0, 'Valor pago') === '400,00' && campo('pagamentos', 0, 'Parcela não dedutível') === '150,00', JSON.stringify(fichas.find(x => x.id === 'pagamentos')));
confere('a ficha da empresa traz os 5 campos', campo('empresa', 0, 'Rendimentos recebidos') === '120.000,00' && campo('empresa', 0, '13º salário') === '7.600,00' && campo('empresa', 0, 'CNPJ') === '9');
const faltas = I.faltasDoIR(ct, tudo, cart, H).map(f => f.id);
confere('o que falta: recibos, imóvel, informe; guia velha não', !faltas.some(x => x.startsWith('darf-')) && ['comprovantes', 'imovel', 'informe'].every(x => faltas.includes(x)) && !faltas.includes('holerites'), faltas.join());
confere('ano que já passou não cobra nada', !I.faltasDoIR(ct, tudo, cart, '2027-06-01').length && I.faltasDoIR(ct, tudo, cart, '2027-05-31').length > 0);
confere('entregue: não cobra mais nada', !I.faltasDoIR({ ...ct, entregue: '2027-04-01' }, tudo, cart, H).length);

// ---------- gravar ----------
const base = gerarDemo('2026-10-20').cf, hoje = '2026-10-20';
const g1 = I.salvarIR(base, { holerites: [{ id: 'novo', mes: '2026-10', tipo: 'mensal', bruto: 1, inss: 0, irrf: 0 }] }, 'teste.', hoje);
confere('grava junto do que existe, e o original não muda', g1.ir.holerites.length === base.ir.holerites.length + 1 && g1.ir.pagamentos.length === base.ir.pagamentos.length && g1.atualizacoes.at(-1).acao === '[app] Imposto de Renda: teste.');
confere('tirar sai só ele', I.salvarIR(g1, { holerites: [{ id: 'novo', tirar: true }] }, 'x', hoje).ir.holerites.length === base.ir.holerites.length);
confere('informe campo a campo; null tira', JSON.stringify(I.juntarIR({ informes: { 2026: { renda: 1, inss: 2 } } }, { informes: { 2026: { inss: null, irrf: 3 } } }).informes) === '{"2026":{"renda":1,"irrf":3}}');
recusa('recusa reembolso maior que o pago', () => I.salvarIR(base, { pagamentos: [{ id: 'z', data: '2026-01-01', codigo: '12', valor: 10, reembolso: 20 }] }, 'x', hoje), /reembolso é maior/i);
recusa('recusa código que não existe', () => I.salvarIR(base, { pagamentos: [{ id: 'z', data: '2026-01-01', codigo: '88', valor: 10 }] }, 'x', hoje), /não existe/);
recusa('recusa mês errado', () => I.salvarIR(base, { holerites: [{ id: 'z', mes: '10/2026', tipo: 'mensal', bruto: 10 }] }, 'x', hoje), /AAAA-MM/);
confere('o conector junta pelo id e a conferência geral vê o erro', P.juntarParcial(base, { lastro_parcial: 'caixa', ir: { dependentes: [{ id: 'n', nome: 'N', codigo: '21' }] } }).dados.ir.dependentes.length === 2
  && P.errosDosDados({ ...base, ir: { holerites: [{ id: 1, mes: '2026-01', tipo: 'mensal', bruto: 'x' }] } }, 'caixa').some(e => /^ir:/.test(e)));
{ const { cf, cart: k } = gerarDemo('2026-10-31'), v = V.virarMes(cf, k, '2026-11-01'); confere('o mês vira e o Imposto de Renda fica', JSON.stringify(v.cf.ir) === JSON.stringify(cf.ir)); }

// ---------- a tela ----------
const RUIM = /undefined|NaN|null|Infinity|\[object/;
for (const dia of ['2026-10-20', '2027-01-01', '2027-03-15', '2027-06-30']) {
  const { cf, cart: k } = gerarDemo(dia), m = rodarMotor(cf), agora = new Date(`${dia}T12:00:00-03:00`), o = { carteira: k, agora, hoje: dia, github: true, abertos: new Set(['ir-mais', 'ir-meses', 'ir-pagos']) };
  for (const [nome, dados, kk] of [['completa', cf, k], ['sem nada registrado', { ...cf, ir: undefined, folha: undefined }, k], ['sem carteira', cf, null]]) {
    const topo = htmlTopoCarvao(cabecaDaTela('mais', m, dados, kk, agora, { vista: 'ir', github: true }), {}), tela = htmlAba('mais', m, dados, { ...o, carteira: kk });
    confere(`${dia}, ${nome}: desenha sem buraco`, !RUIM.test(topo) && !RUIM.test(tela) && /Falta juntar/.test(tela) && /Fichas para copiar/.test(tela), (topo + tela).match(/.{60}(undefined|NaN|null|Infinity|\[object).{40}/)?.[0]);
  }
  confere(`${dia}: quem só consulta não tem botão que grava`, !/data-imposto="(?!ficha|planilha)/.test(htmlAba('mais', m, cf, { ...o, github: false })));
  confere(`${dia}: a conferência passa`, !conferirNumeros(m, cf, k, contexto(cf, agora)).some(x => /Imposto/.test(x.titulo || '')));
}
T.estadoIR.ano = 2025; confere('dá para ver outro ano', /31\/12\/2025|em 2026/.test(htmlTopoCarvao(cabecaDaTela('mais', rodarMotor(base), base, null, new Date('2026-10-20T12:00:00-03:00'), { vista: 'ir' }), {})));
console.log(`\n${ok} passaram, ${falhas} falharam`);
process.exit(falhas ? 1 : 0);
