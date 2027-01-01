// v15.6 — a compra do imóvel: a conta do financiamento, o que falta em dinheiro, a projeção, a virada e o que o conector grava.
// Roda sem dados reais: os valores são inventados e os de referência foram feitos à mão (fórmulas fechadas do SAC e da Price).
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const R = new URL('../../app/', import.meta.url), imp = f => import(new URL(f, R));
const I = await imp('imovel.js'), L = await imp('lancamentos.js'), V = await imp('virada.js'), P = await imp('parcial.js');
const { gerarDemo } = await imp('demo/gerar.js'), { rodarMotor } = await imp('motor.js'), { conferirNumeros } = await imp('conferencia.js'), { contexto } = await imp('resumo.js');
const { cabecaDaTela } = await imp('cabeca.js'), { htmlTopoCarvao } = await imp('v10.js'), { htmlAba } = await imp('telas.js');
let ok = 0, falhas = 0;
const confere = (nome, cond, extra = '') => { if (cond) { ok++; console.log('PASSA', nome); } else { falhas++; console.log('FALHA', nome, extra); } };
const perto = (a, b, tol = 0.02) => Math.abs(a - b) <= tol, recusa = (nome, fn, re) => { let m = ''; try { fn(); } catch (e) { m = e.message; } confere(nome, re.test(m), m || 'não recusou'); };
const SEM = { mip: 0, dfi: 0, tarifa: 0 };

// ---------- o financiamento ----------
const i = 1.12 ** (1 / 12) - 1, sac = I.simular({ valor: 120000, taxa: 12, prazo: 120, seguros: SEM });
confere('SAC: 1ª parcela = amortização + juros do saldo inteiro', perto(sac.primeira, 1000 + 120000 * i), sac.primeira);
confere('SAC: juros = valor × i × (n + 1) / 2', perto(sac.juros, 120000 * i * 121 / 2, 0.05), sac.juros);
confere('SAC: acaba em zero no mês 120', sac.meses === 120 && sac.saldos.at(-1) < 0.01 && perto(sac.ultima, 1000 * (1 + i)));
const price = I.simular({ valor: 120000, taxa: 12, prazo: 120, sistema: 'price', seguros: SEM }), pmt = 120000 * i / (1 - (1 + i) ** -120);
confere('Price: parcela igual do começo ao fim', perto(price.primeira, pmt) && perto(price.ultima, pmt, 0.05) && perto(price.juros, pmt * 120 - 120000, 0.5), `${price.primeira} ${price.ultima} ${pmt}`);
confere('o total pago = o valor + o custo', [sac, price].every(s => perto(s.pago, 120000 + s.custo, 0.05)));
const tr = I.simular({ valor: 120000, taxa: 12, prazo: 120, tr: 2, seguros: SEM });
confere('com a TR custa mais, e ela aparece separada', tr.correcao > 0 && tr.custo > sac.custo && tr.saldos.at(-1) < 0.01 && sac.correcao === 0);
const seg = I.simular({ valor: 120000, taxa: 12, prazo: 120, imovel: 200000 });
confere('seguros e tarifa entram na parcela', perto(seg.primeira - sac.primeira, 120000 * 0.000225 + 200000 * 0.00006 + 25), seg.primeira - sac.primeira);
const zero = I.simular({ valor: 1200, taxa: 0, prazo: 12, sistema: 'price', seguros: SEM });
confere('juro zero não quebra', zero.primeira === 100 && zero.juros === 0);
const b = { taxa: 10, prazo: 420, tr: 1.9, imovel: 400000 }, teto = I.tetoDaRenda(10000, 30, b);
confere('o teto da renda é o valor cuja 1ª parcela dá 30% dela', perto(I.simular({ ...b, valor: teto }).primeira, 3000, 0.05), teto);
confere('renda que não paga nem a tarifa: teto zero', I.tetoDaRenda(50, 30, b) === 0);

// ---------- a conta da compra ----------
const im = { nome: 'Casa', preco: 400000, saldo: { valor: 300000, em: '2027-01-01' }, indice: { aoAno: 6 }, chaves: '2027-07', renda: 20000, tr: 0, fgts: { valor: 20000, em: '2027-01-01' },
  bancos: [{ id: 'a', nome: 'A', taxa: 10 }, { id: 'b', nome: 'B', taxa: 9, cota: 50 }], banco: 'a', itbi: { pct: 2, reduzido: 0.5, teto: 100000 }, custos: [{ id: 'registro', nome: 'Registro', valor: 3000 }],
  obra: [{ id: 'o1', nome: 'Piso', valor: 10000, antes: true }, { id: 'o2', nome: 'Armário', valor: 8000, antes: false, mes: '2027-10' }], condominio: 500, iptu: 1200, saem: ['fix-aluguel'], mudanca: '2027-08', fundo: [] };
