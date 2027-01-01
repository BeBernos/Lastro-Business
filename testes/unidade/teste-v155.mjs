// v15.5 — Fechar o mês no último dia: é a mesma virada do dia 1; o que sai depois ainda entra no mês que fechou e o saldo
// do mês novo se acerta sozinho; dá para reabrir. A prova do lançamento atrasado: fechar e depois lançar = lançar e depois fechar.
//   node testes/unidade/teste-v155.mjs [cf.json cart.json]   (com os dados reais, a mesma prova neles)
import { readFileSync } from 'node:fs';
process.env.TZ = 'America/Sao_Paulo';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const R = '../../app/';
const L = await import(R + 'lancamentos.js');
const V = await import(R + 'virada.js');
const { sincronizar } = await import(R + 'investimentos.js');
const { rodarMotor, faturaCartao } = await import(R + 'motor.js');
const { errosNovos, juntarTres } = await import(R + 'parcial.js');
const { acertarCaixa } = await import(R + 'cartao.js');
const { conciliar, assinatura } = await import(R + 'conciliar.js');
const { conferirNumeros } = await import(R + 'conferencia.js');
const { htmlAba } = await import(R + 'telas.js');
const { gerarDemo } = await import(R + 'demo/gerar.js');

let falhas = 0, ok = 0;
const confere = (nome, cond, ver = '') => { if (cond) ok++; else { falhas++; console.log(`FALHA ${nome}${ver ? `: ${ver}` : ''}`); } };
const perto = (a, b) => Math.abs(a - b) < 0.006;
const fimDe = ym => `${ym}-${String(new Date(+ym.slice(0, 4), +ym.slice(5), 0).getDate()).padStart(2, '0')}`;
const cartao = d => d.despesasVariaveis.find(x => x.id === 'var-itau');
const agora = iso => new Date(`${iso}T22:00:00-03:00`);
const sem = (o, ...ks) => Object.fromEntries(Object.entries(o).filter(([k]) => !ks.includes(k)));
// primeira diferença entre dois JSON, para a mensagem
const dif = (a, b, onde = '') => { if (JSON.stringify(a) === JSON.stringify(b)) return ''; if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return `${onde}: ${JSON.stringify(a)?.slice(0, 160)} × ${JSON.stringify(b)?.slice(0, 160)}`; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const r = dif(a[k], b[k], `${onde}/${k}`); if (r) return r; } return ''; };
const ordenado = v => (Array.isArray(v) ? v.map(ordenado) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, ordenado(v[k])])) : v);
const mesmo = (nome, a, b) => confere(nome, !dif(ordenado(a), ordenado(b)), dif(ordenado(a), ordenado(b)));

// ---------- 1. que dia é hoje ----------
L.avisarMes('2027-01');
confere('janeiro aberto em 31/12: o app trabalha no dia 1', L.hojeBrasil(agora('2026-12-31')) === '2027-01-01' && L.diaReal(agora('2026-12-31')) === '2026-12-31');
confere('em 01/01 e depois, o dia do relógio', L.hojeBrasil(agora('2027-01-01')) === '2027-01-01' && L.hojeBrasil(agora('2027-01-09')) === '2027-01-09');
confere('relógio atrasado mais de um dia não ganha desculpa', L.hojeBrasil(agora('2026-12-30')) === '2026-12-30');
L.avisarMes('2026-12');
confere('mês aberto: nada muda', L.hojeBrasil(agora('2026-12-31')) === '2026-12-31');
L.avisarMes('');

// ---------- 2. um lançamento feito no mês, como o app faz (executarLancamento) ----------
const lancarCom = (alterar, hoje) => (d, c) => { let x = alterar(d, c); if (!x.cf) x = { cf: x, cart: c }; const c1 = L.concluirPassosPagos(d, x.cf, x.cart, hoje), cf = acertarCaixa(L.espelharGastos(x.cf, c1)); return { cf, cart: sincronizar(d, cf, c1, hoje).cart }; };

