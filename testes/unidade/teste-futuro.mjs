// v13.1 — O futuro (o Bruno, 24/12/2026: "não dá pra sempre ter bugs e erros"). Os outros testes rodam na data e com os
// dados de hoje, então o que só quebra na virada do mês, na virada do ano ou com outros números passava. Aqui o app inteiro
// é desenhado e usado em muitas datas, com o mês aberto, virado sem fechar (1 dia, 1 semana, 1 mês, 2 meses) e com dados
// diferentes: muitas parcelas novas, cobrança provisória + final, mês vazio, conta no vermelho, sem carteira.
//   node testes/unidade/teste-futuro.mjs            (família de demonstração)
//   node testes/unidade/teste-futuro.mjs cf.json cart.json   (dados reais, fora do repositório)
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
// sem argumentos: três processos, cada um com um terço das situações
if (process.argv.length === 2) {
  const saidas = await Promise.all([0, 1, 2].map(i => new Promise(ok => spawn(process.execPath, [process.argv[1], `--parte=${i}`], { stdio: 'inherit' }).on('close', ok))));
  process.exit(saidas.some(Boolean) ? 1 : 0);
}
const parte = Number(process.argv[2].match(/^--parte=(\d)/)?.[1] ?? -1), reais = parte < 0;
process.env.TZ = 'America/Sao_Paulo';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
// o relógio de tudo o que o app chama
const Relogio = Date; let parado = null;
globalThis.Date = class extends Relogio { constructor(...a) { super(...(a.length ? a : [parado ?? Relogio.now()])); } static now() { return parado ?? Relogio.now(); } };
const irPara = iso => { parado = Relogio.parse(`${iso}T12:00:00-03:00`); };
// o app esconde erro de um bloco com console.warn: aqui ele conta como falha
const avisos = []; console.warn = (...a) => avisos.push(a.map(x => x?.stack || x).join(' ').slice(0, 300)); console.error = console.warn;

const R = '../../app/';
const L = await import(R + 'lancamentos.js');
const { sincronizar, listaAtivos } = await import(R + 'investimentos.js');
const { rodarMotor } = await import(R + 'motor.js');
const { htmlAba, telaDoMes, mesesDoSeletor } = await import(R + 'telas.js');
const { numerosDoTopo, htmlTopoCarvao, opcoesDoMais } = await import(R + 'v10.js');
const { cabecaDaTela } = await import(R + 'cabeca.js');
const { agendaDeContas, contexto, proximasContas } = await import(R + 'resumo.js');
const { errosNovos } = await import(R + 'parcial.js');
const { acertarCaixa, cartaoDoMes } = await import(R + 'cartao.js');
const { tirarPendencia } = await import(R + 'fazer.js');
const { registrarPagamento, salvarImovel } = await import(R + 'imovel.js');
const { salvarIR } = await import(R + 'ir.js');
const { lojaDaParcela } = await import(R + 'fatura.js');
const { conferirNumeros } = await import(R + 'conferencia.js');
const { lancarNoFechado, mesReaberto, virarMes } = await import(R + 'virada.js');
const { conciliar, categorizar } = await import(R + 'conciliar.js');
const { cobrancasEmDobro, planilhaFatura } = await import(R + 'extrato.js');
const { agrupar, cartaoCv, faturasDoCartao, itensDe } = await import(R + 'telaCartao.js');
const { gerarDemo } = await import(R + 'demo/gerar.js');

