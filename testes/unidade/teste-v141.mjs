// v14.1 — Nada fica esquecido: a compra que outra pessoa paga (cartao.js), a lista só do que há para fazer (fazer.js) e o
// lembrete da véspera (avisos por push, com o worker e o service worker de verdade). Dados inventados.
import { readFileSync } from 'node:fs';
process.env.TZ = 'America/Sao_Paulo';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const R = '../../app/';
const L = await import(R + 'lancamentos.js');
const K = await import(R + 'cartao.js');
const F = await import(R + 'fazer.js');
const { rodarMotor } = await import(R + 'motor.js');
const { agendaDeContas, datasDaAgenda } = await import(R + 'resumo.js');
const { errosNovos } = await import(R + 'parcial.js');
const { gerarDemo } = await import(R + 'demo/gerar.js');

let falhas = 0, ok = 0;
const confere = (nome, cond, ver = '') => { if (cond) ok++; else { falhas++; console.log(`FALHA ${nome}${ver ? `: ${ver}` : ''}`); } };
const recusa = (nome, fn, re) => { try { fn(); confere(nome, false, 'não recusou'); } catch (e) { confere(nome, re.test(e.message), e.message); } };
const perto = (a, b) => Math.abs(a - b) < 0.02;
const motor = d => rodarMotor(L.conhecidosNaProjecao(d));
const cartao = d => d.despesasVariaveis.find(x => x.id === 'var-itau');

// ---------- compra que outra pessoa paga ----------
const hoje = '2026-12-10', { cf, cart } = gerarDemo(hoje);
const limite = cf.regras.limiteSaudavelItau, antes = motor(cf);
const nova = (d, x) => K.espelharDeOutros(L.lancarCartao(d, { cat: 'Roupas', data: hoje, ...x }, hoje));
const vista = nova(cf, { valor: 200, descricao: 'Loja Teste', quemPaga: 'Pai' }), m1 = motor(vista);
confere('a fatura continua a do banco', perto(m1.c.itau, antes.c.itau + 200), `${antes.c.itau} → ${m1.c.itau}`);
confere('o limite sobe com a parte do outro', K.limiteDoCartao(cf) === limite && K.limiteDoCartao(vista) === limite + 200);
confere('o ritmo do mês não muda por causa dela', perto(m1.c.itauProjetado, antes.c.itauProjetado + 200), `${antes.c.itauProjetado} → ${m1.c.itauProjetado}`);
const e1 = vista.entradasFuturasApp.find(e => e.faturaDe === '2026-12');
confere('nasce a entrada a receber no vencimento da fatura', e1?.mes === '2027-01' && e1.valor === 200 && e1.quemPaga === 'Pai' && e1.dia === cf.calendario.faturaCartao, JSON.stringify(e1));
confere('e ela entra na projeção de janeiro', perto(m1.p12.meses[0].final, antes.p12.meses[0].final), `${antes.p12.meses[0].final} → ${m1.p12.meses[0].final}`);
confere('o caixa com ela passa na conferência', !errosNovos(cf, vista, 'caixa').length, errosNovos(cf, vista, 'caixa')[0]);
confere('refazer o espelho não muda nada', K.espelharDeOutros(vista) === vista);
confere('sem ninguém marcado, o caixa fica igual', K.espelharDeOutros(cf) === cf || !!K.deOutros(cf).length);
recusa('a entrada não se tira à mão: some com a marca', () => L.excluirEntradaFutura(vista, { id: e1.id }, hoje), /marcadas como Pai/);

const parcelada = nova(cf, { valor: 600, descricao: 'Tênis Teste', parcelas: 3, quemPaga: 'Mãe' });
confere('parcelada: uma entrada por fatura', JSON.stringify(parcelada.entradasFuturasApp.filter(e => e.faturaDe).map(e => [e.mes, e.valor])) === '[["2027-01",200],["2027-02",200],["2027-03",200]]', JSON.stringify(parcelada.entradasFuturasApp));
const i = cartao(parcelada).lancamentosApp.findIndex(r => r.descricao === 'Tênis Teste'), r = cartao(parcelada).lancamentosApp[i];
const minha = K.espelharDeOutros(L.marcarQuemPaga(parcelada, { compras: [{ indice: i, descricao: r.descricao, valor: r.valor, pessoa: '' }] }, hoje));
confere('desmarcar tira as entradas e volta o limite', !(minha.entradasFuturasApp || []).some(e => e.faturaDe) && K.limiteDoCartao(minha) === limite);