function provar(rotulo, cf0, cart0) {
  const cf = acertarCaixa(structuredClone(cf0)), cart = cart0, velho = cf.periodo, novo = L.somaMeses(velho, 1), fim = fimDe(velho), dia1 = `${novo}-01`;
  const t = s => `${rotulo}: ${s}`;
  const foram = V.pendentesDaVirada(cf).filter(p => p.foi && p.dia !== Number(fim.slice(8))).map(p => `${p.lista}|${p.id}`);
  const fechado = V.virarMes(cf, cart, dia1, foram);
  confere(t('o mês que fechou ainda aceita lançamento'), V.mesQueAceita(fechado.cf) === velho && !V.mesQueAceita(cf));
  confere(t('fechar não quebra nada'), !errosNovos(cf, fechado.cf, 'caixa').length && !errosNovos(cart, fechado.cart, 'carteira').length, errosNovos(cf, fechado.cf, 'caixa')[0]);
  confere(t('o que é do mês novo fica previsto'), L.LISTAS_CAIXA.every(k => fechado.cf[k].every(x => x.status !== 'confirmado' || x.confirmadoApp)));
  const peso = JSON.stringify(fechado.cf.antesDeFechar).length;
  confere(t('a cópia é pequena'), peso < JSON.stringify(cf).length, `${peso}`);

  // reabrir devolve o mês como estava
  const aberto = V.mesReaberto(fechado.cf, fechado.cart);
  mesmo(t('reabrir devolve o caixa como estava'), sem(aberto.cf, 'atualizacoes', 'mesesFechados', 'antesDeFechar'), sem(cf, 'atualizacoes', 'mesesFechados', 'antesDeFechar'));
  mesmo(t('e os meses fechados'), aberto.cf.mesesFechados, cf.mesesFechados);
  confere(t('a carteira volta ao mês em andamento'), aberto.cart.historico_mensal[velho].status === 'em_andamento' && !aberto.cart.historico_mensal[novo] && !aberto.cart.historico_mensal[velho].fechado_app);
  mesmo(t('com as posições do mês iguais'), sem(aberto.cart.historico_mensal[velho], 'resultado_mercado'), sem(cart.historico_mensal[velho], 'resultado_mercado'));
  confere(t('sem mexer em nada, reabrir não perde nada'), !V.mudouDepois(fechado.cf, fechado.cart).length, V.mudouDepois(fechado.cf, fechado.cart).join());
  const c = conciliar(fechado.cf, fechado.cart).cf;
  confere(t('os dividendos previstos não contam como perda'), !V.mudouDepois(c, fechado.cart).length, V.mudouDepois(c, fechado.cart).join());

  // cada lançamento de sempre, feito depois de fechar, dá o mesmo que feito antes
  const ativo = Object.keys(cart.custo_medio?.ativos || {})[0], rf = Object.keys(cart.historico_mensal[velho].renda_fixa || {})[0], fechamento = L.dataQueFecha(cf, velho);
  const antesDoFechamento = `${velho}-${String(Math.max(1, Number(fechamento.slice(8)) - 1)).padStart(2, '0')}`;
  const casos = {
    'Pix das 22h': [d => L.lancarPix(d, { valor: 137.35, descricao: 'Farmácia', categoria: 'Others', data: fim }, dia1), -137.35],
    'Pix em 3 vezes': [d => L.lancarPix(d, { valor: 300, descricao: 'Sofá', categoria: 'Others', data: fim, parcelas: 3 }, dia1), -100],
    'Pix que se repete': [d => L.lancarPix(d, { valor: 90, descricao: 'Academia', categoria: 'Others', data: fim, recorrente: true }, dia1), -90],
    'entrada': [d => L.novoItem(d, { tipo: 'receita', descricao: 'Reembolso', valor: 210.4, data: fim, pago: true, categoria: 'extraordinaria' }, dia1), 210.4],
    'conta que ficou a pagar': [d => L.novoItem(d, { tipo: 'conta', descricao: 'Encanador', valor: 180, data: fim, pago: false, categoria: 'Others' }, dia1), 0],
    'compra antiga no cartão': [d => L.lancarCartao(d, { valor: 88.8, descricao: 'Padaria', cat: cartao(d).categorias[0].cat, data: antesDoFechamento }, dia1), 0],
    'compra antiga em 4x': [d => L.lancarCartao(d, { valor: 400, descricao: 'Tênis', cat: cartao(d).categorias[0].cat, data: antesDoFechamento, parcelas: 4 }, dia1), 0],
    ...(rf ? { aporte: [d => L.novoAporte(d, { ativo: rf, nome: rf, valor: 250, dia: Number(fim.slice(8)) }, dia1), -250] } : {}),
    ...(rf ? { resgate: [d => L.novoResgate(d, { ativo: rf, nome: rf, valor: 50, dia: Number(fim.slice(8)) }, dia1), 50] } : {}),
  };
  for (const [nome, [alterar, muda]] of Object.entries(casos)) {
    const lancar = lancarCom(alterar, dia1);
    let antes, depois;
    try { const x = lancar(structuredClone(cf), structuredClone(cart)); antes = V.virarMes(x.cf, x.cart, dia1, foram); depois = V.lancarNoFechado(fechado.cf, fechado.cart, lancar); } catch (e) { confere(t(`${nome}: lança`), false, e.stack.slice(0, 300)); continue; }
    const limpo = d => JSON.parse(JSON.stringify(sem(d, 'atualizacoes', 'antesDeFechar')).replace(/"id":"([a-z-]+-app-|[a-z-]*)\d{10,}[^"]*"/g, '"id":"$1#"').replace(/"(idCaixa|idCompra|item)":"[^"]*\d{10,}[^"]*"/g, '"$1":"#"'));
    mesmo(t(`${nome}: lançar depois de fechar = lançar antes`), limpo(depois.cf), limpo(antes.cf));
    mesmo(t(`${nome}: a carteira também`), limpo(depois.cart), limpo(antes.cart));
    confere(t(`${nome}: o saldo do mês novo anda ${muda}`), perto(depois.cf.caixaInicial - fechado.cf.caixaInicial, muda) && perto(depois.cf.caixaInicial, depois.cf.mesesFechados.at(-1).caixaFinal), `${fechado.cf.caixaInicial} → ${depois.cf.caixaInicial}`);
    confere(t(`${nome}: nada quebra`), !errosNovos(fechado.cf, depois.cf, 'caixa').length && !errosNovos(fechado.cart, depois.cart, 'carteira').length, errosNovos(fechado.cf, depois.cf, 'caixa')[0]);
    confere(t(`${nome}: a linha da virada troca de número, sem repetir, e o lançamento é a última`), depois.cf.atualizacoes.filter(a => /fechado e .* aberto pelo app/.test(a.acao) && a.data === dia1).length === 1 && !/aberto pelo app/.test(depois.cf.atualizacoes.at(-1).acao));
    const de2 = V.mesReaberto(depois.cf, depois.cart);
    confere(t(`${nome}: reabrir guarda o lançamento`), !V.mudouDepois(depois.cf, depois.cart).length && perto(L.caixaHoje(de2.cf, fim), L.caixaHoje(lancar(structuredClone(cf), structuredClone(cart)).cf, fim)), V.mudouDepois(depois.cf, depois.cart).join());
  }

  // a ordem não importa: o que foi feito no mês novo e o que entrou atrasado no que fechou dão o mesmo, em qualquer ordem
  {
    const emNovo = [d => L.lancarPix(d, { valor: 600, descricao: 'Curso', categoria: 'Others', data: dia1, parcelas: 3 }, dia1), d => L.lancarCartao(d, { valor: 900, descricao: 'Fogão', cat: 'Others', data: dia1, parcelas: 3 }, dia1), d => L.lancarCartao(d, { valor: 41.2, descricao: 'Café', cat: 'Others', data: dia1 }, dia1),
      ...(rf ? [d => L.novoAporte(d, { ativo: rf, nome: rf, valor: 75, dia: 1 }, dia1)] : []), ...(ativo ? [d => L.novoAporte(d, { ativo, nome: ativo, valor: 500, dia: 1, cotas: 4 }, dia1)] : [])];
    const tarde = ['Pix em 3 vezes', 'compra antiga no cartão', 'compra antiga em 4x', 'aporte', 'entrada'].filter(k => casos[k]).map(k => casos[k][0]);
    if (ativo) tarde.push(d => L.novoAporte(d, { ativo, nome: ativo, valor: 300, dia: Number(fim.slice(8)), cotas: 3 }, dia1));
    const novoDepois = s => emNovo.reduce((x, f) => lancarCom(f, dia1)(x.cf, x.cart), s), tardeDepois = s => tarde.reduce((x, f) => V.lancarNoFechado(x.cf, x.cart, lancarCom(f, dia1)), s);
    const acerta = x => ({ cf: acertarCaixa(x.cf), cart: x.cart });
    const a = acerta(tardeDepois(novoDepois(fechado))), b = acerta(novoDepois(tardeDepois(fechado)));
    const arruma = v => (Array.isArray(v) ? v.map(arruma).sort((x, y) => JSON.stringify(x).localeCompare(JSON.stringify(y))) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter(k => !['id', 'idCaixa', 'idCompra', 'atualizacoes', 'antesDeFechar', 'atualizacoesApp'].includes(k)).map(k => [k, arruma(v[k])])) : typeof v === 'number' ? Math.round(v * 100) / 100 : typeof v === 'string' ? v.replace(/\d{10,}\S*/g, '#') : v);
    mesmo(t('atrasado e mês novo, em qualquer ordem: o caixa'), arruma(a.cf), arruma(b.cf));
    mesmo(t('atrasado e mês novo, em qualquer ordem: a carteira'), arruma(a.cart), arruma(b.cart));
    const ra = V.mesReaberto(a.cf, a.cart), rb = V.mesReaberto(tardeDepois(fechado).cf, tardeDepois(fechado).cart);
    mesmo(t('reabrir tira só o que é do mês novo'), arruma(sem(ra.cf, 'mesesFechados')), arruma(sem(rb.cf, 'mesesFechados')));
    confere(t('e diz tudo o que sai'), ['Curso', 'Fogão', 'Café'].every(x => V.mudouDepois(a.cf, a.cart).some(y => y.includes(x))), V.mudouDepois(a.cf, a.cart).join());
  }

  // já mexeu no mês novo (pagou uma conta, comprou, o Claude revisou) e ainda sai um Pix
  const conta = fechado.cf.despesasFixas.find(x => x.valor > 0 && x.status !== 'confirmado');
  let m = { cf: conciliar(fechado.cf, fechado.cart).cf, cart: fechado.cart };
  m = lancarCom(d => L.marcarPago(d, { lista: 'despesasFixas', id: conta.id, valor: conta.valor + 7, data: dia1 }, dia1), dia1)(m.cf, m.cart);
  m = lancarCom(d => L.lancarCartao(d, { valor: 55.5, descricao: 'Mercado de janeiro', cat: cartao(d).categorias[0]?.cat || 'Others', data: dia1 }, dia1), dia1)(m.cf, m.cart);
  m.cf = { ...m.cf, analises: [{ titulo: 'Revisão do Claude', texto: 'ok' }], mesesFechados: m.cf.mesesFechados.map(x => (x.periodo === velho ? { ...x, revisadoEm: dia1, analise: 'feita' } : x)) };
  m.cart = structuredClone(m.cart); m.cart.analise_mercado = { resumo: 'nova' }; m.cart.historico_mensal[velho].revisado = true;
  const pix = lancarCom(d => L.lancarPix(d, { valor: 200, descricao: 'Uber', categoria: 'Others', data: fim }, dia1), dia1), n1 = V.lancarNoFechado(m.cf, m.cart, pix), n2 = V.lancarNoFechado(n1.cf, n1.cart, lancarCom(casos['compra antiga no cartão'][0], dia1));
  const ult = d => d.mesesFechados.at(-1);
  confere(t('Pix tarde com o mês novo mexido: só o saldo muda'), perto(n1.cf.caixaInicial, m.cf.caixaInicial - 200) && perto(L.caixaHoje(n1.cf, dia1), L.caixaHoje(m.cf, dia1) - 200));
  confere(t('e a conta paga, a compra e a revisão ficam'), n1.cf.despesasFixas.find(x => x.id === conta.id).status === 'confirmado' && perto(n1.cf.despesasFixas.find(x => x.id === conta.id).valor, conta.valor + 7) && cartao(n1.cf).lancamentosApp.some(x => x.descricao === 'Mercado de janeiro') && n1.cf.analises[0].titulo === 'Revisão do Claude' && ult(n1.cf).revisadoEm === dia1 && n1.cart.analise_mercado.resumo === 'nova' && n1.cart.historico_mensal[velho].revisado);
  confere(t('segundo atrasado, no cartão: a fatura a pagar sobe'), perto(ult(n2.cf).itau - ult(n1.cf).itau, 88.8) && perto(n2.cf.obrigacoesCaixa[0].valor - n1.cf.obrigacoesCaixa[0].valor, 88.8) && perto(n2.cf.caixaInicial, n1.cf.caixaInicial) && perto(faturaCartao(n2.cf).valor, faturaCartao(n1.cf).valor));
  confere(t('o app confere as próprias contas'), !conferirNumeros(rodarMotor(L.conhecidosNaProjecao(n2.cf)), n2.cf, n2.cart).length, JSON.stringify(conferirNumeros(rodarMotor(L.conhecidosNaProjecao(n2.cf)), n2.cf, n2.cart)).slice(0, 300));
  const perde = V.mudouDepois(n2.cf, n2.cart);
  confere(t('reabrir avisa o que sai do mês novo'), perde.length === 2 && perde.includes(conta.descricao) && perde.includes('Mercado de janeiro'), perde.join());
  confere(t('e mantém as análises'), V.mesReaberto(n2.cf, n2.cart).cf.analises[0].titulo === 'Revisão do Claude' && V.mesReaberto(n2.cf, n2.cart).cart.analise_mercado.resumo === 'nova');

  // no dia 1 o app não vira de novo; reaberto, vira
  let erro = ''; try { V.virarMes(n2.cf, n2.cart, dia1); } catch (e) { erro = e.message; } confere(t('no dia 1 não vira duas vezes'), /já virou/.test(erro));
  const r = V.mesReaberto(fechado.cf, fechado.cart), dois = V.virarMes(r.cf, r.cart, dia1, foram);
  mesmo(t('reaberto, a virada do dia 1 dá o mesmo mês'), sem(dois.cf, 'atualizacoes', 'antesDeFechar'), sem(fechado.cf, 'atualizacoes', 'antesDeFechar'));
  // conta que ficou aberta no último dia e foi paga ainda nele: o Paguei vale no mês que fechou
  const pend = structuredClone(cf); pend.despesasVariaveis.push({ id: 'var-luz', descricao: 'Encanador', categoria: 'Others', valor: 120, dia: Number(fim.slice(8)), status: 'pendente' });
  const fp = V.virarMes(pend, cart, dia1, foram), pg = V.lancarNoFechado(fp.cf, fp.cart, lancarCom(d => L.marcarPago(d, { lista: 'despesasVariaveis', id: 'var-luz', valor: 120, data: fim }, dia1), dia1));
  confere(t('paga no último dia: sai do mês novo e do saldo'), fp.cf.despesasVariaveis.some(x => x.id === `var-luz-de-${velho}`) && !pg.cf.despesasVariaveis.some(x => x.id === `var-luz-de-${velho}`) && perto(pg.cf.caixaInicial, fp.cf.caixaInicial - 120));
  // a cópia sai sozinha
  confere(t('a cópia fica até o dia 5 e depois sai'), V.soltarAntes(structuredClone(n2.cf), `${novo}-05`).antesDeFechar && !V.soltarAntes(structuredClone(n2.cf), `${novo}-06`).antesDeFechar);
  confere(t('ninguém mexe na cópia à mão'), errosNovos(fechado.cf, { ...fechado.cf, antesDeFechar: { periodo: novo } }, 'caixa').some(e => /antesDeFechar/.test(e)));
  return { cf, fechado, velho, novo, fim };
}
for (const base of ['2026-12-31', '2027-01-31', '2027-02-28', '2028-02-29']) { const { cf, cart } = gerarDemo(base); provar(`demo ${base}`, cf, cart); }
if (process.argv[3]) provar('real', JSON.parse(readFileSync(process.argv[2])), JSON.parse(readFileSync(process.argv[3])));

