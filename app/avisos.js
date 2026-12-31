// Lembretes de contas e avisos de painel novo por push (saíram do app.js na v12.3.2).
// Não importa nada do app.js: o que precisa de lá chega por configurarAvisos, chamado uma vez pelo app.js.
import { $, abrirFolha, aviso, fecharFolha, motivo } from './ui.js';
import { banco } from './banco.js';
import { hojeBrasil } from './lancamentos.js';
import { datasDaAgenda } from './resumo.js';

let estado;
export function configurarAvisos(app) {
  ({ estado } = app);
}

// Um aparelho, uma inscrição de push (v14.1). O servidor guarda só o endereço dela, se o aparelho quer saber de painel novo
// (`painel`: só quem consulta; quem lança já sabe, v15.4), do resumo de domingo (`semana`) e os dias com conta
// (`datas`, sem nome nem valor). O push sai vazio; o texto é montado no aparelho (sw.js).
export const suportaAvisos = () => 'PushManager' in window && 'serviceWorker' in navigator && 'Notification' in window;
const chaveBytes = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

async function postarInscricao(caminho, dados) {
  const r = await fetch(caminho, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(dados) });
  const resposta = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(resposta.erro || `erro ${r.status} do servidor de avisos`);
  return resposta;
}

async function permitir(pedir) {
  if (!suportaAvisos()) throw new Error('este navegador não recebe avisos. No iPhone, abra o Lastro pelo ícone da tela de início');
  if (Notification.permission !== 'granted' && (!pedir || (await Notification.requestPermission()) !== 'granted')) throw new Error('as notificações estão bloqueadas para o app');
}

async function inscreverAgora(painel, lembretes) {
  const reg = await navigator.serviceWorker.ready;
  const r = await fetch('push/chave', { cache: 'no-store' });
  if (!r.ok) throw new Error('o servidor de avisos ainda não está no ar');
  const { chave } = await r.json();
  let inscricao = await reg.pushManager.getSubscription();
  // chave do servidor mudou: a inscrição antiga não serve mais
  if (inscricao && (await banco.ler('avisosChave')) !== chave) {
    await inscricao.unsubscribe().catch(() => {});
    inscricao = null;
  }
  inscricao ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveBytes(chave) });
  const datas = lembretes ? datasDaAgenda((await banco.ler('agenda')) || [], hojeBrasil()) : [];
  await postarInscricao('push/inscrever', { endpoint: inscricao.endpoint, painel: painel && !estado.github, semana: painel, datas });
  await banco.gravar('avisosChave', chave);
  await banco.gravar('agendaEnviada', datas.join());
  return inscricao;
}

// uma por vez: a abertura renova a inscrição enquanto as contas mudam, e a última a chegar tem de ser a mais nova
let fila = Promise.resolve();
function mudarInscricao({ avisos = !!estado.avisos, lembretes = !!estado.lembretes }) {
  const feito = fila.then(async () => {
    let inscricao = null;
    if (avisos || lembretes) inscricao = await inscreverAgora(avisos, lembretes);
    else {
      const atual = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      if (atual) {
        await postarInscricao('push/cancelar', { endpoint: atual.endpoint }).catch(() => {});
        await atual.unsubscribe().catch(() => {});
      }
    }
    return inscricao;
  });
  fila = feito.catch(() => {});
  return feito;
}

// v15.4: o aparelho passou a lançar (token novo) ou acabou de receber a versão nova: o servidor não precisa avisar disso
export function renovarInscricao() {
  if ((estado.avisos || estado.lembretes) && suportaAvisos() && Notification.permission === 'granted') mudarInscricao({}).catch(() => {}); // sem rede: a próxima abertura acerta
}

async function guardar(chave, valor) {
  estado[chave] = valor;
  await banco.gravar(chave, valor);
}

// ---------- lembretes de contas ----------
export async function ligarLembretes() {
  await permitir(true);
  await mudarInscricao({ lembretes: true });
  await guardar('lembretes', true);
}

export async function desligarLembretes() {
  await guardar('lembretes', false);
  await mudarInscricao({}).catch(() => {}); // sem rede: a próxima abertura acerta
}

// as contas mudaram (o app.js regravou a agenda): o servidor só fica sabendo se os dias mudaram
export async function enviarAgenda() {
  if (!estado.lembretes || !suportaAvisos() || Notification.permission !== 'granted') return;
  const datas = datasDaAgenda((await banco.ler('agenda')) || [], hojeBrasil());
  if (datas.join() !== (await banco.ler('agendaEnviada'))) await mudarInscricao({}).catch(() => {}); // sem rede: tenta na próxima mudança
}

