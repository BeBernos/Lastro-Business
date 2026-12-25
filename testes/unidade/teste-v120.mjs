// v12.0: o plano do salário, o limite do cartão antes de lançar, o "e se", o resumo do mês, onde pôr a sobra e a aba Mais.
// Dados sintéticos (não precisa dos painéis reais).
import { impactoNoLimite, lerNumero, maisCv, mostrarResumoNoHoje, ondeAplicar, planoSalario, resumoDoMes, simularESe, textoImpacto } from '../../app/v12.js';
import { DESTINOS, htmlNavV10, numerosDoTopo } from '../../app/v10.js';
let ok = 0, falhas = 0;
const t = (nome, cond, info = '') => { if (cond) ok++; else { falhas++; console.log('FALHOU:', nome, info); } };

// um mês: salário 10 mil, fixas 4 mil, variáveis 3 mil até agora e 7 mil no ritmo (faltam 1 mil só com o salário)
const dia = (d, saldo, eventos = []) => ({ dia: d, saldo, eventos });
const mesP12 = (mes, label, base, eventos = []) => ({ mes, label, abertura: base, porDia: [dia(1, base - 2000), dia(15, base + 1000, eventos.filter(e => e.d === 15)), dia(30, base + 500, eventos.filter(e => e.d === 30))] });
const salEv = [{ d: 15, desc: 'Salário — 1ª parcela', valor: 5000 }, { d: 30, desc: 'Salário — 2ª parcela', valor: 5000 }];
const p12 = { meses: Array.from({ length: 12 }, (_, i) => mesP12(i + 1, `M${i + 1}`, 3000 + i * 500, i === 10 ? [...salEv, { d: 30, desc: 'PPR (líquido)', valor: 6000 }, { d: 30, desc: '13º — 1ª parcela', valor: 5000 }] : i === 11 ? [...salEv, { d: 15, desc: '13º — 2ª parcela', valor: 3000 }] : salEv)) };
const m = { c: { salario: 10000, fixas: 4000, variaveis: 3000, variaveisProj: 7000, saldoSalProj: -1000, itau: 2500, itauProjetado: 6000, diasRest: 20, saldo: 2000, saldoProj: 1500, receitas: 12000 },
  tl: { porDia: [dia(1, 1000), dia(30, 1500)] }, p12, plp: { TAXA_MENSAL: 0.01, meses: Array.from({ length: 24 }, (_, i) => ({ mes: (i % 12) + 1, ano: 2027 + Math.floor(i / 12), mesLabel: 'X', patrimonio: 100000 })) } };
const hist = cats => ({ status: 'fechado', categorias: cats });
const dados = {
  periodo: '2026-12', regras: { limiteSaudavelItau: 4000, bufferCaixaDesejado: 500 },
  despesasVariaveis: [{ id: 'var-itau', categorias: [{ cat: 'Food Delivery', valor: 900 }] }],
  historicoItau: [
    { mes: 'Setembro', ...hist([{ cat: 'Food Delivery', valor: 800 }, { cat: 'Supermarket', valor: 900 }, { cat: 'Gym', valor: 300 }]) },
    { mes: 'Outubro', ...hist([{ cat: 'Food Delivery', valor: 400 }, { cat: 'Supermarket', valor: 700 }, { cat: 'Gym', valor: 300 }]) },
    { mes: 'Novembro', valor: 4500, ...hist([{ cat: 'Food Delivery', valor: 900 }, { cat: 'Supermarket', valor: 800 }, { cat: 'Gym', valor: 300 }]) },
  ],
  mesesFechados: [
    { periodo: '2026-09', resultado: { saldo: -200, saldoSalario: -1200, variaveisTotal: 7000, fixasTotal: 4000 } },
    { periodo: '2026-10', resultado: { saldo: 100, saldoSalario: -900, variaveisTotal: 6800, fixasTotal: 4000 } },
    { periodo: '2026-11', itau: 4500, resultado: { saldo: 9000, saldoSalario: -500, variaveisTotal: 6500, fixasTotal: 4000, receitaSalario: 10000 } },
  ],
};

// 1. o salário
const ps = planoSalario(m, dados);
t('meta = salário − fixas', ps.teto === 6000 && ps.falta === 1000 && !ps.fecha, JSON.stringify(ps));
t('por dia até o fim do mês', ps.porDia === 150);
t('histórico dos meses fechados', ps.historico.length === 3 && ps.mesesNeg === 3 && Math.abs(ps.mediaFalta - 866.67) < 0.01);
t('cortes: o que mais varia primeiro, sem passar de 40% nem do melhor mês', ps.cortes[0]?.nome === 'Delivery' && ps.cortes[0].corte <= 0.4 * ps.cortes[0].media && ps.cortes[0].alvo >= ps.cortes[0].melhor, JSON.stringify(ps.cortes));
t('categoria fixa (academia) não entra no corte', !ps.cortes.some(x => /Academia|Gym/.test(x.nome)));
t('limite do cartão contra a meta', ps.limiteBasta === true && ps.foraDoCartao === 1000); // 4000 + 1000 ≤ 6000
t('mês que fecha', planoSalario({ c: { ...m.c, saldoSalProj: 300, variaveisProj: 5700 } }, dados).fecha === true);
t('sem salário → null', planoSalario({ c: { fixas: 100 } }, dados) === null);

