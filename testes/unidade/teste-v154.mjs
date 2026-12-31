// v15.4 — avisos de "Lastro atualizado": quem lança não recebe; quem consulta recebe um só por leva, no máximo um a cada 3 h,
// das 8h às 22h, e nenhum se já abriu o app. O Worker e o avisos.js de verdade, com o push e o banco do aparelho de mentira.
import { readFileSync } from 'node:fs';
let falhas = 0;
const ok = (nome, cond, ver = '') => { console.log(`${cond ? 'PASSA' : 'FALHA'} ${nome}${cond ? '' : ` ${ver}`}`); if (!cond) falhas++; };

// ---------- o servidor ----------
const guarda = new Map();
let enviados = [], publicado = '1', carteira = '1';
const storage = { get: async k => guarda.get(k), put: async (k, v) => void guarda.set(k, structuredClone(v)), delete: async k => void guarda.delete(k), list: async ({ prefix }) => new Map([...guarda].filter(([k]) => k.startsWith(prefix))) };
globalThis.DurableObject = class { constructor(ctx) { this.ctx = ctx; } };
globalThis.fetch = async u => { enviados.push(String(u).slice(-1)); return { status: 201 }; };
const W = await import(`data:text/javascript,${encodeURIComponent(readFileSync(new URL('../../worker/index.js', import.meta.url), 'utf8').replace(/^import .*$/gm, ''))}`);
const obj = new W.Avisos({ storage });
const env = { AVISOS: { idFromName: n => n, get: () => obj }, ASSETS: { fetch: async r => ({ ok: true, json: async () => ({ publicadoEm: r.url.includes('carteira') ? carteira : publicado }) }) } };
const url = x => `https://web.push.apple.com/${x}`;
const inscrever = async (x, quando, quer = {}) => {
  await W.default.fetch(new Request('https://x/push/inscrever', { method: 'POST', body: JSON.stringify({ endpoint: url(x), ...quer }) }), env);
  const [k, v] = [...guarda].find(([, i]) => i?.endpoint === url(x));
  guarda.set(k, { ...v, inscritoEm: new Date(quando).toISOString() });
};
// o cron de minuto entre dois horários de Brasília; devolve quem recebeu e quando
const H = t => Date.parse(`2026-12-${t}:00-03:00`);
async function minutos(de, ate) {
  const r = [];
  for (let t = H(de); t <= H(ate); t += 60e3) {
    let p; await W.default.scheduled({ scheduledTime: t }, env, { waitUntil: x => { p = x; } }); await p;
    if (enviados.length) r.push(`${new Date(t - 3 * 3600e3).toISOString().slice(11, 16)} ${enviados.sort().join('')}`);
    enviados = [];
  }
  return r.join(' | ');
}
await inscrever('L', H('08T09:00')); // Rafael, aparelho de antes da 14.1
await inscrever('B', H('08T09:00'), { painel: false, semana: true }); // o iPhone do Bruno, que lança
await inscrever('V', H('08T09:00'), { painel: true }); // consulta, com o app ainda na 15.3
let r = await minutos('08T10:00', '08T10:05');
ok('o painel que já existia não vira aviso', r === '', r);
// o dia 30/12 do Bruno: oito envios em seis minutos
for (let i = 0; i < 8; i++) { publicado = `a${i}`; r += await minutos(`08T13:0${i}`, `08T13:0${i}`); }
r += await minutos('08T13:08', '08T13:40');
ok('oito envios seguidos: um aviso só, para quem consulta', r === '13:17 LV', r);
publicado = 'b'; r = await minutos('08T14:30', '08T17:00');
ok('mudou de novo: espera as 3 horas', r === '16:17 LV', r);
publicado = 'c'; r = await minutos('08T21:50', '09T08:30');
ok('de noite não avisa; sai às 8h', r === '08:00 LV', r);
publicado = 'd'; r = await minutos('09T12:00', '09T12:05'); await inscrever('L', H('09T12:06')); r += await minutos('09T12:07', '09T12:30');
ok('quem abriu o app depois da mudança já viu', r === '12:10 V', r);
carteira = '2'; r = await minutos('09T16:00', '09T17:00');
ok('só a carteira mudou: nenhum aviso', r === '', r);
publicado = 'e'; await inscrever('L', H('09T18:30')); await inscrever('V', H('09T18:30')); r = await minutos('09T18:00', '09T18:20');
publicado = 'f'; r += await minutos('09T18:40', '09T18:55');
ok('todos já tinham visto: não gasta as 3 horas do próximo', r === '18:50 LV', r);
r = await minutos('13T18:55', '13T19:10');
ok('o resumo de domingo continua para todos, inclusive quem lança', r === '19:00 BLV', r);

// ---------- o aparelho ----------
const kv = new Map(), pedidos = [];
globalThis.indexedDB = { open() { const q = {}; setTimeout(() => { q.result = { transaction() { const t = { objectStore: () => ({ get: k => ({ result: kv.get(k) }), put: (v, k) => (kv.set(k, v), {}), delete: k => (kv.delete(k), {}) }) }; setTimeout(() => t.oncomplete?.()); return t; } }; q.onsuccess(); }); return q; } };
let inscricao = null;
const reg = { pushManager: { getSubscription: async () => inscricao, subscribe: async () => (inscricao = { endpoint: url('Z'), unsubscribe: async () => { inscricao = null; } }) } };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document = { documentElement: { classList: { toggle() {} } } };
globalThis.window = { PushManager: class {}, Notification: 1 };
globalThis.Notification = { permission: 'granted' };
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { serviceWorker: { ready: Promise.resolve(reg) }, userAgent: '' } });
globalThis.fetch = async (u, o) => { if (o?.body) pedidos.push([u, JSON.parse(o.body)]); return { ok: true, json: async () => ({ chave: 'AAAA' }) }; };
const { configurarAvisos, nomeDosAvisos, prepararAvisos, renovarInscricao } = await import('../../app/avisos.js');
const espera = () => new Promise(f => setTimeout(f, 120));
const estado = { cofre: {}, github: false, avisos: null, lembretes: null };
configurarAvisos({ estado });
// o caso do Bruno em 31/12: entrou com a senha, sem o token, e o app o tomou por quem só consulta
await prepararAvisos(); await espera();
ok('sem token, com a notificação permitida: liga sozinho', estado.avisos === true && pedidos.at(-1)?.[1].painel === true, JSON.stringify(pedidos));
estado.github = true; renovarInscricao(); await espera();
ok('colou o token: para de receber as próprias mudanças na hora', pedidos.at(-1)[1].painel === false && pedidos.at(-1)[1].semana === true, JSON.stringify(pedidos.at(-1)));
ok('e o menu diz o que ele recebe', nomeDosAvisos() === 'Aviso do resumo da semana');
await prepararAvisos(); await espera();
ok('na abertura seguinte, continua sem', pedidos.at(-1)[1].painel === false);

console.log(`v15.4: ${falhas} falha(s)`);
process.exit(falhas ? 1 : 0);