export function abrirLembretes() {
  const folha = abrirFolha(`
    <h2>Lembretes de contas</h2>
    <p class="meta">Avisa <b>na véspera, às 18h</b>, quando há conta para o dia seguinte, e quando o mês vai virar, mesmo com o app fechado. O aviso não mostra nome nem valor: toque nele para ver no app.</p>
    ${suportaAvisos() ? '' : '<p class="meta erro-txt">Este navegador não recebe avisos. No iPhone, abra o Lastro pelo ícone da tela de início.</p>'}
    ${estado.lembretes ? '<button type="button" class="btn" id="desligar">Desligar lembretes</button>'
      : `<button type="button" class="btn prim" id="ligar" ${suportaAvisos() ? '' : 'disabled'}>Ligar lembretes</button>`}`);
  folha.querySelector('#ligar')?.addEventListener('click', async () => {
    try { await ligarLembretes(); } catch (e) { return aviso(`Não deu para ligar: ${motivo(e)}.`, { erro: true, fixo: true }); }
    fecharFolha();
    aviso('Lembretes ligados.');
  });
  folha.querySelector('#desligar')?.addEventListener('click', async () => {
    await desligarLembretes();
    fecharFolha();
    aviso('Lembretes desligados.');
  });
}

// ---------- avisos de painel novo ----------
export async function ligarAvisos({ pedir = false } = {}) {
  await permitir(pedir);
  const inscricao = await mudarInscricao({ avisos: true });
  await guardar('avisos', true);
  return inscricao;
}

export async function desligarAvisos() {
  await guardar('avisos', false);
  await mudarInscricao({}).catch(() => {});
}

// Na abertura: renova a inscrição em silêncio. No celular de quem só consulta, liga sozinho
// se as notificações já estão permitidas, ou pergunta uma única vez.
export async function prepararAvisos() {
  if (!suportaAvisos() || !estado.cofre) return;
  if (estado.lembretes && Notification.permission === 'granted') mudarInscricao({}).catch(e => console.warn('Lembretes:', e.message)); // quem ligou antes da 14.1 passa a receber pelo servidor
  else if (estado.github && Notification.permission !== 'denied' && (await banco.ler('lembretes')) == null && !(await banco.ler('lembretesPerguntado'))) {
    await banco.gravar('lembretesPerguntado', true);
    oferecer('Quer um aviso na véspera de cada conta?', () => ligarLembretes().then(() => aviso('Lembretes ligados.')));
  }
  const preferencia = await banco.ler('avisos');
  if (preferencia === false || (preferencia && estado.lembretes)) return; // com os dois ligados, já renovou acima
  if (preferencia === true || (!estado.github && Notification.permission === 'granted')) {
    ligarAvisos().catch(e => console.warn('Avisos de atualização:', e.message));
    return;
  }
  if (estado.github || Notification.permission !== 'default' || (await banco.ler('avisosPerguntado'))) return;
  await banco.gravar('avisosPerguntado', true);
  oferecer('Quer receber um aviso no celular quando o painel for atualizado?', () => ligarAvisos({ pedir: true }).then(() => aviso('Avisos ligados.')));
}

// espera a tela ficar livre de folhas e de outros avisos (um erro ou "painel salvo" não pode ser trocado pela pergunta)
function oferecer(texto, ligar) {
  const perguntar = () => {
    if (!$('aviso').hidden || !$('veu').hidden) return setTimeout(perguntar, 5000);
    aviso(texto, { acao: { rotulo: 'Ativar', fn: () => ligar().catch(e => aviso(`Não deu: ${motivo(e)}.`, { erro: true })) }, fixo: true });
  };
  setTimeout(perguntar, 4000);
}

export const nomeDosAvisos = () => (estado.github ? 'Aviso do resumo da semana' : 'Avisos de atualização');
export function abrirAvisos() {
  const folha = abrirFolha(`
    <h2>${nomeDosAvisos()}</h2>
    <p class="meta">${estado.github
      ? 'Avisa <b>no domingo, às 19h</b>, que o resumo da semana está pronto. Este aparelho lança, então ele não recebe aviso das mudanças: quem recebe é quem só consulta.'
      : 'Avisa quando o Bruno lança algo, mesmo com o app fechado. Junta tudo num aviso só: <b>no máximo um a cada 3 horas, das 8h às 22h</b>, e nenhum se você já abriu o app e viu. No domingo, às 19h, avisa do resumo da semana.'}</p>
    ${estado.avisos
      ? `${estado.github ? '' : '<button type="button" class="btn" id="testar">Testar agora</button>'}<button type="button" class="btn" id="desligar">Desligar avisos</button>`
      : '<button type="button" class="btn prim" id="ligar">Ligar avisos</button>'}`);
  folha.querySelector('#ligar')?.addEventListener('click', async () => {
    try {
      await ligarAvisos({ pedir: true });
      fecharFolha();
      aviso('Avisos ligados.');
    } catch (e) {
      aviso(`Não deu para ligar: ${motivo(e)}.`, { erro: true, fixo: true });
    }
  });
  folha.querySelector('#testar')?.addEventListener('click', async () => {
    try {
      await postarInscricao('push/testar', { endpoint: (await ligarAvisos()).endpoint });
      aviso('Enviado. A notificação deve chegar em alguns segundos.');
    } catch (e) {
      aviso(`O teste falhou: ${motivo(e)}.`, { erro: true, fixo: true });
    }
  });
  folha.querySelector('#desligar')?.addEventListener('click', async () => {
    await desligarAvisos();
    fecharFolha();
    aviso('Avisos desligados.');
  });
}