const H = '2027-01-10', c = I.contaDaCompra(im, { hoje: H, fundo: 5000 });
confere('o saldo é corrigido até as chaves', perto(c.saldo.chaves, 300000 * 1.06 ** 0.5), c.saldo.chaves);
confere('com parcela até lá, ela também sobe com o índice', perto(I.saldoNasChaves({ ...im, parcelaObra: { valor: 1000, ate: '2027-03' } }, H).chaves, (300000 - 2000) * 1.06 ** 0.5, 0.05), I.saldoNasChaves({ ...im, parcelaObra: { valor: 1000, ate: '2027-03' } }, H).chaves);
confere('sem saldo informado: preço menos o que foi pago', I.saldoNasChaves({ preco: 400000, chaves: '2027-01', pagamentos: [{ id: 1, data: '2026-01-01', valor: 50000, tipo: 'entrada' }, { id: 2, data: '2026-02-01', valor: 9000, tipo: 'itbi' }] }, H).chaves === 350000);
confere('FGTS: o de hoje mais 8% do salário até lá, com 13º e férias', perto(c.fgts, 20000 + 6 * 20000 * 0.08 * 13.333333 / 12, 0.1), c.fgts);
confere('as partes somam a dívida', perto(c.usado + c.financiar + c.falta, c.saldo.chaves));
confere('o banco cobre tudo: sem entrada', c.falta === 0 && c.limite === null, `${c.falta} ${c.limite}`);
confere('ITBI: 0,5% até o teto financiado e 2% no resto', c.itbi === 300000 * 0.02 + 100000 * 0.005, c.itbi);
confere('ITBI com o valor da guia', I.itbiDe({ ...im, itbi: { pct: 2, valor: 7777 } }, 0) === 7777);
confere('falta juntar = entrada + custos + obra de antes − guardado', perto(c.juntar, c.falta + c.itbi + 3000 + 10000 - 5000));
const pouca = I.contaDaCompra({ ...im, renda: 6000 }, { hoje: H });
confere('renda baixa: ela limita e aparece a entrada que falta', pouca.limite === 'renda' && pouca.falta > 0 && perto(pouca.sim.primeira, 1800, 0.05), `${pouca.limite} ${pouca.sim.primeira}`);
const cota = I.contaDaCompra({ ...im, banco: 'b', renda: 90000 }, { hoje: H });
confere('a cota do banco limita', cota.limite === 'cota' && cota.financiar === 200000);
confere('o dono pode financiar menos', I.contaDaCompra({ ...im, financiar: 100000 }, { hoje: H }).limite === 'escolha');
confere('o banco que pede menos entrada vem primeiro', I.compararBancos({ ...im, renda: 90000 }, { hoje: H }).map(x => x.banco.id).join() === 'a,b');
confere('só com o preço: a conta não quebra', [I.contaDaCompra({ preco: 300000 }, { hoje: H })].every(x => x.saldo.chaves === 300000 && x.falta === 300000 && x.sim === null && x.itbi === 0));
confere('o que falta confirmar: com tudo certo, nada', !I.aConfirmar(im, H).length, JSON.stringify(I.aConfirmar(im, H)));
confere('saldo estimado, velho, sem FGTS e sem IPTU aparecem', I.aConfirmar({ ...im, saldo: { valor: 1, em: '2026-10-01' }, fgts: null, iptu: 0 }, H).length === 3 && /estimativa/.test(I.aConfirmar({ ...im, saldo: { ...im.saldo, estimado: true } }, H)[0].porque));

// ---------- amortizar e depois de assinar ----------
const am = I.amortizar(im, c, H, { mes: 500, fgts: 20000 });
confere('amortizar encurta e economiza', am.meses > 60 && am.economia > 50000 && am.com.meses + am.meses === am.sem.meses, JSON.stringify([am.meses, am.economia]));
confere('sem nada a mais, nada muda', I.amortizar(im, c, H, {}).economia === 0);
const ass = { ...im, financiamento: { banco: 'A', valor: 240000, taxa: 10, sistema: 'sac', prazo: 240, primeira: '2027-08' } };
const f0 = I.financiado(ass, '2027-07-20'), f5 = I.financiado(ass, '2027-12-20');
confere('assinado: antes da 1ª parcela deve tudo; depois cai 1/240 por mês', f0.saldo === 240000 && f0.pagas === 0 && perto(f5.saldo, 240000 - 5 * 1000) && f5.pagas === 5 && f5.quita === '2047-07', `${f5.saldo} ${f5.pagas} ${f5.quita}`);
confere('a amortização extra registrada sai do saldo', perto(I.financiado({ ...ass, pagamentos: [{ id: 'x', data: '2027-10-05', valor: 10000, tipo: 'amortizacao' }] }, '2027-12-20').saldo, 225000));
const ext = I.financiado({ ...ass, financiamento: { ...ass.financiamento, saldo: { valor: 200000, em: '2028-01-31' } } }, '2028-02-10');
confere('o saldo do extrato do banco vale mais que a conta', perto(ext.saldo, 200000 - 200000 / 234, 1) && ext.pagas === 7, `${ext.saldo} ${ext.pagas}`);

