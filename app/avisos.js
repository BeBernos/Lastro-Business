// Lembretes de contas e avisos de painel novo por push (saíram do app.js na v12.3.2).
// Não importa nada do app.js: o que precisa de lá chega por configurarAvisos, chamado uma vez pelo app.js.
import { $, abrirFolha, aviso, fecharFolha } from './ui.js';
import { banco } from './banco.js';

let estado;
export function configurarAvisos(app) {
  ({ estado } = app);
}

// ---------- lembretes de contas ----------
// O service worker acorda pela Periodic Background Sync (Chrome, app instalado) e avisa
// na véspera e no dia de cada conta da agenda. O Android decide a hora exata.
export async function abrirLembretes() {
  const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.ready : null;
  const suporta = !!(reg && 'periodicSync' in reg && 'Notification' in window);
  const folha = abrirFolha(`
    <h2>Lembretes de contas</h2>
    <p class="meta">Avisa <b>na véspera e no dia</b> de cada conta do mês (aluguel, condomínio, energia, mesadas…), conforme o último painel. O Android decide a hora da verificação — em geral uma vez por dia — então use como um lembrete extra. As próximas contas também aparecem no Hoje do app.</p>
    ${suporta ? '' : '<p class="meta erro-txt">Este navegador não permite lembretes em segundo plano. Use o Chrome com o app instalado na tela inicial.</p>'}
    ${estado.lembretes
      ? '<button type="button" class="btn" id="testar">Enviar uma notificação de teste</button><button type="button" class="btn" id="desligar">Desligar lembretes</button>'
      : `<button type="button" class="btn prim" id="ligar" ${suporta ? '' : 'disabled'}>Ligar lembretes</button>`}`);
  folha.querySelector('#ligar')?.addEventListener('click', async () => {
    try { await ligarLembretes(); } catch (e) { return aviso(e.message, { erro: true, fixo: true }); }
    fecharFolha();
    aviso('Lembretes ligados.');
  });
  folha.querySelector('#testar')?.addEventListener('click', () => {
    reg.showNotification('Lembretes funcionando', { body: 'É assim que o aviso de conta vai aparecer.', icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', tag: 'teste' });
  });
  folha.querySelector('#desligar')?.addEventListener('click', async () => {
    await desligarLembretes();
    fecharFolha();
    aviso('Lembretes desligados.');
  });
}

export async function ligarLembretes() {
  const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.ready : null;
  if (!reg || !('periodicSync' in reg) || !('Notification' in window)) throw new Error('Este navegador não permite lembretes em segundo plano. Use o Chrome com o app instalado na tela inicial.');
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('Notificações bloqueadas. Libere em Configurações do Android → Aplicativos → Lastro → Notificações.');
  const perm = await navigator.permissions.query({ name: 'periodic-background-sync' }).catch(() => null);
  if (perm && perm.state !== 'granted') throw new Error('Para os lembretes funcionarem, instale o app na tela inicial pelo Chrome e abra por lá.');
  try {
    await reg.periodicSync.register('lembretes', { minInterval: 12 * 60 * 60 * 1000 });
  } catch (e) {
    throw new Error(`Não deu para ligar os lembretes: ${e.message}`);
  }
  estado.lembretes = true;
  await banco.gravar('lembretes', true);
  await banco.gravar('avisados', []);
  reg.active?.postMessage('lembrar'); // já avisa se houver conta hoje ou amanhã
}

export async function desligarLembretes() {
  const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.ready : null;
  await reg?.periodicSync?.unregister('lembretes').catch(() => {});
  estado.lembretes = false;
  await banco.gravar('lembretes', false);
}

// ---------- avisos de painel novo (push) ----------
// O worker/index.js confere a cada minuto se saiu painel novo e manda um push vazio para os
// aparelhos inscritos; o service worker mostra "Painel atualizado". Sem dados no push.
export const suportaAvisos = () => 'PushManager' in window && 'serviceWorker' in navigator && 'Notification' in window;
const chaveBytes = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

async function postarInscricao(caminho, inscricao) {
  const r = await fetch(caminho, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(inscricao) });
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(dados.erro || `erro ${r.status} do servidor de avisos`);
  return dados;
}

export async function ligarAvisos({ pedir = false } = {}) {
  if (!suportaAvisos()) throw new Error('este navegador não recebe avisos');
  if (Notification.permission !== 'granted') {
    if (!pedir || (await Notification.requestPermission()) !== 'granted') throw new Error('as notificações estão bloqueadas para o app');
  }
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
  await postarInscricao('push/inscrever', inscricao);
  await banco.gravar('avisosChave', chave);
  await banco.gravar('avisos', true);
  estado.avisos = true;
  return inscricao;
}

export async function desligarAvisos() {
  const reg = await navigator.serviceWorker.ready;
  const inscricao = await reg.pushManager.getSubscription();
  if (inscricao) {
    await postarInscricao('push/cancelar', inscricao).catch(() => {});
    await inscricao.unsubscribe().catch(() => {});
  }
  await banco.gravar('avisos', false);
  estado.avisos = false;
}

// Na abertura: renova a inscrição em silêncio. No celular de quem só consulta, liga sozinho
// se as notificações já estão permitidas, ou pergunta uma única vez.
export async function prepararAvisos() {
  if (!suportaAvisos() || !estado.cofre) return;
  const preferencia = await banco.ler('avisos');
  if (preferencia === false) return;
  if (preferencia === true || (!estado.github && Notification.permission === 'granted')) {
    ligarAvisos().catch(e => console.warn('Avisos de atualização:', e.message));
    return;
  }
  if (estado.github || Notification.permission !== 'default' || (await banco.ler('avisosPerguntado'))) return;
  await banco.gravar('avisosPerguntado', true);
  // espera a tela ficar livre de outros avisos (um erro ou "painel salvo" não pode ser trocado pela pergunta)
  const perguntar = () => {
    if (!$('aviso').hidden) return setTimeout(perguntar, 5000);
    aviso('Quer receber um aviso no celular quando o painel for atualizado?', {
      acao: {
        rotulo: 'Ativar',
        fn: () => ligarAvisos({ pedir: true }).then(() => aviso('Avisos ligados.')).catch(e => aviso(`Não deu: ${e.message}.`, { erro: true })),
      },
      fixo: true,
    });
  };
  setTimeout(perguntar, 4000);
}

export function abrirAvisos() {
  const folha = abrirFolha(`
    <h2>Avisos de atualização</h2>
    <p class="meta">Mostra uma notificação neste celular <b>sempre que um painel novo for publicado</b> — cerca de 1 a 3 minutos depois da publicação, mesmo com o app fechado. Tocando nela, o app abre já com os números novos.</p>
    ${estado.avisos
      ? '<button type="button" class="btn" id="testar">Testar agora</button><button type="button" class="btn" id="desligar">Desligar avisos</button>'
      : '<button type="button" class="btn prim" id="ligar">Ligar avisos</button>'}`);
  folha.querySelector('#ligar')?.addEventListener('click', async () => {
    try {
      await ligarAvisos({ pedir: true });
      fecharFolha();
      aviso('Avisos ligados.');
    } catch (e) {
      aviso(`Não deu para ligar: ${e.message}.`, { erro: true, fixo: true });
    }
  });
  folha.querySelector('#testar')?.addEventListener('click', async () => {
    try {
      await postarInscricao('push/testar', await ligarAvisos());
      aviso('Enviado. A notificação deve chegar em alguns segundos.');
    } catch (e) {
      aviso(`O teste falhou: ${e.message}.`, { erro: true, fixo: true });
    }
  });
  folha.querySelector('#desligar')?.addEventListener('click', async () => {
    await desligarAvisos();
    fecharFolha();
    aviso('Avisos desligados.');
  });
}