// 2. o limite do cartão
const i1 = impactoNoLimite(m.c, 4000, { nesta: 400, fechamento: '2026-12-31' });
t('ocupa 10% e cabem 1.100', Math.abs(i1.ocupa - 0.1) < 1e-9 && i1.cabe === 1100 && i1.porDia === 55 && i1.recomeca === '01/01', JSON.stringify(i1));
t('texto diz quanto ocupa e quando recomeça', /Ocupa 10% da meta do mês/.test(textoImpacto(i1)) && /recomeça em 01\/01/.test(textoImpacto(i1)));
const i2 = impactoNoLimite(m.c, 4000, { nesta: 2000, fechamento: '2026-12-31' });
t('passa do limite', i2.passa === 500 && /Passa R\$\s500,00 da meta/.test(textoImpacto(i2)), textoImpacto(i2));
t('fatura seguinte não ocupa', /não ocupa a meta deste mês/.test(textoImpacto(impactoNoLimite(m.c, 4000, { nesta: 100, proxima: true }), { proxNome: 'janeiro' })));
t('parcelado: lembra das outras parcelas', /outras 2 parcelas/.test(textoImpacto(impactoNoLimite(m.c, 4000, { nesta: 100, parcelas: 3, parcela: 100, fechamento: '2026-12-31' }))));
t('sem limite ou sem valor → nada', impactoNoLimite(m.c, 0, { nesta: 10 }) === null && impactoNoLimite(m.c, 4000, { nesta: 0 }) === null && textoImpacto(null) === '');
t('já acima do limite', impactoNoLimite({ itau: 4500 }, 4000, { nesta: 100 }).jaPassava === true);

// 3. o e se
const s0 = simularESe(m, {});
t('sem mudança: igual à projeção', !s0.mudou && s0.fimNovo === s0.fimBase);
const sp = simularESe(m, { semPPR: true });
t('sem PPR: −6 mil a partir de novembro', sp.fimNovo - sp.fimBase === -6000 && sp.meses[9].fimNovo === sp.meses[9].fim, JSON.stringify(sp.meses.map(x => x.fimNovo - x.fim)));
t('sem PPR: o pior dia de novembro passa a ser o dia 30, sem o PPR', sp.meses[10].piso === 6000 && sp.meses[10].pisoNovo === 2500, JSON.stringify(sp.meses[10]));
const sa = simularESe(m, { aporte: 500 });
t('aporte a mais: −500 por mês, acumulado', sa.fimNovo - sa.fimBase === -6000 && sa.meses[0].fimNovo - sa.meses[0].fim === -500);
t('aporte a mais: patrimônio igual (o painel rende tudo) e o que o aporte vira à parte', sa.patrimonio.novo === sa.patrimonio.base && sa.patrimonio.aportes > sa.patrimonio.aportado);
const ss = simularESe(m, { salario: 11000 });
t('salário +10%: +1 mil por mês e o 13º junto', Math.round(ss.fimNovo - ss.fimBase) === 12 * 1000 + 800, ss.fimNovo - ss.fimBase);
t('salário maior: patrimônio maior', ss.patrimonio.novo > ss.patrimonio.base);
t('conta negativa avisada', simularESe(m, { salario: 5000 }).negativo !== null);
t('sem projeção → null', simularESe({ c: m.c }, {}) === null);
t('lerNumero', lerNumero('9.886,16') === 9886.16 && lerNumero('9.886') === 9886 && lerNumero('500') === 500 && lerNumero('') === 0 && Number.isNaN(lerNumero('abc')));

