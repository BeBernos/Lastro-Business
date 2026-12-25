// v14.0 — O mês vira sozinho (app/virada.js). A prova principal: o mês que o app abre é o que a projeção mostrava na véspera,
// mês após mês, por mais de um ano (ano novo, 13º, fevereiro, fim de parcelas).
//   node testes/unidade/teste-v140.mjs [cf.json cart.json]   (com os dados reais, a mesma prova neles)
import { readFileSync } from 'node:fs';
process.env.TZ = 'America/Sao_Paulo';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const R = '../../app/';
const L = await import(R + 'lancamentos.js');
const { virarMes, pendentesDaVirada } = await import(R + 'virada.js');
const { rodarMotor, faturaCartao } = await import(R + 'motor.js');
const { errosNovos } = await import(R + 'parcial.js');
const { espelharDeOutros } = await import(R + 'cartao.js');
const { conciliar } = await import(R + 'conciliar.js');
const { gerarDemo } = await import(R + 'demo/gerar.js');

let falhas = 0, ok = 0;
const confere = (nome, cond, ver = '') => { if (cond) ok++; else { falhas++; console.log(`FALHA ${nome}${ver ? `: ${ver}` : ''}`); } };
const c2 = v => Math.round(v * 100) / 100;
const fimDe = ym => `${ym}-${String(new Date(+ym.slice(0, 4), +ym.slice(5), 0).getDate()).padStart(2, '0')}`;
const cartao = d => d.despesasVariaveis.find(x => x.id === 'var-itau');
const motor = d => rodarMotor(L.conhecidosNaProjecao(d));
const todos = d => new Set(pendentesDaVirada(d).map(p => `${p.lista}|${p.id}`));
const consumo = d => new Set(d.despesasFixas.filter(x => x.valorBaseFuturo !== undefined).map(x => x.descricao));
// nome sem "Pix — " e sem "(3/12)": a mesma conta na projeção e no mês aberto
const nome = s => s.replace(/^(Pix|Débito) — /, '').replace(/ \(\d+\/\d+\)$/, '').replace(/^Pagamento fatura Itaú — ciclo de (\S+)$/, 'Fatura do cartão (ciclo $1)');
const lista = (evs, fora) => evs.filter(e => Math.abs(e.valor) > 0.004 && !fora(e.desc)).map(e => `${e.dia} ${nome(e.desc)} ${e.valor.toFixed(2)}`).sort();

