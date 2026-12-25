// v14.1 — A meta do cartão que se ajusta (metasDoCartao, cartao.js) e a retrospectiva do ano (retro.js). Dados inventados;
// com os reais: node testes/unidade/teste-v141-meta.mjs cf.json cart.json
import { readFileSync } from 'node:fs';
process.env.TZ = 'America/Sao_Paulo';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const R = '../../app/';
const L = await import(R + 'lancamentos.js');
const { limiteDoCartao, metasDoCartao, mudarMetaDoCartao, espelharDeOutros } = await import(R + 'cartao.js');
const { rodarMotor, faturaCartao } = await import(R + 'motor.js');
const { virarMes } = await import(R + 'virada.js');
const { retrospectiva, htmlRetro } = await import(R + 'retro.js');
const { htmlLimite, resumoDoMes } = await import(R + 'v12.js');
const { contexto } = await import(R + 'resumo.js');
const { errosNovos } = await import(R + 'parcial.js');
const { gerarDemo } = await import(R + 'demo/gerar.js');

let falhas = 0, ok = 0;
const confere = (nome, cond, ver = '') => { if (cond) ok++; else { falhas++; console.log(`FALHA ${nome}${ver ? `: ${ver}` : ''}`); } };
const recusa = (nome, fn, re) => { try { fn(); confere(nome, false, 'não recusou'); } catch (e) { confere(nome, re.test(e.message), e.message); } };
const RUIM = /undefined|NaN|\[object|Infinity/;

// ---------- a meta ----------
// fixo: parcelas + recorrentes do mês; hist: [fatura, gasto livre] de cada mês fechado, do mais velho para o mais novo
const NOMES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const caixa = ({ fixo = 1000, destino = 4000, hist = [], itau = fixo, regras = {} }) => ({
  periodo: '2027-01', ultimaAtualizacao: '2027-01-10', regras: { limiteSaudavelItau: destino, ...regras }, calendario: { faturaCartao: 7 }, receitas: [], despesasFixas: [],
  despesasVariaveis: [{ id: 'var-itau', valor: itau, composicao: { parcelas: 0, agendado: fixo }, assinaturas: [{ nome: 'Recorrentes', valor: fixo, dia: 1 }] }],
  historicoItau: hist.map(([valor, livre, meta], i) => ({ mes: NOMES[(12 - hist.length + i) % 12], status: 'fechado', valor, composicao: { parcelas: 0, agendado: valor - livre }, ...(meta ? { meta } : {}) })) });
const meta = x => metasDoCartao(caixa(x))[0].meta;
const tres = (v, l) => [[v, l], [v, l], [v, l]];
confere('um degrau: 10% menos no que se escolhe gastar', meta({ hist: tres(6000, 5000) }) === 5500, meta({ hist: tres(6000, 5000) }));
confere('nunca abaixo do limite saudável', meta({ hist: tres(4200, 3200) }) === 4000 && meta({ hist: tres(3000, 2000) }) === 4000);
confere('sem histórico, vale o limite', meta({}) === 4000);
confere('sem limite, não há meta', metasDoCartao(caixa({ destino: 0 })).length === 0 && limiteDoCartao(caixa({ destino: 0 })) === 0 && limiteDoCartao({}) === 0);
confere('parcelar muito não afrouxa: nunca acima da média das faturas', meta({ fixo: 2500, hist: tres(6000, 5000) }) === 6000);
confere('mês cheio de parcelas: sobra metade do gasto de costume, para a meta ser possível', meta({ fixo: 5000, hist: tres(6000, 5000) }) === 7500);
confere('cumpriu a meta: ela não sobe no mês seguinte', meta({ hist: [[8000, 7000], [8000, 7000], [5000, 4000, 5000]] }) === 5000);
confere('passou da meta: recomeça de onde ele está', meta({ hist: [[6000, 5000], [6000, 5000], [6600, 5600, 5500]] }) === 5700, meta({ hist: [[6000, 5000], [6000, 5000], [6600, 5600, 5500]] }));
const desce = metasDoCartao(caixa({ hist: tres(6000, 5000) }), 12).map(x => x.meta);
confere('cumprindo, desce até o limite e para', desce.every((v, i) => !i || v <= desce[i - 1]) && desce.at(-1) === 4000 && desce[1] < desce[0], desce.join());
const base = caixa({ hist: tres(6000, 5000) });
const soMes = mudarMetaDoCartao(base, { valor: 5000, alcance: 'mes' }, '2027-01-10'), sempre = mudarMetaDoCartao(base, { valor: 5000 }, '2027-01-10');
confere('meta dele, só neste mês', metasDoCartao(soMes, 2)[0].meta === 5000 && !metasDoCartao(soMes, 2)[1].fixa);
confere('meta dele, daqui para a frente', metasDoCartao(sempre, 3).every(x => x.meta === 5000 && x.fixa));
confere('volta para a automática', metasDoCartao(mudarMetaDoCartao(sempre, {}, '2027-01-10'))[0].meta === 5500);
confere('muda aonde chegar', metasDoCartao(mudarMetaDoCartao(base, { destino: 5800 }, '2027-01-10'))[0].meta === 5800);
recusa('sem mudança não publica', () => mudarMetaDoCartao(base, { destino: 4000 }, '2027-01-10'), /Nada mudou/);
recusa('valor inválido', () => mudarMetaDoCartao(base, { valor: -5 }, '2027-01-10'), /maior que zero/);

// ---------- na virada, a meta fica com o mês ----------
const { cf, cart } = gerarDemo('2026-12-20');
cf.regras.limiteSaudavelItau = 3000; // a família de demonstração gasta acima: há degraus
const daVez = metasDoCartao(cf)[0].meta, virado = virarMes(cf, cart, '2027-01-01');
confere('o mês fechado e a fatura guardam a meta', daVez > 3000 && virado.cf.mesesFechados.at(-1).metaCartao === daVez && virado.cf.historicoItau.at(-1).meta === daVez, `${daVez}`);
confere('virar com a meta passa na conferência', !errosNovos(cf, virado.cf, 'caixa').length);
const motor = d => rodarMotor(L.conhecidosNaProjecao(d));
confere('o motor usa a mesma meta', Math.abs(motor(cf).c.margemAteLimite - (limiteDoCartao(cf) - faturaCartao(cf).valor)) < 0.01);
const acao = resumoDoMes(motor(virado.cf), virado.cf, virado.cart, contexto(virado.cf, new Date('2027-01-03T12:00:00')));
confere('o resumo julga o mês pela meta dele', [...acao.bem, ...acao.mal].some(x => /da meta/.test(x.texto)), JSON.stringify([acao.bem, acao.mal]));

// ---------- a tela e a retrospectiva, em todos os meses do ano ----------
function desenhar(d, c, hoje, onde) {
  const m = motor(d), ctx = contexto(d, new Date(`${hoje}T12:00:00`));
  const h = htmlLimite(m, d, ctx, { github: true });
  confere('a meta aparece na tela', ctx.mesPassou || /Meta do cartão/.test(h) && !RUIM.test(h), `${onde}: ${h.match(RUIM)?.[0]}`);
  const r = retrospectiva(m, d, c);
  if (!r) return null;
  confere('o que saiu é a soma dos destinos', Math.abs(r.destinos.reduce((s, x) => s + x.valor, 0) - r.saiu) < 1, `${onde}: ${r.destinos.reduce((s, x) => s + x.valor, 0)} × ${r.saiu}`);
  confere('entrou − saiu = sobrou, igual à soma dos meses', Math.abs(r.entrou - r.saiu - r.sobrou) < 0.02 && Math.abs(r.meses.reduce((s, x) => s + x.entrou - x.fixas - x.cartao - x.outras, 0) - r.sobrou) < 0.05, onde);
  confere('só meses do ano', r.meses.every(x => x.ym.startsWith(r.ano)), onde);
  for (const aberto of [false, true]) { const t = htmlRetro(r, aberto); confere('a retrospectiva não mostra NaN', !RUIM.test(t), `${onde}: ${t.match(RUIM)?.[0]}`); }
  return r;
}
let x = { cf, cart };
for (let i = 0; i < 14; i++) {
  const hoje = `${x.cf.periodo}-15`, r = desenhar(x.cf, x.cart, hoje, `demo ${x.cf.periodo}`), [a, mes] = x.cf.periodo.split('-').map(Number);
  if (mes === 1) confere('em janeiro, conta o ano que acabou', r?.ano === String(a - 1) && r.meses.every(y => !y.aberto), r?.ano);
  if (mes === 2) confere('em fevereiro, dois meses ainda não dão retrospectiva', !r);
  if (mes === 12) confere('em dezembro, o ano inteiro até aqui', r.meses.length >= 3 && r.meses.at(-1).aberto);
  x = virarMes(x.cf, x.cart, `${L.somaMeses(x.cf.periodo, 1)}-01`);
}
if (process.argv[3]) {
  const real = espelharDeOutros(JSON.parse(readFileSync(process.argv[2]))), rc = JSON.parse(readFileSync(process.argv[3]));
  desenhar(real, rc, real.ultimaAtualizacao, 'real');
  const v = virarMes(real, rc, `${L.somaMeses(real.periodo, 1)}-01`); desenhar(v.cf, v.cart, `${v.cf.periodo}-02`, 'real virado');
}
console.log(`v14.1: ${ok} ok, ${falhas} falhas`);
process.exit(falhas ? 1 : 0);