const pagou = K.espelharDeOutros(L.receberDeOutros(vista, { id: e1.id, valor: 150, data: hoje }, hoje));
confere('pagou uma parte antes: entra hoje e falta o resto', pagou.receitas.some(x => x.valor === 150 && x.status === 'confirmado' && x.faturaDe === '2026-12') && pagou.entradasFuturasApp.find(e => e.faturaDe).valor === 50);
recusa('não recebe com data no futuro', () => L.receberDeOutros(vista, { id: e1.id, valor: 10, data: '2026-12-20' }, hoje), /depois de hoje/);
confere('a observação já diz quem paga', K.quemPagaDaNota('presente, mas é meu pai que vai pagar') === 'Pai' && K.quemPagaDaNota('presente do meu pai') === '');
const antigo = structuredClone(cf); cartao(antigo).reembolsos = [{ descricao: 'Pai — roupas', valor: 80 }];
confere('o jeito antigo do Claude (reembolsos) também vale', K.totalDeOutros(antigo) === 80 && K.espelharDeOutros(antigo).entradasFuturasApp.some(e => e.quemPaga === 'Pai' && e.valor === 80));

// ---------- a lista só ----------
const p = F.lerPendencia('Celular novo: decidir até 16/02. O antigo quebrou', hoje);
confere('a anotação vira título, nota e data', p.titulo === 'Celular novo' && p.quando === '2027-02-16' && /quebrou/.test(p.nota), JSON.stringify(p));
confere('parcela 7/8 não é data', F.lerPendencia('Conferir a parcela 07/18 do sofá', hoje).quando === '');
confere('mês por extenso vale', F.lerPendencia('Chaves do apartamento em abr/27', hoje).quando === '2027-04-01');
const comPend = { ...cf, pendencias: ['Trocar o plano de internet até 20/12', 'Levar os documentos do passo 1 do plano'] };
const comPlano = { plano_acao: { passos: [{ n: 1, titulo: 'Abrir a conta nova', quando: '2026-12-15', status: 'pendente' }, { n: 2, titulo: 'Já foi', status: 'concluído' }] } };
const lista = F.paraFazer(comPend, comPlano, hoje);
confere('o passo e a anotação sobre ele aparecem uma vez', lista.length === 2 && lista[0].n === 1 && lista[0].pendencias?.[0] === 1 && lista[1].tipo === 'pendencia', JSON.stringify(lista));
const tirada = F.tirarPendencia(comPend, { indice: 0, texto: comPend.pendencias[0] }, hoje);
confere('Feito tira só aquela e guarda no histórico', tirada.pendencias.length === 1 && JSON.stringify(tirada.atualizacoes.at(-1)).includes('internet'));
recusa('lista mudou no meio: não tira a errada', () => F.tirarPendencia(comPend, { indice: 1, texto: comPend.pendencias[0] }, hoje), /mudou/);

// ---------- o lembrete da véspera ----------
const agenda = agendaDeContas(antes, cf, new Date(`${hoje}T12:00:00`), { virada: true });
confere('a agenda só tem data e tipo', agenda.length > 5 && agenda.every(x => Object.keys(x).join() === 'data,tipo'), JSON.stringify(agenda[0]));
confere('vai até o fim do mês que vem e tem a virada', agenda.some(x => x.tipo === 'conta' && x.data.startsWith('2027-01')) && agenda.some(x => x.tipo === 'virada' && x.data === '2027-01-01'));
const datas = datasDaAgenda([...agenda, { data: hoje }, { data: 'x' }, null], hoje);
confere('para o servidor: dias depois de hoje, sem repetir', datas.length && datas.every((d, k) => d > hoje && (!k || d > datas[k - 1])));

