// Service worker: deixa o app abrir offline, recebe arquivos do "Compartilhar" do Android,
// mostra o lembrete da véspera e o aviso de painel novo (push do worker/index.js).
//
// Arquivos do app: devolve o que está em cache na hora e atualiza em segundo plano
// (a versão nova do app passa a valer na próxima abertura).
// data/ (painel publicado) nunca passa pelo cache — o app guarda a cópia dele cifrada.

const CACHE = 'painel-app-v203';
const ARQUIVOS = [
  './', 'app.js', 'feedback.js', 'banco.js', 'cofre.js', 'painel.js', 'motor.js', 'cartao.js', 'fatura.js', 'regua.js', 'cabeca.js', 'retro.js', 'imovel.js', 'telaImovel.js', 'folhasImovel.js', 'ir.js', 'telaIR.js', 'folhasIR.js', 'fazer.js', 'virada.js', 'arquivo.js', 'resumo.js', 'telas.js', 'graficos.js', 'formato.js', 'avisos.js', 'telaCategorias.js', 'aparelho.js', 'ajuda.js', 'ferramentas.js', 'carteira.js', 'cotacoes.js', 'trava.js', 'protecao.js', 'lancamentos.js', 'sms.js', 'categorias.js', 'investimentos.js', 'movimento.js', 'estilo.css', 'extrato.js', 'conciliar.js', 'conferencia.js', 'binance.js', 'ligacoes.js', 'pluggy.js', 'xlsx.js', 'escolha.js', 'ordenar.js', 'parcial.js', 'novidades.js', 'ui.js', 'v10.js', 'v12.js', 'detalhes.js', 'telaCartao.js', 'hoje.js', 'padroes.js', 'carvao.js', 'integracoes.js', 'lancar.js', 'claude.js', 'ficha.js', 'modo.js', 'estrategia.js', 'indicadores.js', 'liquidez.js', 'rendafixa.js', 'projeto.txt', 'fontes/hanken.woff2', 'manifest.webmanifest',
  'icons/icon-192-v2.png', 'icons/icon-512-v2.png', 'icons/maskable-512-v2.png', 'icons/badge-96.png', 'icons/logo.svg', 'icons/marca.svg',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const nomes = await caches.keys();
    await Promise.all(nomes.filter(n => n.startsWith('painel-app-') && n !== CACHE).map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

// Aceita um ou mais arquivos (os painéis de cashflow e de carteira podem vir juntos).
async function receberCompartilhado(request) {
  const form = await request.formData();
  const cache = await caches.open('compartilhado');
  let n = 0;
  for (const arquivo of form.getAll('arquivo')) {
    if (!arquivo || typeof arquivo === 'string') continue;
    await cache.put(`arquivo-${n++}`, new Response(arquivo, { headers: { 'X-Nome': encodeURIComponent(arquivo.name || 'painel') } }));
  }
  // texto compartilhado (SMS do Itaú → lançamento no cartão)
  const texto = [form.get('texto'), form.get('titulo')].find(t => typeof t === 'string' && t.trim());
  if (texto) await cache.put('texto-0', new Response(texto, { headers: { 'X-Tipo': 'texto' } }));
  return Response.redirect('./?compartilhado=1', 303);
}

// O Cloudflare redireciona /index.html para / (307). Navegador não aceita resposta
// "redirecionada" para abrir uma página, então a página do app fica sempre na chave './'
// e qualquer resposta que tenha passado por redirecionamento é regravada limpa.
async function limpa(resp) {
  if (!resp || !resp.redirected) return resp;
  return new Response(await resp.blob(), { status: resp.status, statusText: resp.statusText, headers: resp.headers });
}

async function doCacheAtualizando(request) {
  const cache = await caches.open(CACHE);
  const chave = request.mode === 'navigate' ? './' : request;
  const emCache = await limpa(await cache.match(chave, { ignoreSearch: true }));
  const daRede = fetch(request)
    .then(limpa)
    .then(resp => {
      if (resp.ok) cache.put(chave, resp.clone());
      return resp;
    })
    .catch(() => null);
  if (emCache) {
    daRede.catch(() => {});
    return emCache;
  }
  return (await daRede) || new Response('Sem conexão', { status: 503 });
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  const escopo = new URL(self.registration.scope);
  if (e.request.method === 'POST' && url.pathname === escopo.pathname + 'compartilhar') {
    e.respondWith(receberCompartilhado(e.request));
    return;
  }
  // painel publicado, cotações e push vão sempre à rede (sem cache)
  if (e.request.method !== 'GET' || /^(data\/|cotacoes|push\/)/.test(url.pathname.slice(escopo.pathname.length))) return;
  e.respondWith(doCacheAtualizando(e.request));
});

// ---------- o que o app deixou no aparelho (IndexedDB) ----------
function kv(modo, fn) {
  return new Promise((ok, falha) => {
    const r = indexedDB.open('painel-familia', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onerror = () => falha(r.error);
    r.onsuccess = () => {
      const t = r.result.transaction('kv', modo);
      const req = fn(t.objectStore('kv'));
      t.oncomplete = () => ok(req.result);
      t.onerror = () => falha(t.error);
    };
  });
}
const ler = k => kv('readonly', s => s.get(k));
const gravar = (k, v) => kv('readwrite', s => s.put(v, k));
// ---------- aviso de painel novo ----------
// O push chega vazio (o carteiro do Cloudflare não vê dados). Aqui o service worker baixa o
// painel publicado e, com a chave guardada no aparelho (só no modo "porta" da proteção; nos outros a
// chave não fica legível e a notificação sai sem a descrição), lê só o período e a data dos dados.
const b64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
async function descreverPainel() {
  try {
    const r = await fetch(`data/painel.enc?t=${Date.now()}`, { cache: 'no-store' });
    const envelope = await r.json();
    const cofre = await ler('cofre');
    if (!cofre || cofre.sal !== envelope.kdf.sal) return null;
    const gz = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: b64(envelope.iv), additionalData: new TextEncoder().encode(envelope.publicadoEm) },
      cofre.chave,
      b64(envelope.dados),
    );
    const texto = await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    const m = JSON.parse(texto).html.match(/id=["']cashflow-data["'][^>]*>([\s\S]*?)<\/script>/i);
    const dados = JSON.parse(m[1]);
    const [, mes, dia] = (dados.ultimaAtualizacao || '').split('-');
    const n = novidadesDoPainel(dados, await ler('avisoVisto'));
    await gravar('avisoVisto', n.ultimo);
    return { texto: `${dados.periodoLabel} · dados de ${dia}/${mes}`, novos: n.novos };
  } catch {
    return null;
  }
}

// v9.2: o que o Bruno lançou pelo app desde o último aviso (rastro "[app] …" em `atualizacoes`). `visto` = o último já avisado.
function novidadesDoPainel(dados, visto) {
  const app = (dados.atualizacoes || []).map(a => String(a.acao || '')).filter(t => t.startsWith('[app] '));
  const ultimo = app[app.length - 1] || null;
  const i = visto ? app.lastIndexOf(visto) : -1;
  // primeira vez: só o último; o já avisado sumiu (painel novo do Claude): nada a contar
  const novos = (i >= 0 ? app.slice(i + 1) : visto ? [] : app.slice(-1))
    .map(t => t.slice(6).replace(/\s*\(total[^)]*\)|,? \d{2}\/\d{2}\.$|\.$/g, '').trim());
  return { novos, ultimo };
}

// v9.16: domingo às 19h o servidor manda o push do resumo da semana (também vazio). O motivo vem de /push/motivo;
// a notificação não leva valores (no modo digital o service worker nem tem a chave) — o resumo abre no app.
async function motivoDoPush() {
  try {
    return await (await fetch(`push/motivo?t=${Date.now()}`, { cache: 'no-store' })).json();
  } catch {
    return {};
  }
}

// v14.1: na véspera, às 18h, o servidor acorda os aparelhos com conta no dia seguinte. A hora vem à parte do outro motivo, para
// um painel publicado no mesmo minuto não esconder o lembrete. Sem nome nem valor: quem vê a tela bloqueada não fica sabendo.
const diaDeBrasilia = (mais = 0) => new Date(Date.now() - 3 * 3600e3 + mais * 86400e3).toISOString().slice(0, 10);
async function lembreteDaVespera(em) {
  if (!em || Date.now() - em > 6 * 3600e3 || !(await ler('lembretes')) || (await ler('lembreteVisto')) === em) return null;
  const agenda = await ler('agenda'), amanha = (Array.isArray(agenda) ? agenda : []).filter(i => i.data === diaDeBrasilia(1));
  const contas = amanha.filter(i => i.tipo === 'conta').length, virada = amanha.some(i => i.tipo === 'virada');
  if (!amanha.length) return null;
  await gravar('lembreteVisto', em);
  const titulo = contas === 1 ? 'Há conta vencendo amanhã' : contas ? `${contas} contas vencem amanhã` : virada ? 'Amanhã o mês vira no Lastro' : 'Amanhã é dia do aporte planejado';
  return [titulo, { body: `${contas && virada ? 'E o mês vira no Lastro. ' : ''}Toque para ver.`, icon: 'icons/icon-192-v2.png', badge: 'icons/badge-96.png', tag: 'lembrete' }];
}

self.addEventListener('push', e => {
  e.waitUntil((async () => {
    const motivo = await motivoDoPush();
    const lembrete = await lembreteDaVespera(motivo.contas).catch(() => null);
    if (lembrete) return self.registration.showNotification(...lembrete);
    if (motivo.tipo === 'semana' && Date.now() - motivo.em < 3 * 3600e3) {
      return self.registration.showNotification('Resumo da semana', {
        body: 'Quanto saiu nos últimos 7 dias, o ritmo do mês e o que vence na semana que vem. Toque para ver.',
        icon: 'icons/icon-192-v2.png', badge: 'icons/badge-96.png', tag: 'resumo-semana', data: { semana: true },
      });
    }
    const d = await descreverPainel();
    const novos = d?.novos || [];
    await self.registration.showNotification(novos.length === 1 ? `Bruno lançou: ${novos[0]}` : novos.length ? `Bruno lançou ${novos.length} coisas` : 'Lastro atualizado', {
      body: novos.length > 1 ? novos.slice(0, 4).join('\n') + (novos.length > 4 ? `\n+ ${novos.length - 4}` : '') : `${d ? `${d.texto}. ` : ''}Toque para ver quanto dá para gastar.`,
      icon: 'icons/icon-192-v2.png',
      badge: 'icons/badge-96.png',
      tag: 'painel-atualizado',
      data: { atualizar: true },
    });
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const atualizar = !!e.notification.data?.atualizar;
  const semana = !!e.notification.data?.semana;
  e.waitUntil((async () => {
    const janelas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (semana) {
      if (janelas.length) { janelas[0].postMessage('semana'); return janelas[0].focus(); }
      return self.clients.openWindow('./?acao=semana');
    }
    if (janelas.length) {
      if (atualizar) janelas[0].postMessage('atualizar'); // app aberto: aplica o painel novo na hora
      return janelas[0].focus();
    }
    return self.clients.openWindow(atualizar ? './?atualizar=1' : './');
  })());
});