// ---------- gravar, conferir, conector ----------
const hoje = '2026-12-17', { cf: demo, cart } = gerarDemo(hoje), { imovel: _, ...cf } = demo;
const com = L.espelharGastos(I.salvarImovel(cf, im, 'Casa: teste.', hoje), cart);
confere('gravar põe a linha no histórico e não muda o resto', com.imovel.preco === 400000 && com.atualizacoes.at(-1).acao === '[app] Casa: teste.' && !cf.imovel && !com.gastosGrandes);
confere('null tira o campo', !('fgts' in I.salvarImovel(com, { fgts: null }, 'x', hoje).imovel));
recusa('sem preço, recusa', () => I.salvarImovel(cf, { nome: 'x' }, 'x', hoje), /preço/);
recusa('pagamento no futuro, recusa', () => I.registrarPagamento(com, { data: '2026-12-10', valor: 500, tipo: 'obra' }, hoje, { vezes: 3 }), /já foi pago/);
recusa('tirar o que não existe, recusa', () => I.mudarItemImovel(com, 'obra', { id: 'nada' }, { tirar: true }, 'x', hoje), /não está mais/);
const pg = I.registrarPagamento(com, { data: '2025-10-31', valor: 500, tipo: 'obra', comprovante: true }, hoje, { vezes: 4, agora: 1 });
confere('o mesmo boleto em 4 meses, no último dia de cada um', pg.imovel.pagamentos.map(x => x.data).join() === '2025-10-31,2025-11-30,2025-12-31,2026-01-31', pg.imovel.pagamentos.map(x => x.data).join());
const anos = I.pagoPorAno(pg.imovel);
confere('por ano, com o acumulado que o Imposto de Renda pede', anos.length === 2 && anos[0].valor === 1500 && anos[1].acumulado === 2000 && anos[0].semComprovante === 0);
const editado = I.registrarPagamento(pg, { ...pg.imovel.pagamentos[0], valor: 600 }, hoje);
confere('corrigir um pagamento não cria outro', editado.imovel.pagamentos.length === 4 && editado.imovel.pagamentos[0].valor === 600);
confere('dado torto é recusado na conferência única', P.errosDosDados({ ...com, imovel: { ...im, chaves: 'abril', pagamentos: [{ id: 1, data: '2026-01-01', valor: -5, tipo: 'nada' }] } }, 'caixa').length === 3);
confere('o imóvel da demonstração passa', !P.errosDosDados(demo, 'caixa').length, P.errosDosDados(demo, 'caixa').join());
const par = P.juntarParcial(pg, { lastro_parcial: 'caixa', imovel: { fgts: { valor: 9, em: hoje }, iptu: null } });
confere('o Claude manda só o que muda: os pagamentos ficam', par.dados.imovel.pagamentos.length === 4 && par.dados.imovel.fgts.valor === 9 && !('iptu' in par.dados.imovel) && par.mudou.join() === 'imovel');
confere('o fechamento não pode perder o imóvel', P.conferirFechamento(com, cf, 'caixa').erros.some(e => /imovel/.test(e)));