const falhas = new Map(); let contas = 0;
const confere = (nome, cond, onde = '') => { contas++; if (!cond) { if (!falhas.has(nome)) falhas.set(nome, []); falhas.get(nome).push(onde); } };
const c2 = v => Math.round(v * 100) / 100;
const maisDias = (iso, n) => new Relogio(Relogio.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const fimDe = ym => `${ym}-${String(new Relogio(+ym.slice(0, 4), +ym.slice(5), 0).getDate()).padStart(2, '0')}`;
const RUIM = /\bNaN\b|undefined|\bInfinity\b|∞|\[object|Invalid Date|R\$ ?null|>null</;

// ---------- os dados de cada caso ----------
const cartaoDe = d => d.despesasVariaveis.find(x => x.id === 'var-itau');
// v14.3: a fatura é o mesmo número na lista, na planilha, nas categorias e na tela, seja qual for a mexida
const faturaBate = (nome, d, onde, m = rodarMotor(L.conhecidosNaProjecao(d))) => {
  const it = cartaoDe(d), pl = planilhaFatura(d), n = [pl.total, m.c.itau, cartaoDoMes(m.c, d).fatura, it.categorias.reduce((s, x) => s + x.valor, 0), pl.abas[1].linhas.reduce((s, l) => s + l[1], 0), it.composicao.parcelas + it.composicao.agendado + it.composicao.gastoLivre];
  confere(`${nome}: a fatura é o mesmo número em todo lugar`, n.every(v => Math.abs(v - it.valor) < 0.005), `${onde}: ${it.valor} × ${n.map(c2)}`);
};
const comprar = (d, hoje, c) => L.lancarCartao(d, { cat: 'Clothing', data: hoje, ...c }, hoje);
const VARIANTES = {
  normal: x => x,
  // o Natal: várias compras parceladas de uma vez
  parcelas: ({ cf, cart }, hoje) => { let d = cf; for (const [v, n] of [[2400, 2], [1800, 3], [3000, 6], [1200, 10], [900, 2]]) d = comprar(d, hoje, { valor: v, descricao: `Loja ${v}`, parcelas: n, pontual: true }); return { cf: d, cart }; },
  provisoria: ({ cf, cart }, hoje) => { let d = comprar(cf, hoje, { valor: 27.91, descricao: 'Uber PENDING', cat: 'Transportation' }); d = comprar(d, hoje, { valor: 31.4, descricao: 'Uber Uber *TRIP', cat: 'Transportation' }); return { cf: d, cart }; },
  vazio: ({ cf, cart }) => { const d = structuredClone(cf); d.receitas = d.receitas.filter(r => r.categoria === 'salario').map(r => ({ ...r, status: 'pendente' })); d.despesasFixas.forEach(f => { f.status = 'pendente'; }); d.despesasVariaveis = [{ ...cartaoDe(d), valor: 0, categorias: [], lancamentosApp: [], assinaturas: [], parcelamentos: [], composicao: { parcelas: 0, agendado: 0, gastoLivre: 0 } }]; d.mesesFechados = []; d.historicoItau = []; return { cf: d, cart }; },
  vermelho: ({ cf, cart }) => ({ cf: { ...structuredClone(cf), caixaInicial: -9000 }, cart }),
  semCarteira: ({ cf }) => ({ cf, cart: null }),
  // a forma dos dados de verdade, que a demonstração não tem: o Claude grava objetos onde a demo tem texto, notas, listas a mais
  forma: ({ cf, cart }, hoje) => { const d = structuredClone(cf), c = structuredClone(cart), ym = d.periodo, prox = L.somaMeses(ym, 1), e = c.estrategia, h = c.historico_mensal[ym];
    const obj = k => ({ ativo: k, nome: `${k} (nome)` }), ks = listaAtivos(c).map(a => a.chave);
    Object.assign(e, { prioridade_aporte: ks.slice(0, 3).map(obj), prioridade_resgate: ks.slice(-3).map(obj), evitar_retirar_de: ks.slice(1, 2).map(obj), gatilhos: ['Se o CDI cair', { quando: 'dólar', acima_de: 6, texto: 'rever o dólar' }], escada_renda_fixa: [{ ativo: ks[0], nome: 'Degrau', vencimento: '2031-03-01', valor: 1000 }] });
    e.alvos.forEach(a => { a.tese = 'tese'; });
    c.plano_acao.passos.forEach((p, i) => { p.nota = 'nota'; if (i === 0) Object.assign(p, { status: 'concluido', concluido_em: hoje }); }); c.plano_acao.anteriores = [{ data: hoje, passos: [] }];
    (h.fluxos ||= []).push({ tipo: 'aporte', ativo: ks[0], valor: 100, data: `${ym}-01`, motivo: 'x', idCaixa: 'z' }); h.resgates_detalhe = {}; h.atualizacoesApp = [];
    d.valoresConhecidos = [{ lista: 'despesasFixas', id: d.despesasFixas[0].id, mes: prox, valor: 999, origem: 'app' }];
    d.parcelamentosExternos = [{ item: 'Fone (Pix), 12x — parcela R$200,00', descricao: 'Fone', valor: 200, dia: 30, metodo: 'pix', categoria: 'Electronics', atual: '2/12', primeiraParcela: prox, ultimaParcela: L.somaMeses(ym, 10), saiA_partir: L.somaMeses(ym, 11), origem: 'app' }];
    d.reconciliacoes = [{ data: hoje, saldoBanco: 1, saldoPainel: 1, diferenca: 0 }];
    d.despesasFixas.forEach(f => { f.valoresPagos = { [L.somaMeses(ym, -1)]: f.valor }; f.nota = 'nota'; });
    const it = cartaoDe(d); Object.assign(it.assinaturas[0], { foraDoMes: ym }); it.composicao.agendado = c2(it.composicao.agendado - it.assinaturas[0].valor); it.composicao.gastoLivre = c2(it.composicao.gastoLivre + it.assinaturas[0].valor);
    it.reembolsos = [{ data: hoje, descricao: 'Pai', valor: 100, status: 'pendente' }]; it.pontuaisGrandes = [{ descricao: 'Médico', valor: 250, dia: 1 }];
    d.pendencias = ['Trocar o plano de internet até 20/12. Está caro', { texto: 'Conferir o passo 1 do plano' }, 'x'];
    for (const f of d.mesesFechados) Object.assign(f, { receitas: structuredClone(d.receitas), despesasFixas: structuredClone(d.despesasFixas), despesasVariaveis: [structuredClone(it)], obrigacoesCaixa: [], lancamentosApp: [{ data: `${f.periodo}-05`, descricao: 'Loja', valor: 10, cat: 'Others' }], changelog: [], patrimonio: {}, caixaFinal: 100 });
    d.historicoItau.forEach(x => { x.categorias = structuredClone(it.categorias); });
    return { cf: d, cart: c }; },
  formaNoVermelho: (x, hoje) => VARIANTES.vermelho(VARIANTES.forma(x, hoje)),
};

// ---------- desenhar tudo ----------
function desenhar({ cf, cart }, hoje, onde) {
  const m = rodarMotor(L.conhecidosNaProjecao(cf)), ctx = contexto(cf, new Date()), n0 = avisos.length;
  faturaBate('Abrir o app', cf, onde, m);
  const op = { github: true, hoje, carteira: cart, ligados: { itau: true, binance: true } };
  for (const aba of ['inicio', 'mes', 'carteira', 'analises', 'mais']) for (const abertos of [new Set(), new Set([`detalhes-${aba}`, 'contas-mes', 'retro', 'cortar', 'resumo-mes', 'conferir', 'fazer'])]) {
    let html = '';
    try { html = htmlTopoCarvao(cabecaDaTela(aba, m, cf, cart, new Date(), { vista: abertos.size ? 'detalhes' : 'resumo', github: true })) + htmlAba(aba, m, cf, { ...op, abertos }); } catch (e) { confere(`a aba ${aba} desenha`, false, `${onde}: ${e.stack.split('\n').slice(0, 2).join(' ')}`); continue; }
    const ruim = html.replace(/<style[\s\S]*?<\/style>/g, '').match(RUIM);
    confere(`a aba ${aba} não mostra NaN/undefined`, !ruim, ruim && `${onde}: …${html.slice(Math.max(0, ruim.index - 90), ruim.index + 30).replace(/\s+/g, ' ')}`);
    confere(`a aba ${aba} não fica indisponível`, !/Não deu para montar/.test(html), onde);
  }
  for (const mes of [undefined, ...mesesDoSeletor(cf, m).slice(-14)]) {
    const html = ['resumo', 'cartao'].map(vista => htmlTopoCarvao(cabecaDaTela('mes', m, cf, cart, new Date(), { vista, mesVer: mes && mes !== cf.periodo ? mes : null, github: true }))).join('') + (mes && mes !== cf.periodo ? telaDoMes(mes, m, cf, { github: true, hoje }) : '');
    const ruim = html.match(RUIM); confere('o alto do Mês, em todo mês, não mostra NaN/undefined', !ruim, ruim && `${onde} ${mes}: …${html.slice(Math.max(0, ruim.index - 90), ruim.index + 30)}`);
  }
  // v14.4: o Cartão em toda fatura (fechada, aberta e futura), por dia, categoria e loja: nada quebrado, e a lista soma a fatura
  for (const f of faturasDoCartao(m, cf)) {
    const itens = itensDe(f, m, cf), soma = c2(itens.reduce((s, i) => s - i.valor, 0));
    if (f.tipo !== 'fechada') confere('a lista do Cartão soma a fatura do mês escolhido', Math.abs(soma - f.valor) < 0.01, `${onde} ${f.ym}: ${soma} × ${f.valor}`);
    for (const modo of ['dia', 'cat', 'loja']) {
      const grupos = agrupar(itens, modo, { f, hoje });
      confere('os grupos do Cartão não perdem item', grupos.reduce((s, g) => s + g.itens.length, 0) === itens.length, `${onde} ${f.ym} ${modo}`);
      const html = cartaoCv(m, cf, ctx, { github: true, mesVer: f.ym, abertos: new Set(grupos.map(g => `ct|${modo}|${g.k}`)), cartaoSel: { modo, tipo: modo === 'dia' ? 'rec' : '' } }) + cartaoCv(m, cf, ctx, { mesVer: f.ym, cartaoSel: { modo } });
      const ruim = html.match(RUIM); confere('o Cartão não mostra NaN/undefined', !ruim, ruim && `${onde} ${f.ym} ${modo}: …${html.slice(Math.max(0, ruim.index - 90), ruim.index + 30)}`);
    }
  }
  confere('nenhum bloco some por erro', avisos.length === n0, `${onde}: ${avisos[n0]}`);
  // nada que já passou aparece como se fosse adiante
  const topo = numerosDoTopo('mes', m, cf, cart, new Date());
  confere('"Na conta hoje" é o mesmo do Conferir com o banco', cart || Math.abs(topo.valor - L.caixaHoje(cf, hoje)) < 0.005, `${onde}: ${topo.valor}`);
  const ag = agendaDeContas(m, cf, new Date(), { virada: true });
  confere('os dias do lembrete são de hoje em diante', ag.every(x => x.data >= hoje && /^\d{4}-\d{2}-\d{2}$/.test(x.data)), `${onde}: ${JSON.stringify(ag.find(x => x.data < hoje))}`);
  const prox = proximasContas(m, cf, new Date(), { vencidas: true });
  confere('próxima conta é de hoje em diante; a que passou diz que venceu', prox.every(x => x.vencida ? x.data < hoje : x.data >= hoje), `${onde}: ${JSON.stringify(prox.find(x => (x.vencida ? x.data >= hoje : x.data < hoje)))}`);
  confere('os próximos dias do Hoje não têm data que passou', !(htmlAba('inicio', m, cf, op).match(/det-dia-/) && prox.some(x => !x.vencida && x.data < hoje)), onde);
  return { m, ctx };
}

// ---------- usar tudo: cada lançamento tem de gravar, deixar os dados inteiros e mexer no saldo só o que devia ----------
function usar({ cf, cart }, hoje, onde) {
  const caixa = d => L.caixaHoje(d, hoje), antes = caixa(cf), T = Relogio.parse(hoje), fimDoMes = fimDe(cf.periodo), noMes = hoje > fimDoMes ? fimDoMes : hoje, virou = hoje > fimDoMes;
  const longe = virou && hoje.slice(0, 7) > L.somaMeses(cf.periodo, 1); // 2 meses sem fechar: o cartão espera o fechamento
  const faz = (nome, fn, dif, { carteira = false } = {}) => {
    let d;
    try { d = acertarCaixa(fn(cf)); } catch (e) { confere(`${nome}: grava`, false, `${onde}: ${e.message}`); return null; }
    faturaBate(nome, d, onde);
    const erros = errosNovos(cf, d, 'caixa');
    confere(`${nome}: os dados continuam inteiros`, !erros.length, `${onde}: ${erros[0]}`);
    if (dif != null) confere(`${nome}: o saldo de hoje muda ${dif}`, Math.abs(c2(caixa(d) - antes) - dif) < 0.005, `${onde}: mudou ${c2(caixa(d) - antes)}`);
    if (carteira && cart) try { const s = sincronizar(cf, d, cart, hoje); confere(`${nome}: a carteira acompanha`, s.mudou && !errosNovos(cart, s.cart, 'carteira').length, onde); } catch (e) { confere(`${nome}: a carteira acompanha`, false, `${onde}: ${e.message}`); }
    return d;
  };
  confere('o ＋ oferece tudo', ['cartao', 'pix', 'entrada', 'investir', 'sms'].every(k => opcoesDoMais('inicio', { temCarteira: true }).includes(k)), onde);
  const pix = faz('Pix de hoje', d => L.lancarPix(d, { valor: 50, descricao: 'Feira', categoria: 'Supermarket', data: hoje }, hoje, T), -50);
  if (pix) { const { p12 } = rodarMotor(L.conhecidosNaProjecao(pix)); confere('Pix de hoje: a projeção continua inteira', p12.meses.every(x => x.porDia.every(p => Number.isFinite(p.saldo))), onde); }
  faz('Pix em 3x', d => L.lancarPix(d, { valor: 90, descricao: 'Curso', categoria: 'Education', data: hoje, parcelas: 3 }, hoje, T), -30);
  faz('Entrada de hoje', d => L.novoItem(d, { tipo: 'receita', descricao: 'Reembolso', valor: 80, data: hoje, pago: true }, hoje, T), 80);
  faz('Conta paga hoje', d => L.novoItem(d, { tipo: 'despesa', descricao: 'IPTU', valor: 40, data: hoje, pago: true, categoria: 'Others' }, hoje, T), -40);
  faz('Conta a pagar daqui a 10 dias', d => L.novoItem(d, { tipo: 'despesa', descricao: 'IPVA', valor: 40, data: maisDias(hoje, 10), pago: false, categoria: 'Others' }, hoje, T), 0);
  faz('Bater com o banco', d => L.acertarComBanco(d, { saldo: c2(antes + 12.34) }, hoje, T), 12.34);
  const aberta = ['despesasFixas', 'receitas'].map(l => [l, cf[l].find(x => x.status !== 'confirmado' && x.valor > 0)]).find(x => x[1]);
  if (aberta) { const [lista, it] = aberta, s = lista === 'receitas' ? 1 : -1;
    faz('Paguei/Recebi', d => L.marcarPago(d, { lista, id: it.id, valor: it.valor, data: noMes }, hoje), s * it.valor);
    if (virou) faz('Marcar como pago na lista', d => L.alternarPago(d, { lista, id: it.id }, hoje), s * it.valor); }
  if (cart) {
    const a = listaAtivos(cart).find(x => x.classe === 'renda_fixa' && x.valor > 100);
    if (a) { faz('Aporte', d => L.novoAporte(d, { ativo: a.chave, nome: a.nome, valor: 100, dia: +noMes.slice(8) }, hoje, T), -100, { carteira: true });
      faz('Resgate', d => L.novoResgate(d, { ativo: a.chave, nome: a.nome, valor: 60, dia: +noMes.slice(8) }, hoje, T), 60, { carteira: true }); }
  }
  // v15.6: a compra do imóvel (a conta, um pagamento e a ida para a projeção) em qualquer data
  faz('Imposto de Renda: holerite e recibo', d => salvarIR(d, { holerites: [{ id: 'hf', mes: hoje.slice(0, 7), tipo: 'mensal', bruto: 5000, inss: 500, irrf: 200 }], pagamentos: [{ id: 'pf', data: hoje, codigo: '12', valor: 200, reembolso: 100 }] }, 'teste.', hoje), 0);
  faz('Imóvel: dados da compra', d => salvarImovel(d, { nome: 'Casa', preco: 300000, chaves: L.somaMeses(hoje.slice(0, 7), 3), naProjecao: true }, 'Casa: teste.', hoje), 0);
  faz('Imóvel: pagamento', d => registrarPagamento(d, { data: hoje, valor: 500, tipo: 'obra' }, hoje, { agora: T }), 0);
  for (const [i, texto] of (cf.pendencias || []).entries()) faz('Feito numa anotação do Claude', d => tirarPendencia(d, { indice: i, texto: typeof texto === 'string' ? texto : texto.texto }, hoje), 0);
  if (longe) return;

  // v14.1: outra pessoa paga — a entrada nasce sozinha, o saldo de hoje não muda, e receber entra na conta
  const dela = faz('Compra que outra pessoa paga', d => acertarCaixa(comprar(d, hoje, { valor: 60, descricao: 'Teste de outro', quemPaga: 'Pessoa Nova' })), 0);
  if (dela) {
    const e = dela.entradasFuturasApp.find(x => x.quemPaga === 'Pessoa Nova');
    confere('Compra que outra pessoa paga: nasce a entrada', e?.valor === 60 && e.faturaDe === (virou ? L.somaMeses(cf.periodo, 1) : cf.periodo), `${onde}: ${JSON.stringify(e)}`);
    if (e) faz('Recebi de quem pagou', () => acertarCaixa(L.receberDeOutros(dela, { id: e.id, valor: 60, data: hoje }, hoje, T)), 60);
  }
  const temMercado = cartaoDe(cf).categorias.some(c => c.cat === 'Supermarket' && c.valor > 5);
  for (const [nome, extra] of [['Compra no cartão', {}], ['Compra em 3x', { parcelas: 3 }], ['Assinatura', { recorrente: true }], ...(temMercado ? [['Estorno', { estorno: true, valor: 5 }]] : [])]) {
    const d = faz(nome, x => comprar(x, hoje, { valor: 60, descricao: 'Teste futuro', cat: 'Supermarket', ...extra }), 0);
    if (!d) continue;
    if (virou) confere(`${nome}: com o mês virado, a fatura que fechou não muda`, Math.abs(cartaoDe(d).valor - cartaoDe(cf).valor) < 0.005, onde);
    // desfazer pela lista de compras devolve tudo
    const compras = L.comprasApp(d), i = compras.findIndex(x => x.descricao === 'Teste futuro');
    if (i >= 0) try { const { indice, descricao, valor } = compras[i], z = L.excluirCompra(d, { indice, descricao, valor }, hoje), a = cartaoDe(z), b = cartaoDe(cf);
      confere(`${nome}: apagar volta ao que era`, Math.abs(a.valor - b.valor) < 0.005 && (a.assinaturas || []).length === (b.assinaturas || []).length && (a.parcelamentos || []).length === (b.parcelamentos || []).length && (z.faturaProximoCiclo?.comprasNovas || []).length === (cf.faturaProximoCiclo?.comprasNovas || []).length, onde);
    } catch (e) { confere(`${nome}: apagar volta ao que era`, false, `${onde}: ${e.message}`); }
    else confere(`${nome}: aparece na lista de compras`, false, onde);
  }
  // v14.3: mexer numa recorrente e numa parcela, com cada alcance; a fatura deste mês só muda quando o alcance inclui este mês
  const it0 = cartaoDe(cf), iA = (it0.assinaturas || []).findIndex(a => a.foraDoMes !== cf.periodo), a0 = it0.assinaturas?.[iA], p0 = (it0.parcelamentos || [])[0];
  for (const alcance of ['mes', 'todos', 'proximos']) {
    if (a0) { const d = faz(`Recorrente, valor (${alcance})`, x => L.editarAssinatura(x, { indice: iA, nomeAntes: a0.nome, nome: a0.nome, valor: c2(a0.valor + 7), dia: a0.dia || 1, cat: a0.cat, alcance }, hoje), 0);
      if (d && alcance === 'proximos') confere('Recorrente, só as próximas: a fatura deste mês não muda', Math.abs(cartaoDe(d).valor - it0.valor) < 0.005, onde);
      faz(`Recorrente, tirar (${alcance})`, x => L.removerAssinatura(x, { indice: iA, nomeAntes: a0.nome, cat: a0.cat, alcance }, hoje), 0); }
    if (p0) { const [k, n] = String(p0.atual).split('/').map(Number);
      const d = faz(`Parcela, valor (${alcance})`, x => L.editarParcelamento(x, { indice: 0, itemAntes: p0.item, loja: lojaDaParcela(p0), valor: 33.33, atual: k, total: n, cat: p0.cat || 'Others', alcance }, hoje), 0);
      if (d && alcance === 'proximos') confere('Parcela, só as próximas: a fatura deste mês não muda', Math.abs(cartaoDe(d).valor - it0.valor) < 0.005, onde);
      if (alcance !== 'mes') faz(`Parcelamento, tirar (${alcance})`, x => L.excluirParcelamento(x, { indice: 0, itemAntes: p0.item, alcance }, hoje), 0); }
  }

}

// ---------- v14.0: o app vira o mês sozinho (um de cada vez) e tudo continua funcionando no mês novo ----------
function virarEUsar(d, hoje, onde) {
  let r = d, n = 0;
  while (r.cf.periodo < hoje.slice(0, 7)) {
    const antes = r; r = virarMes(r.cf, r.cart, hoje); n++;
    confere('virar o mês: o caixa continua inteiro', !errosNovos(antes.cf, r.cf, 'caixa').length, `${onde}: ${errosNovos(antes.cf, r.cf, 'caixa')[0]}`);
    if (r.cart) confere('virar o mês: a carteira continua inteira', !errosNovos(antes.cart, r.cart, 'carteira').length, `${onde}: ${errosNovos(antes.cart, r.cart, 'carteira')[0]}`);
  }
  if (!n) return;
  if (r.cart) r = { ...r, cf: categorizar(conciliar(r.cf, r.cart).cf).cf };
  desenhar(r, hoje, `${onde}, virado pelo app`); usar(r, hoje, `${onde}, virado pelo app`);
}

// v15.5: fechado no último dia, o app trabalha no dia 1 do mês novo com o relógio ainda no mês velho; e um Pix da noite entra no que fechou
function fecharNoUltimoDia(d, onde) {
  const dia1 = `${L.somaMeses(d.cf.periodo, 1)}-01`, r = virarMes(d.cf, d.cart, dia1);
  if (r.cart) r.cf = categorizar(conciliar(r.cf, r.cart).cf).cf;
  L.avisarMes(r.cf.periodo);
  try {
    confere('fechado no último dia: o hoje do app é o dia 1', L.hojeBrasil() === dia1, `${onde}: ${L.hojeBrasil()}`);
    desenhar(r, dia1, onde); usar(r, dia1, onde);
    const fim = fimDe(d.cf.periodo), tarde = lancarNoFechado(r.cf, r.cart, (cf, cart) => ({ cf: L.lancarPix(cf, { valor: 50, descricao: 'Feira', categoria: 'Supermarket', data: fim }, dia1), cart }));
    confere('Pix no mês que fechou: o saldo do mês novo desce', Math.abs(tarde.cf.caixaInicial - r.cf.caixaInicial + 50) < 0.005 && !errosNovos(r.cf, tarde.cf, 'caixa').length, `${onde}: ${r.cf.caixaInicial} → ${tarde.cf.caixaInicial} ${errosNovos(r.cf, tarde.cf, 'caixa')[0]}`);
    faturaBate('Pix no mês que fechou', tarde.cf, onde); desenhar(tarde, dia1, `${onde}, com o Pix`);
    const volta = mesReaberto(tarde.cf, tarde.cart); confere('reabrir: o saldo é o de antes com o Pix', Math.abs(L.caixaHoje(volta.cf, fim) - L.caixaHoje(d.cf, fim) + 50) < 0.005, onde); faturaBate('reabrir', volta.cf, onde);
  } finally { L.avisarMes(''); }
}

// ---------- as datas: mês aberto (começo, meio, fim) e virado sem fechar ----------
const casos = [];
if (reais) {
  const cf = acertarCaixa(JSON.parse(readFileSync(process.argv[2], 'utf8'))), cart = JSON.parse(readFileSync(process.argv[3], 'utf8')), base = cf.ultimaAtualizacao;
  for (const h of [base, fimDe(cf.periodo), ...[1, 4, 7, 20, 31, 35, 62].map(n => maisDias(fimDe(cf.periodo), n))]) casos.push({ dados: { cf, cart }, base, hoje: h });
} else for (const base of ['2026-12-01', '2026-12-10', '2026-12-31', '2027-01-15', '2027-02-28', '2027-04-30', '2027-10-20', '2028-02-29']) {
  const fim = fimDe(base.slice(0, 7));
  for (const h of new Set([base, fim, ...[1, 4, 20, 45].map(n => maisDias(fim, n))])) casos.push({ dados: gerarDemo(base), base, hoje: h });
}
for (const { dados, base, hoje } of casos.filter((_, i) => reais || i % 3 === parte)) for (const [nome, mudar] of Object.entries(VARIANTES)) {
  const onde = `dados de ${base}, hoje ${hoje}, ${nome}`;
  irPara(base); const d = mudar(structuredClone(dados), base); acertarCaixa(d.cf); // como o app faz ao abrir
  irPara(hoje);
  try { desenhar(d, hoje, onde); usar(d, hoje, onde); virarEUsar(d, hoje, onde); if (hoje === fimDe(d.cf.periodo)) fecharNoUltimoDia(d, `${onde}, fechado no último dia`); } catch (e) { confere('roda até o fim', false, `${onde}: ${e.stack.split('\n').slice(0, 3).join(' ')}`); }
  if (nome === 'provisoria') confere('a cobrança provisória e a final são avisadas', cobrancasEmDobro(d.cf).some(x => x.pendente), onde);
}

// ---------- parcelar muito não pode deixar a projeção mais barata do que o que se gasta ----------
if (parte === 0) for (const base of ['2026-12-20', '2027-05-20']) {
  irPara(base);
  const normal = gerarDemo(base), cheio = VARIANTES.parcelas(structuredClone(normal), base);
  const fat = d => rodarMotor(L.conhecidosNaProjecao(d)).p12.meses.map(x => -(x.evs.find(e => /^Fatura do cartão/.test(e.desc))?.valor || 0));
  const a = fat(normal.cf), b = fat(cheio.cf);
  confere('parcelar compras aumenta as faturas previstas, nunca diminui', b.slice(1).every((v, i) => v >= a[i + 1] - 0.01), `${base}: ${a.map(Math.round)} × ${b.map(Math.round)}`);
  // o mês seguinte já fechado: as parcelas de dezembro não podem "baratear" os meses de antes
  const prox = L.somaMeses(base.slice(0, 7), 1), novo = gerarDemo(`${prox}-10`).cf;
  cartaoDe(novo).parcelamentos = cartaoDe(cheio.cf).parcelamentos;
  irPara(`${prox}-10`);
  const v = conferirNumeros(rodarMotor(L.conhecidosNaProjecao(novo)), novo, null, contexto(novo, new Date()));
  confere('depois da virada, a conferência não acusa projeção baixa', !v.some(x => x.id === 'cartao'), JSON.stringify(v));
}

for (const [nome, ondes] of falhas) console.log(`FALHA ${nome} (${ondes.length}×): ${ondes[0]}`);
console.log(`${contas - [...falhas.values()].flat().length} ok, ${[...falhas.values()].flat().length} falhas ${reais ? '' : `(parte ${parte + 1} de 3, ${casos.length * Object.keys(VARIANTES).length} situações no total)`}`);
process.exit(falhas.size ? 1 : 0);
