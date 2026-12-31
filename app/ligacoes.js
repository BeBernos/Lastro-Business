// As ligações dos aparelhos que lançam (v15.3): token do GitHub, Itaú (Pluggy) e Binance. Não importa do app.js.
//
// No aparelho ficam cifradas com a chave da família (IDB 'github'.selado, 'pluggy', 'binance'), fora da chave de acesso: refazer
// o Face ID não derruba nenhuma. Uma cópia, cifrada do mesmo jeito, fica no Worker (mcp/ligacoes), que só a entrega a quem
// mostra um token do GitHub que escreve no repositório: o aparelho do Rafael, só com a senha, não recebe (decisão do Bruno,
// 31/12/2026). Vale sempre a mais nova de cada uma; desligar num aparelho desliga nos outros. Aparelho novo: um código (aparelho.js).
import { banco } from './banco.js';
import { b64, cifrar, decifrar } from './cofre.js';
import { soLeitura } from './binance.js';
import { DEMO } from './modo.js';

let aviso, estado, conectorPedido;
export function configurarLigacoes(app) {
  ({ aviso, estado, conectorPedido } = app);
}

const QUAIS = ['github', 'pluggy', 'binance'];
const cifrarCom = (cofre, dado) => cifrar(dado, cofre.chave, b64.para(cofre.sal), cofre.iteracoes);

// dado = null desliga; em = de quando é (a mais nova vale nos outros aparelhos)
export async function guardarLigacao(k, dado, em = new Date().toISOString(), cofre = estado.cofre) {
  if (k === 'github') {
    const { token, ...gh } = dado;
    await banco.gravar('github', { ...gh, token: null, selado: await cifrarCom(cofre, { token }) });
  } else await banco.gravar(k, dado && await cifrarCom(cofre, dado));
  await banco.gravar('ligacoesEm', { ...(await banco.ler('ligacoesEm')), [k]: em });
  estado[k] = !!dado;
}
// Aberta, ou null se não há. Do GitHub, só o que já está no lugar novo (o resto é do lerGithub, app.js).
export async function lerLigacao(k) {
  const guardado = await banco.ler(k);
  if (!guardado || !estado.cofre?.chave) return null;
  if (k !== 'github') return decifrar(guardado, estado.cofre.chave);
  const { selado, ...gh } = guardado;
  return selado ? { ...gh, ...(await decifrar(selado, estado.cofre.chave)) } : null;
}
// Tudo o que há neste aparelho: { github: { dado, em }, … }. Sem data (de antes da v15.3) = a mais velha.
export async function ligacoesDaqui() {
  const em = (await banco.ler('ligacoesEm')) || {}, r = {};
  for (const k of QUAIS) {
    const dado = await lerLigacao(k).catch(() => undefined); // cifrada com uma senha antiga: não abre, conta como não ter
    if (dado || (dado === null && em[k])) r[k] = { dado, em: em[k] || '' };
  }
  return r;
}

// Junta as daqui com as guardadas: vale a mais nova de cada. trazer = o que muda aqui; mandar = se a cópia guardada muda.
export function juntarLigacoes(aqui, la) {
  const tudo = {}, trazer = [];
  let mandar = false;
  for (const k of QUAIS) {
    const a = aqui[k], b = la[k];
    if (b && (!a || b.em > a.em)) { tudo[k] = b; trazer.push(k); }
    else if (a) { tudo[k] = a; mandar ||= !b || a.em > b.em; }
  }
  return { tudo, trazer, mandar };
}

// Ao abrir e depois de ligar ou desligar algo. Devolve o que chegou de outro aparelho.
export async function sincronizarLigacoes() {
  if (DEMO || !estado.github || !estado.cofre) return [];
  const cofre = estado.cofre, { envelope } = await conectorPedido('ligacoes');
  const la = envelope ? await decifrar(envelope, cofre.chave).catch(() => ({})) : {}; // senha trocada: a daqui substitui
  const { tudo, trazer, mandar } = juntarLigacoes(await ligacoesDaqui(), la);
  for (const k of trazer) await guardarLigacao(k, tudo[k].dado, tudo[k].em, cofre);
  if (!mandar) return trazer;
  // só sai daqui chave da Binance que não mexe em dinheiro; sem conseguir conferir, tenta na próxima abertura
  if (tudo.binance?.dado && tudo.binance !== la.binance) {
    const leitura = await soLeitura(tudo.binance.dado).catch(() => null);
    if (!leitura) { if (la.binance) tudo.binance = la.binance; else delete tudo.binance; }
    if (leitura === false) aviso({ titulo: 'A chave da Binance faz mais do que ler', detalhe: 'Por segurança, ela não foi para os seus outros aparelhos. Crie na Binance uma chave só com "Habilitar leitura" e ligue de novo em Atualizar valores.' }, { erro: true, fixo: true });
  }
  if (Object.keys(tudo).some(k => tudo[k] !== la[k])) await conectorPedido('ligacoes', { envelope: await cifrarCom(cofre, tudo) });
  return trazer;
}