// ---------- na projeção ----------
const motor = d => rodarMotor(L.conhecidosNaProjecao(d)), ev = (m, ym) => m.p12.meses.find(x => `${x.ano}-${String(x.mes).padStart(2, '0')}` === ym).evs.map(e => e.desc).join('|');
confere('fora da projeção até ele levar', JSON.stringify(motor(com).p12) === JSON.stringify(motor(cf).p12));
const na = L.espelharGastos(I.salvarImovel(com, { naProjecao: true, renda: 6000 }, 'x', hoje), cart), mn = motor(na);
confere('nas chaves sai o que falta juntar', /Casa: entrada/.test(ev(mn, '2027-07')) && !/Casa/.test(ev(mn, '2027-06')), ev(mn, '2027-07'));
confere('do mês seguinte em diante, a parcela e o condomínio', /parcela do banco/.test(ev(mn, '2027-08')) && /condomínio e IPTU/.test(ev(mn, '2027-12')));
confere('o aluguel para depois da mudança, e só ele', /Aluguel/.test(ev(mn, '2027-08')) && !/Aluguel/.test(ev(mn, '2027-09')) && !/Aluguel/.test(ev(mn, '2027-12')) && /Escola/.test(ev(mn, '2027-09')));
confere('a obra de depois entra no mês dela', /Armário/.test(ev(mn, '2027-10')));
confere('a projeção de 5 anos também sente', mn.plp.meses.at(-1).patrimonio !== motor(com).plp.meses.at(-1).patrimonio);
confere('tirar da projeção volta ao que era', JSON.stringify(motor(L.espelharGastos(I.salvarImovel(na, { naProjecao: null }, 'x', hoje), cart)).p12) === JSON.stringify(motor(com).p12));
confere('o app confere a conta do imóvel', !conferirNumeros(mn, na, cart, contexto(na, new Date(`${hoje}T12:00:00-03:00`))).some(x => x.id === 'imovel'));
let v = { cf: na, cart };
for (const ym of ['2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-06', '2027-07', '2027-08', '2027-09']) { v = V.virarMes(v.cf, v.cart, `${ym}-01`, V.pendentesDaVirada(v.cf).map(p => `${p.lista}|${p.id}`)); v.cf = L.espelharGastos(v.cf, v.cart); if (ym === '2027-07') confere('a virada cria a conta das chaves', v.cf.despesasVariaveis.some(x => /Casa: entrada/.test(x.descricao))); if (ym === '2027-08') confere('agosto: parcela a pagar e o último aluguel', v.cf.despesasVariaveis.some(x => /parcela do banco/.test(x.descricao)) && v.cf.despesasFixas.some(x => x.id === 'fix-aluguel')); }
confere('setembro abre sem o aluguel', v.cf.periodo === '2027-09' && !v.cf.despesasFixas.some(x => x.id === 'fix-aluguel') && v.cf.despesasFixas.length > 3 && !P.errosDosDados(v.cf, 'caixa').length);

// ---------- a tela ----------
const agora = new Date(`${hoje}T14:00:00-03:00`), m = motor(demo), casos = { demonstração: demo, 'só o preço': { ...cf, imovel: { preco: 300000 } }, assinado: { ...cf, imovel: { ...ass, financiamento: { ...ass.financiamento, primeira: '2026-10' } } }, 'na projeção': na };
for (const [nome, d] of Object.entries(casos)) for (const github of [true, false]) {
  const h = htmlTopoCarvao(cabecaDaTela('mais', m, d, cart, agora, { vista: 'detalhes', github, temDetalhes: true })), t = htmlAba('mais', m, d, { github, carteira: cart, agora, hoje, abertos: new Set(['detalhes-mais', 'imovel-pagos']) });
  confere(`${nome}${github ? '' : ', só consulta'}: abre sem buraco`, !/NaN|undefined|null|Infinity/.test(h + t) && /topo-num/.test(h), (h + t).match(/.{40}(NaN|undefined|null|Infinity).{20}/)?.[0]);
  if (!github) confere(`${nome}: quem só consulta não vê botão que grava`, !/data-imovel="/.test(t));
  const cifra = (t.match(/<span class="li-val"><b class="num">[^]*?<\/b>/g) || []).filter(x => /R\$/.test(x));
  confere(`${nome}: valor de lista sem o "R$"`, !cifra.length, cifra[0]);
}
const alto = htmlTopoCarvao(cabecaDaTela('mais', m, demo, cart, agora, { vista: 'detalhes', github: true, temDetalhes: true })), pos = ['topo-eyebrow', 'topo-num', 'topo-frase', 'class="rg"', 'fatos-cv'].map(x => alto.indexOf(x));
confere('o alto: número, frase, gráfico e fatos, nesta ordem', pos.every((x, k) => x > (k ? pos[k - 1] : 0)), pos.join());
confere('sem imóvel, o Mais oferece começar (só para quem lança)', /data-imovel="compra"/.test(htmlAba('mais', m, cf, { github: true, carteira: cart, agora, hoje })) && !/data-imovel/.test(htmlAba('mais', m, cf, { carteira: cart, agora, hoje })));

console.log(`v15.6 a compra do imóvel: ${ok} ok, ${falhas} falhas`);
process.exit(falhas ? 1 : 0);