function provar(rotulo, inicio, meses) {
  let { cf, cart } = inicio;
  for (let i = 0; i < meses; i++) {
    cf = espelharDeOutros(cf); // como o app faz ao abrir
    // fim do mês, tudo aconteceu: a projeção do dia 31 é a promessa
    const fim = structuredClone(cf); fim.ultimaAtualizacao = fimDe(cf.periodo); cartao(fim).atualizadoDia = 31;
    const antes = motor(fim), prox = L.somaMeses(cf.periodo, 1), onde = `${rotulo} ${prox}`;
    const r = virarMes(fim, cart, `${prox}-01`, todos(fim)), agora = motor(r.cf);
    const estimado = new Set((cf.projecaoConfig?.variaveisForaCartao || []).map(v => v.descricao)), muda = consumo(r.cf);
    const fora = d => estimado.has(d) || muda.has(d) || /^Dividendo/.test(d);
    const promessa = lista(antes.p12.meses[0].evs, fora), aberto = lista(agora.tl.porDia.flatMap(p => p.eventos.map(e => ({ ...e, dia: p.dia }))), fora);
    confere(`${onde}: o mês aberto é o que a projeção mostrava`, JSON.stringify(promessa) === JSON.stringify(aberto), `faltou ${promessa.filter(x => !aberto.includes(x))} | sobrou ${aberto.filter(x => !promessa.includes(x))}`);
    const depois = lista(antes.p12.meses[1].evs, d => fora(d) || /^Fatura do cartão/.test(d)), agora1 = lista(agora.p12.meses[0].evs, d => fora(d) || /^Fatura do cartão/.test(d));
    confere(`${onde}: o mês depois dele também não muda`, JSON.stringify(depois) === JSON.stringify(agora1), `faltou ${depois.filter(x => !agora1.includes(x))} | sobrou ${agora1.filter(x => !depois.includes(x))}`);
    confere(`${onde}: o saldo que passa é o do último dia`, Math.abs(r.cf.caixaInicial - antes.tl.final) < 0.005 && Math.abs(L.caixaHoje(r.cf, `${prox}-01`) - r.cf.caixaInicial - r.cf.receitas.filter(x => x.status === 'confirmado').reduce((s, x) => s + x.valor, 0)) < 0.005, `${r.cf.caixaInicial} × ${antes.tl.final}`);
    const f = faturaCartao(r.cf), cm = antes.cf.meses[0];
    confere(`${onde}: a fatura nova nasce com as parcelas, as recorrentes e o que já foi comprado`, Math.abs(f.valor - Math.max(cm.total, f.comprometido)) < 0.02 && f.gastoLivre >= -0.005, `${f.valor} × ${cm.total}, livre ${f.gastoLivre}`);
    const m = r.cf.mesesFechados.at(-1), x = m.resultado;
    confere(`${onde}: o mês fechado soma certo`, m.periodo === cf.periodo && c2(x.receitaTotal - x.fixasTotal - x.variaveisTotal) === x.saldo && Math.abs(x.saldo - antes.c.saldo - (cf.ajustesCaixa || []).filter(a => !a.ativo).reduce((s, a) => s + a.valor, 0)) < 0.02, `${x.saldo} × ${antes.c.saldo}`);
    confere(`${onde}: nada quebra`, !errosNovos(fim, r.cf, 'caixa').length && !(cart && errosNovos(cart, r.cart, 'carteira').length), errosNovos(fim, r.cf, 'caixa')[0]);
    confere(`${onde}: ids sem repetir`, ['receitas', 'despesasFixas', 'despesasVariaveis'].every(k => new Set(r.cf[k].map(z => z.id)).size === r.cf[k].length));
    if (cart) { const h = r.cart.historico_mensal; confere(`${onde}: a carteira fecha o mês e abre o outro igual`, h[cf.periodo].status === 'fechado' && h[prox].status === 'em_andamento' && h[prox].patrimonio_parcial === h[cf.periodo].patrimonio_parcial, JSON.stringify([h[cf.periodo].patrimonio_parcial, h[prox]?.patrimonio_parcial]));
      const c = conciliar(r.cf, r.cart).cf, div = Object.keys(r.cart.projecao_dividendos?.[prox]?.ativos || {}); confere(`${onde}: os dividendos esperados entram`, div.length === c.receitas.filter(z => L.tickerDividendo(z.descricao)).length); r.cf = c; }
    ({ cf, cart } = r);
  }
  return cf;
}

// ---------- a família de demonstração, com o que a real tem e ela não tinha ----------
const rica = base => {
  const { cf, cart } = gerarDemo(base), ym = cf.periodo, mes = n => L.somaMeses(ym, n);
  cf.parcelamentosExternos = [{ item: 'Fone (Pix), 12x — parcela R$200,00', descricao: 'Fone', valor: 200, dia: 30, metodo: 'pix', categoria: 'Electronics', atual: '3/12', primeiraParcela: mes(1), ultimaParcela: mes(10), saiA_partir: mes(11), origem: 'app' }];
  cf.entradasFuturasApp = [{ id: 'rec-fut-1', mes: mes(1), dia: 9, descricao: 'Restituição', valor: 640, categoria: 'extraordinaria' }, { id: 'rec-fut-2', mes: mes(4), dia: 31, descricao: 'Venda da bicicleta', valor: 900 }];
  cf.projecaoDecimoTerceiroEPPR = { decimoTerceiro: { parcela1: { dia: '2026-11-30', valor: 2700 }, parcela2: { dia: '2026-12-18', valor: 2100 } }, ppr: { dia: '2026-11-30', liquido: 3000 } };
  cf.projecaoConfig = { ...cf.projecaoConfig, irUltimoMes: mes(3), irValor: 90, irParcelas: { [mes(2)]: 93.5 }, variaveisForaCartao: [{ descricao: 'Metrô (Pix)', valorMensal: 125, dias: [1, 15] }] };
  Object.assign(cf.despesasFixas[0], { pularMeses: [mes(2)] });
  Object.assign(cf.receitas[0], { valorBase: 2310, valor: 1500, dia: 13, diaBase: 15 });
  cf.valoresConhecidos = [{ lista: 'receitas', id: cf.receitas[1].id, mes: mes(1), valor: 2000 }, { lista: 'despesasFixas', id: cf.despesasFixas[1].id, mes: mes(3), valor: 777 }];
  return { cf, cart };
};
for (const base of ['2026-12-20', '2027-01-31', '2028-01-10']) provar(`demo ${base}`, rica(base), 14);
{ // v14.1: com compras que outra pessoa paga (à vista e em 4x)
  const base = '2026-12-20', r = rica(base);
  for (const x of [{ valor: 200, descricao: 'Roupas', quemPaga: 'Pai' }, { valor: 400, descricao: 'Celular', parcelas: 4, quemPaga: 'Pai' }, { valor: 90, descricao: 'Livros', quemPaga: 'Mãe' }]) r.cf = L.lancarCartao(r.cf, { cat: 'Clothing', data: base, ...x }, base);
  provar('demo com quem paga', r, 14);
}
if (process.argv[3]) provar('real', { cf: JSON.parse(readFileSync(process.argv[2])), cart: JSON.parse(readFileSync(process.argv[3])) }, 14);