const fonte = arq => readFileSync(new URL(`../../${arq}`, import.meta.url), 'utf8');
const guarda = new Map(), enviados = [];
const storage = { get: async k => guarda.get(k), put: async (k, v) => void guarda.set(k, structuredClone(v)), delete: async k => void guarda.delete(k), list: async ({ prefix }) => new Map([...guarda].filter(([k]) => k.startsWith(prefix))) };
const fetchDeVerdade = globalThis.fetch;
globalThis.fetch = async (url, o) => { enviados.push([url, o.headers.TTL]); return { status: 201 }; };
const semImport = fonte('worker/index.js').replace(/^import .*$/gm, '');
globalThis.DurableObject = class { constructor(ctx) { this.ctx = ctx; } };
const W = await import(`data:text/javascript,${encodeURIComponent(semImport)}`);
const obj = new W.Avisos({ storage });
let publicado = '1';
const env = { AVISOS: { idFromName: n => n, get: () => obj }, ASSETS: { fetch: async () => ({ ok: true, json: async () => ({ publicadoEm: publicado }) }) } };
const post = async (caminho, corpo) => { const q = await W.default.fetch(new Request(`https://x${caminho}`, { method: 'POST', body: JSON.stringify(corpo) }), env); return q.status; };
const cron = async quando => { let t; await W.default.scheduled({ scheduledTime: Date.parse(quando) }, env, { waitUntil: x => { t = x; } }); await t; return enviados.splice(0).map(([u]) => u.slice(-1)).join(''); };
const url = x => `https://web.push.apple.com/${x}`;
await post('/push/inscrever', { endpoint: url('a'), painel: false, datas: ['2026-12-11', 'lixo', 5] });
await post('/push/inscrever', { endpoint: url('b'), painel: true, datas: [] });
await post('/push/inscrever', { endpoint: url('c') }); // aparelho de antes da 14.1
confere('endereço desconhecido é recusado', (await post('/push/inscrever', { endpoint: 'https://outro.com/x' })) === 400);
confere('o servidor só guarda datas válidas', JSON.stringify([...guarda.values()].find(v => v.endpoint?.endsWith('a'))?.datas) === '["2026-12-11"]');
confere('antes das 18h, nada', (await cron('2026-12-10T20:59:00Z')) === '');
confere('às 18h, só quem tem conta amanhã', (await cron('2026-12-10T21:00:00Z')) === 'a');
confere('uma vez só por dia', (await cron('2026-12-10T21:01:00Z')) === '');
publicado = '2';
confere('painel novo: só quem quer saber dele', (await cron('2026-12-10T21:02:00Z')).split('').sort().join('') === 'bbcc');
confere('no dia seguinte, sem conta, nada', (await cron('2026-12-11T21:00:00Z')) === '');
const motivo = await (await W.default.fetch(new Request('https://x/push/motivo'), env)).json();
confere('o motivo traz os dois', motivo.tipo === 'painel' && motivo.contas > 0, JSON.stringify(motivo));

// o service worker de verdade, com um IndexedDB de mentira
const amanha = new Date(Date.now() - 3 * 3600e3 + 86400e3).toISOString().slice(0, 10);
async function acordar(kv, resposta) {
  const ouvintes = {}, mostradas = [];
  const indexedDB = { open: () => { const q = {}; setTimeout(() => { q.result = { transaction: () => { const t = { objectStore: () => ({ get: k => ({ result: kv[k] }), put: (v, k) => { kv[k] = v; return {}; } }) }; setTimeout(() => t.oncomplete()); return t; } }; q.onsuccess(); }); return q; } };
  const self = { addEventListener: (n, f) => { ouvintes[n] = f; }, registration: { scope: 'https://x/', showNotification: async (t, o) => void mostradas.push([t, o.body]) }, clients: {}, skipWaiting() {} };
  new Function('self', 'indexedDB', 'fetch', 'caches', 'location', fonte('app/sw.js'))(self, indexedDB, async u => { if (!String(u).startsWith('push/motivo')) throw new Error('sem rede'); return { json: async () => resposta }; }, {}, { origin: 'https://x' });
  for (let k = 0; k < 2; k++) { let t; ouvintes.push({ waitUntil: x => { t = x; } }); await t; }
  return mostradas;
}
const agora = { tipo: 'painel', em: Date.now(), contas: Date.now() - 1000 };
let n = await acordar({ lembretes: true, agenda: [{ data: amanha, tipo: 'conta' }] }, agora);
confere('lembrete uma vez, e o painel no push seguinte', n[0][0] === 'Há conta vencendo amanhã' && n[1][0] === 'Lastro atualizado', JSON.stringify(n));
n = await acordar({ lembretes: true, agenda: [{ data: amanha, tipo: 'conta' }, { data: amanha, tipo: 'conta' }, { data: amanha, tipo: 'virada' }] }, agora);
confere('duas contas e a virada', n[0][0] === '2 contas vencem amanhã' && /mês vira/.test(n[0][1]), JSON.stringify(n));
n = await acordar({ lembretes: true, agenda: [{ data: amanha, tipo: 'virada' }] }, agora);
confere('só a virada', n[0][0] === 'Amanhã o mês vira no Lastro');
n = await acordar({ agenda: [{ data: amanha, tipo: 'conta' }] }, agora);
confere('lembretes desligados: é aviso de painel', n[0][0] === 'Lastro atualizado');
n = await acordar({ lembretes: true, agenda: [{ id: 'x', data: amanha, desc: 'Aluguel', valor: -1 }] }, { ...agora, contas: Date.now() - 7 * 3600e3 });
confere('push atrasado e agenda no formato antigo não quebram', n[0][0] === 'Lastro atualizado');
globalThis.fetch = fetchDeVerdade;

console.log(`v14.1: ${ok} ok, ${falhas} falhas`);
process.exit(falhas ? 1 : 0);