// ---------- 3. o Hoje oferece na hora certa ----------
{
  const { cf: bruto, cart } = gerarDemo('2026-12-31'), cf = acertarCaixa(bruto), Relogio = Date;
  const hoje = (d, c, iso, github = true) => { const q = Relogio.parse(`${iso}T12:00:00-03:00`); globalThis.Date = class extends Relogio { constructor(...a) { super(...(a.length ? a : [q])); } static now() { return q; } }; try { L.avisarMes(d.periodo); return htmlAba('inicio', rodarMotor(L.conhecidosNaProjecao(d)), d, { carteira: c, github }); } finally { globalThis.Date = Relogio; L.avisarMes(''); } };
  const r = V.virarMes(cf, cart, '2027-01-01', []);
  confere('dia 30: sem botão', !/data-virar-mes/.test(hoje(cf, cart, '2026-12-30')));
  confere('dia 31: Fechar dezembro agora', /data-virar-mes/.test(hoje(cf, cart, '2026-12-31')) && /Fechar dezembro agora/.test(hoje(cf, cart, '2026-12-31')));
  confere('quem só consulta não vê', !/data-virar-mes|data-reabrir-mes/.test(hoje(cf, cart, '2026-12-31', false) + hoje(r.cf, r.cart, '2026-12-31', false)));
  confere('fechado, no mesmo dia: Reabrir', /data-reabrir-mes/.test(hoje(r.cf, r.cart, '2026-12-31')) && !/data-virar-mes/.test(hoje(r.cf, r.cart, '2026-12-31')));
  confere('no dia 1 o Reabrir some', !/data-reabrir-mes/.test(hoje(r.cf, r.cart, '2027-01-01')));
}

// ---------- 4. o dividendo que o caixa perdeu (KNRI11 e HGLG11, 01/01/2027) ----------
{
  const m = v => [{ tipo: 'dividendo', ativo: 'knri11', valor: 86.58, texto: v }];
  confere('mudança diferente, assinatura diferente', assinatura('2027-01', m('81,40 → 86,58')) !== assinatura('2027-01', m('dia 14 → 15')));
}
// ---------- 5. juntar versões: dois valores conhecidos da mesma conta, em meses diferentes ----------
{
  const v = (mes, valor) => ({ lista: 'receitas', id: 'sal', mes, valor }), b = { valoresConhecidos: [v('2027-01', 1), v('2027-02', 2)] };
  const j = juntarTres(b, { valoresConhecidos: [v('2027-01', 9), v('2027-02', 2)] }, { valoresConhecidos: [v('2027-01', 1), v('2027-02', 8)] }, 'caixa');
  confere('os dois ficam', JSON.stringify(j.dados.valoresConhecidos.map(x => x.valor)) === '[9,8]' && !j.conflitos.length, JSON.stringify(j));
}
console.log(`${ok} ok, ${falhas} falhas`);
process.exit(falhas ? 1 : 0);