// 4. o resumo do mês (novembro fechado; em dezembro)
const ctx = { ano: 2026, mes: 12, diaHoje: 3, dias: 31, mesPassou: false };
const res = resumoDoMes(m, dados, null, ctx);
t('resume o último mês fechado', res.periodo === '2026-11' && res.nome === 'novembro');
t('foi bem: a sobra; faltar salário é sempre "foi mal", mesmo melhor que a média (v13.1)', res.bem.some(x => /Sobrou/.test(x.texto)) && !res.bem.some(x => /faltaram/i.test(x.texto)) && res.mal.some(x => /menos que a média/.test(x.texto)), JSON.stringify(res));
t('foi mal: cartão acima do limite', res.mal.some(x => /acima da meta/.test(x.texto)), JSON.stringify(res.mal));
t('uma ação só: a meta do salário', /Em dezembro: no máximo R\$\s6\.000/.test(res.acao.titulo) && /mais\/salario/.test(res.acao.attr), JSON.stringify(res.acao));
t('Hoje mostra do dia 1 ao 7', mostrarResumoNoHoje(res, dados, ctx) && !mostrarResumoNoHoje(res, dados, { ...ctx, diaHoje: 8 }));
t('mês que passou sem fechar: resume ele mesmo', resumoDoMes(m, dados, null, { ...ctx, mesPassou: true }).periodo === '2026-12');

// 5. onde pôr a sobra
const cart = {
  perfil: { reserva_emergencia: { alvo: 1000, ativos_que_compoem: ['selic'] } },
  historico_mensal: { '2026-12': { ativos: { renda_fixa: { selic: 1000 }, etfs: { vwra11: 1000 }, fiis: { hglg11: 8000 } } } },
  estrategia: { alvos: [{ classe: 'renda_fixa', pct: 20 }, { classe: 'fiis', pct: 50 }, { classe: 'dolar', pct: 30 }], prioridade_aporte: [{ ativo: 'vwra11', nome: 'Dólar global (VWRA11)' }, { ativo: 'hglg11', nome: 'HGLG11' }], prioridade_resgate: [{ ativo: 'selic', nome: 'Selic' }] },
  meta_dolarizacao: { conta_como_dolar: ['vwra11'] },
};
const mOA = { ...m, p12: { meses: [{ label: 'Jan/27', minDia: 5, porDia: [dia(5, 4000)] }] } };
const oa = ondeAplicar(mOA, dados, cart, { ...ctx, diaHoje: 10 });
t('aplicar: a sobra vai para o dólar (abaixo do alvo, primeiro da ordem)', oa?.modo === 'aplicar' && oa.destinos[0]?.ativo === 'vwra11' && oa.valor === 3500 && /proteção/.test(oa.destinos[0].proposito), JSON.stringify(oa));
t('não aplica em classe acima do alvo', !oa.destinos.some(d => d.ativo === 'hglg11'));
const mNeg = { ...m, p12: { meses: [{ label: 'Jan/27', minDia: 9, porDia: [dia(9, -800)] }] } };
const oaN = ondeAplicar(mNeg, dados, cart, { ...ctx, diaHoje: 10 });
t('conta negativa: resgatar, pela ordem de resgate', oaN.modo === 'resgatar' && oaN.valor === 1300 && oaN.de?.chave === 'selic' && oaN.dia === 9, JSON.stringify(oaN));
t('sem carteira → null', ondeAplicar(m, dados, null, ctx) === null);
const cartPlano = { ...cart, plano_acao: { passos: [{ titulo: 'Comprar VWRA11', valor: 9000, status: 'pendente', quando: '2026-12-20' }] } };
t('o plano passa do caixa: a sobra já tem dono', ondeAplicar(mOA, dados, cartPlano, { ...ctx, diaHoje: 10 }).modo === 'plano');

// 6. a aba Mais
t('Mais na barra, no fim', DESTINOS.at(-1).id === 'mais' && DESTINOS.at(-1).aba === 'mais');
t('barra com o ＋ e as 5 abas', (htmlNavV10('mais', { lancar: true }).match(/data-aba=/g) || []).length === 5 && /id="appLancar"/.test(htmlNavV10('mais', { lancar: true })));
const topo = numerosDoTopo('mais', m, { ...dados, periodo: '2026-12' }, null, new Date('2026-12-10T15:00:00Z'));
t('topo do Mais diz se o salário paga o mês', topo.titulo === 'Mais' && /Falta para o salário/.test(topo.eyebrow) && topo.valor === 1000, JSON.stringify(topo));
const html = maisCv(mOA, dados, { ...ctx, diaHoje: 10 }, { carteira: cart });
t('Mais: as cinco ferramentas (o card do menu saiu na v12.6)', ['v10-mais-salario', 'v10-mais-sobra', 'v10-mais-ese', 'v10-mais-resumo', 'v10-mais-cartao'].every(k => html.includes(k)));
t('Mais: sem undefined nem NaN', !/undefined|NaN/.test(html.replace(/<template[\s\S]*?<\/template>/g, '')));
t('Mais sem carteira não quebra', !/undefined|NaN/.test(maisCv(m, dados, ctx, {})));

console.log(`teste-v120: ${ok} ok, ${falhas} falhas`);
process.exit(falhas ? 1 : 0);