// ---------- as regras de uma por uma ----------
{
  const base = '2026-12-20', hoje = '2027-01-02', { cf, cart } = rica(base);
  let d = cf;
  // uma compra depois do fechamento, uma parcelada, uma recorrente nova; Pix e entrada já feitos em janeiro
  d = L.lancarCartao(d, { valor: 80, descricao: 'Farmácia', cat: 'Health', data: '2026-12-20', proximaFatura: true }, base);
  d = L.lancarCartao(d, { valor: 300, descricao: 'Tênis', cat: 'Clothing', data: '2026-12-20', parcelas: 3, proximaFatura: true }, base);
  d = L.lancarCartao(d, { valor: 25, descricao: 'App novo', cat: 'Services', data: hoje, recorrente: true }, hoje);
  d = L.lancarPix(d, { valor: 50, descricao: 'Feira', categoria: 'Supermarket', data: hoje }, hoje, 1);
  d = L.lancarPix(d, { valor: 90, descricao: 'Curso', categoria: 'Education', data: hoje, parcelas: 3 }, hoje, 2);
  d = L.novoItem(d, { tipo: 'receita', descricao: 'Reembolso', valor: 80, data: hoje, pago: true }, hoje, 3);
  // conta que saiu dos próximos meses; recorrente que só começa em março; conta mudada só neste mês
  const [f0, f1, f2] = d.despesasFixas;
  d = L.excluirItem(d, { lista: 'despesasFixas', id: f2.id, alcance: 'proximos' }, base);
  d = L.lancarPix(d, { valor: 60, descricao: 'Natação', categoria: 'Health', data: '2027-03-10', recorrente: true }, base, 4);
  d = L.editarItem(d, { lista: 'despesasFixas', id: f1.id, descricao: f1.descricao, valor: f1.valor + 100, dia: f1.dia, pago: f1.status === 'confirmado', alcance: 'mes' }, base);
  const pend = pendentesDaVirada(d), naoFoi = pend.find(p => p.lista === 'receitas' && p.id === 'rec-salario') || pend.find(p => p.lista === 'receitas');
  const saldo = L.caixaHoje(d, hoje);
  const r = virarMes(d, cart, hoje, new Set(pend.filter(p => p !== naoFoi).map(p => `${p.lista}|${p.id}`))), n = r.cf, it = cartao(n);
  const acha = (k, t) => n[k].find(x => t.test(x.descricao));
  confere('virar com tudo confirmado muda o saldo só pelo que foi confirmado', Math.abs(L.caixaHoje(n, hoje) - (saldo + pend.filter(p => p !== naoFoi).reduce((s, p) => s + (p.entra ? p.valor : -p.valor), 0))) < 0.005, `${L.caixaHoje(n, hoje)} × ${saldo}`);
  confere('o salário que ainda não caiu passa para o mês novo, uma vez só', n.receitas.filter(x => x.descricao === `${naoFoi.descricao} (de dezembro)` && x.status === 'pendente' && x.categoria === 'extraordinaria').length === 1);
  confere('…e o mês fechado não conta ele', !n.mesesFechados.at(-1).receitas.some(x => x.id === naoFoi.id));
  confere('compra depois do fechamento entra na fatura nova', it.lancamentosApp.some(x => x.descricao === 'Farmácia' && !x.proximaFatura) && it.lancamentosApp.some(x => x.descricao === 'Tênis' && x.valor === 100));
  confere('…e não fica na que fechou', !n.mesesFechados.at(-1).lancamentosApp.some(x => /Farmácia|Tênis|App novo/.test(x.descricao)));
  confere('a parcelada nova está na 1ª parcela', it.parcelamentos.some(p => /Tênis/.test(p.item) && p.atual === '1/3'));
  confere('a recorrente nova já é cobrada', it.assinaturas.some(a => a.nome === 'App novo' && !a.foraDoMes));
  confere('Pix e entrada já feitos entram confirmados', acha('despesasVariaveis', /Feira$/)?.status === 'confirmado' && acha('receitas', /Reembolso/)?.status === 'confirmado');
  confere('Pix parcelado: a 1ª entra paga e faltam 2', acha('despesasVariaveis', /Curso \(1\/3\)/)?.status === 'confirmado' && n.parcelamentosExternos.some(x => x.descricao === 'Curso' && x.atual === '2/3' && x.primeiraParcela === '2027-02' && !x.feitoEm));
  confere('conta encerrada não volta', !n.despesasFixas.some(x => x.id === f2.id));
  confere('conta que só começa em março fica com 0', n.despesasFixas.find(x => /Natação/.test(x.descricao))?.valor === 0 && motor(n).p12.meses[1].evs.some(e => /Natação/.test(e.desc)) && !motor(n).p12.meses[0].evs.some(e => /Natação/.test(e.desc) && e.valor));
  confere('conta mudada só em dezembro volta ao valor de sempre', n.despesasFixas.find(x => x.id === f1.id)?.valor === f1.valor, `${n.despesasFixas.find(x => x.id === f1.id)?.valor} × ${f1.valor}`);
  confere('salário só de um mês volta ao valor e ao dia de sempre', n.receitas.find(x => x.id === cf.receitas[0].id)?.valor === 2310 && n.receitas.find(x => x.id === cf.receitas[0].id)?.dia === 15);
  confere('o histórico do cartão ganha dezembro', n.historicoItau.at(-1).mes === 'Dezembro' && n.historicoItau.at(-1).status === 'fechado' && n.historicoItau.at(-1).valor === n.mesesFechados.at(-1).itau);
  confere('o mês fechado diz que foi o app', n.mesesFechados.at(-1).fechadoApp === hoje && /Fechado pelo app/.test(n.mesesFechados.at(-1).notas));
  confere('não vira de novo', (() => { try { virarMes(n, r.cart, hoje); return false; } catch { return true; } })());
  confere('os dados de antes não mudam', JSON.stringify(cf) === JSON.stringify(rica(base).cf));
  // dois meses sem abrir o app
  const jan = virarMes(d, cart, '2027-02-05'), fev = virarMes(jan.cf, jan.cart, '2027-02-05');
  confere('dois meses sem abrir: vira um de cada vez, cada um com as contas dele a conferir', jan.cf.periodo === '2027-01' && jan.cf.ultimaAtualizacao === '2027-01-31' && pendentesDaVirada(jan.cf).length > 3 && fev.cf.periodo === '2027-02' && fev.cf.mesesFechados.at(-2).periodo === '2026-12' && fev.cart.historico_mensal['2027-02']?.status === 'em_andamento');
  // a parcelada anda uma parcela por mês e sai depois da última; valor já usado sai da lista
  const parcelaEm = [n]; for (const h of ['2027-02-01', '2027-03-01', '2027-04-01']) parcelaEm.push(virarMes(parcelaEm.at(-1), null, h).cf);
  confere('Tênis: 1/3, 2/3, 3/3 e some', parcelaEm.map(x => cartao(x).parcelamentos.find(p => /Tênis/.test(p.item))?.atual || '-').join(' ') === '1/3 2/3 3/3 -', parcelaEm.map(x => cartao(x).parcelamentos.find(p => /Tênis/.test(p.item))?.atual || '-').join(' '));
  confere('valor conhecido de mês que já abriu sai da lista', parcelaEm.every(x => (x.valoresConhecidos || []).every(v => v.mes > x.periodo)));
  void f0;
}
console.log(`${ok} ok, ${falhas} falhas`);
process.exit(falhas ? 1 : 0);
