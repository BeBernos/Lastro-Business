// Ideias e feedback e levar a configuração deste aparelho para outro (saíram do app.js na v12.3.2).
// Não importa nada do app.js: o que precisa de lá chega por configurarAparelho, chamado uma vez pelo app.js.
import { b64, cifrar, decifrar } from './cofre.js';
import { CABECALHO_FEEDBACK, CAMINHO_FEEDBACK, linhaFeedback, nomePrint } from './feedback.js';
import { $, abrirFolha, aviso, dataCurta, esc, fecharFolha, motivo } from './ui.js';
import { banco } from './banco.js';
import { DEMO } from './modo.js';
import { guardarLigacao } from './ligacoes.js';

let erroGithub, enviarGithubJuntos, estado, lerGithub, gravarGithub, pendente, publicar, renderizarApp, VERSAO_APP;
export function configurarAparelho(app) {
  ({ erroGithub, enviarGithubJuntos, estado, lerGithub, gravarGithub, pendente, publicar, renderizarApp, VERSAO_APP } = app);
}

// ---------- v8.6: ideias e feedback ----------
// O Bruno anota melhorias no app; vão para feedback/ideias.md no repositório (fora de app/: não fica no site), que o
// Claude lê antes de mexer no app (CLAUDE.md). Sem token (Rafael, computador sem configurar): desde a v11.17 vão cifradas
// com a chave da família para o Worker, que grava na mesma lista pelo conector (enviarPeloConector); sem o conector
// ligado, ficam no aparelho, com Compartilhar. O formato da lista está em feedback.js (o Worker usa o mesmo).
// v9.15: prints junto da ideia (pedido do Bruno, 07/11). Encolhe para JPEG de até 1280 px antes de guardar/enviar.
const MAX_PRINTS = 3;
async function encolherImagem(arquivo) {
  const img = await createImageBitmap(arquivo);
  const f = Math.min(1, 1280 / Math.max(img.width, img.height));
  const tela = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * f), height: Math.round(img.height * f) });
  tela.getContext('2d').drawImage(img, 0, 0, tela.width, tela.height);
  const blob = await new Promise(ok => tela.toBlob(ok, 'image/jpeg', 0.8));
  return b64.de(new Uint8Array(await blob.arrayBuffer()));
}
const semPrints = t => t.replace(/\s*!\[[^\]]*\]\([^)]*\)/g, ' 📷').trim();
async function lerListaFeedback(gh) {
  const url = `https://api.github.com/repos/${gh.repo}/contents/${CAMINHO_FEEDBACK}`;
  const cab = { Authorization: `Bearer ${gh.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  const atual = await fetch(`${url}?ref=${encodeURIComponent(gh.branch)}`, { headers: cab, cache: 'no-store' });
  if (!atual.ok && atual.status !== 404) throw erroGithub(atual);
  const j = atual.ok ? await atual.json() : null;
  return { url, cab, j, texto: j ? new TextDecoder().decode(b64.para(j.content.replace(/\s/g, ''))) : null };
}
// v9.5: só as que ainda estão abertas ("- [ ]"); as feitas o Claude marca [x] e saem da tela
function ideiasAbertas(md) {
  return (md || '').split('\n').filter(l => l.startsWith('- [ ] ')).map(l => l.slice(6).trim());
}
async function enviarFeedback(gh, entradas) {
  // os prints vão antes, num commit só; a lista (com os links) vai depois pelo caminho de sempre, que confere o sha
  const prints = entradas.flatMap(f => (f.imagens || []).map((base64, i) => {
    const nome = nomePrint(f.em, i);
    (f.links = f.links || [])[i] = nome;
    return { caminho: `feedback/${nome}`, base64 };
  }));
  if (prints.length) await enviarGithubJuntos(gh, prints, `Lastro: ${prints.length === 1 ? 'print' : `${prints.length} prints`} do feedback`);
  const { url, cab, j, texto: md } = await lerListaFeedback(gh);
  const antes = md ?? CABECALHO_FEEDBACK;
  const texto = `${antes.trimEnd()}\n\n${entradas.map(linhaFeedback).join('\n')}\n`;
  const corpo = { message: `Lastro: ${entradas.length === 1 ? 'ideia anotada' : `${entradas.length} ideias anotadas`} no app`, content: b64.de(new TextEncoder().encode(texto)), branch: gh.branch, sha: j?.sha };
  const resp = await fetch(url, { method: 'PUT', headers: cab, body: JSON.stringify(corpo) });
  if (!resp.ok) throw erroGithub(resp);
}
// v11.17 (A3): a ideia vai cifrada com a chave da família; o Worker só aceita o que ele consegue abrir com a chave do conector
async function enviarPeloConector(entradas) {
  const c = estado.cofre;
  const ideias = entradas.map(({ em, texto, tela, versao, imagens }) => ({ em, texto, tela, versao, imagens }));
  await pedirSemToken('ideia', { envelope: await cifrar({ ideias }, c.chave, b64.para(c.sal), c.iteracoes) });
}
// v11.18: rotas do Worker que não pedem o token do GitHub (a prova é a chave da família no envelope)
async function pedirSemToken(acao, corpo) {
  const r = await fetch(`mcp/${acao}`, { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || `o servidor respondeu ${r.status}`);
  return j;
}

// ---------- v11.18 (A3, parte 2): levar a configuração deste aparelho para outro ----------
// Publicação (token do GitHub), Itaú e Binance — e a ordem dos valores e da faixa do Hoje — vão cifrados com a chave da
// família para o Worker, sob um código de 6 números que vale 10 minutos e uma vez só. O outro aparelho, já aberto com a
// senha da família, digita o código, abre e guarda tudo como se tivesse sido configurado nele.
const LOCAIS_LEVAR = ['lastro-ordem-itau', 'lastro-conector'];
export async function abrirLevarAparelho() {
  const folha = abrirFolha(`<h2>Levar para outro aparelho</h2>
    <p class="meta">Para um aparelho seu que ainda não lança: leva a permissão de enviar (token do GitHub), o Itaú e a Binance, cifrados com a senha da família. É uma vez só; depois, o que você ligar num passa sozinho para o outro.</p>
    <div id="levarCorpo"><p class="meta">Preparando…</p></div>`);
  const corpo = folha.querySelector('#levarCorpo');
  try {
    const gh = await lerGithub().catch(() => null);
    const pacote = { github: gh?.token ? { repo: gh.repo, branch: gh.branch, caminho: gh.caminho, token: gh.token } : null,
      pluggy: await banco.ler('pluggy').catch(() => null), binance: await banco.ler('binance').catch(() => null), locais: {} };
    for (const k of LOCAIS_LEVAR) { try { const v = localStorage.getItem(k); if (v != null) pacote.locais[k] = v; } catch { /* sem armazenamento */ } }
    const itens = [pacote.github && 'publicação', pacote.pluggy && 'Itaú', pacote.binance && 'Binance'].filter(Boolean);
    if (!itens.length) throw new Error('este aparelho não tem publicação, Itaú nem Binance para levar');
    const c = estado.cofre;
    const { codigo } = await pedirSemToken('levar', { envelope: await cifrar(pacote, c.chave, b64.para(c.sal), c.iteracoes) });
    corpo.innerHTML = `<p class="codigo-levar num">${esc(codigo.replace(/(\d{3})(\d{3})/, '$1 $2'))}</p>
      <p class="meta">No outro aparelho: menu ⋮ → Configurações → <b>Trazer de outro aparelho</b> e digite este código. Vale 10 minutos e uma vez só. Vai junto: ${esc(itens.join(', '))}.</p>`;
  } catch (e) {
    corpo.innerHTML = `<p class="erro">Não deu: ${esc(motivo(e))}.</p>`;
  }
}
export function abrirTrazerAparelho() {
  const folha = abrirFolha(`<h2>Trazer de outro aparelho</h2>
    <p class="meta">No aparelho que já está configurado: menu ⋮ → Configurações → Levar para outro aparelho. Ele mostra um código de 6 números.</p>
    <form id="formTrazer"><label for="trazerCod">Código</label>
      <input class="campo num" id="trazerCod" inputmode="numeric" autocomplete="one-time-code" maxlength="7" required>
      <p class="erro" id="trazerErro"></p><button class="btn prim">Trazer</button></form>`);
  folha.querySelector('#formTrazer').onsubmit = async e => {
    e.preventDefault();
    const botao = e.currentTarget.querySelector('button'), erro = folha.querySelector('#trazerErro');
    const codigo = folha.querySelector('#trazerCod').value.replace(/\D/g, '');
    if (codigo.length !== 6) { erro.textContent = 'O código tem 6 números.'; return; }
    botao.disabled = true;
    erro.textContent = '';
    try {
      const { envelope } = await pedirSemToken('trazer', { codigo });
      let p;
      try { p = await decifrar(envelope, estado.cofre.chave); } catch { throw new Error('o código veio de um aparelho com outra senha da família'); }
      const feito = [];
      for (const [k, nome] of [['pluggy', 'Itaú'], ['binance', 'Binance']]) if (p[k]) { await guardarLigacao(k, await decifrar(p[k], estado.cofre.chave), p[k].publicadoEm); feito.push(nome); }
      if (p.github?.token) { await gravarGithub(p.github); feito.unshift('publicação'); }
      for (const [k, v] of Object.entries(p.locais || {})) { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } }
      fecharFolha();
      aviso({ titulo: 'Aparelho configurado', detalhe: `Veio: ${feito.join(', ') || 'nada novo'}.` }, { tom: 'ok' });
      renderizarApp(estado.aba, { remendo: true });
      if (p.github?.token && pendente()) publicar(); // v15.3: o que estava parado sai na hora
    } catch (err) {
      botao.disabled = false;
      erro.textContent = `Não deu: ${motivo(err)}.`;
    }
  };
}
export async function abrirFeedback() {
  const lista = (await banco.ler('feedback').catch(() => null)) || [];
  const r = $('resumo');
  const tela = r.querySelector('.abas .aba.on span')?.textContent || r.querySelector('.topo-oi b')?.textContent || '';
  const pendentes = lista.filter(f => !f.enviado);
  const folha = abrirFolha(`
    <h2>Ideias e feedback</h2>
    <p class="meta">${DEMO ? 'Na demonstração, fica neste aparelho.' : estado.github ? 'Vai para a lista que o Claude lê antes de cada versão nova do app.' : 'Vai para a lista que o Claude lê (pelo conector do Claude). Sem internet ou com o conector desligado, fica neste aparelho.'} Não escreva senhas nem números da conta.</p>
    <form id="formFb">
      <label for="fbTexto">O que melhorar?</label>
      <textarea class="campo area-nota" id="fbTexto" rows="4" maxlength="1500" placeholder="Ex.: na Agenda, queria ver o total da semana" required></textarea>
      <label for="fbImg">Prints (opcional, até ${MAX_PRINTS})</label>
      <input type="file" class="campo" id="fbImg" accept="image/*" multiple>
      <p class="nota" id="fbImgNota">${estado.github ? 'Vão para o repositório privado, junto da ideia.' : 'Vão junto da ideia, cifradas.'}</p>
      ${tela ? `<label class="marcar"><input type="checkbox" id="fbTela" checked><span>Sobre a tela que estava aberta<small>${esc(tela)}</small></span></label>` : ''}
      <p class="erro" id="fbErro"></p>
      <button class="btn prim" id="fbOk">${DEMO ? 'Guardar' : 'Enviar'}</button>
    </form>
    ${!estado.github && lista.length && navigator.share ? '<button type="button" class="btn" id="fbCompartilhar">Compartilhar as anotações</button>' : ''}
    ${!estado.github && lista.length ? `<p class="grupo">Anotadas neste celular</p>
    <ul class="historico-app">${lista.slice(-20).reverse().map(f => `<li><span>${esc(dataCurta(f.em))}</span><p>${esc(f.texto)}</p></li>`).join('')}</ul>` : ''}
    ${estado.github && pendentes.length ? `<p class="grupo">Ainda não ${pendentes.length === 1 ? 'enviada' : 'enviadas'}</p>
    <ul class="historico-app">${pendentes.map(f => `<li><span>${esc(dataCurta(f.em))}</span><p>${esc(f.texto)}</p></li>`).join('')}</ul>` : ''}
    ${estado.github ? '<div id="fbFila"><p class="meta">Buscando a lista…</p></div>' : ''}`);
  // com o token: a fila de verdade é a lista do GitHub; o que o Claude já fez ([x]) não aparece mais
  if (estado.github) {
    lerGithub().then(gh => gh && lerListaFeedback(gh)).then(r => {
      const abertas = r ? ideiasAbertas(r.texto) : [];
      const curto = t => (t.length > 160 ? `${t.slice(0, 157)}…` : t);
      const el = folha.querySelector('#fbFila');
      if (el) el.innerHTML = abertas.length ? `<p class="grupo">Na fila do Claude · ${abertas.length}</p><ul class="historico-app">${abertas.map(t => `<li><p>${esc(curto(semPrints(t)))}</p></li>`).join('')}</ul><p class="meta">As que já entraram numa versão saem desta lista sozinhas.</p>` : '<p class="meta">Nenhuma ideia na fila: tudo o que você anotou já entrou no app.</p>';
    }).catch(() => { const el = folha.querySelector('#fbFila'); if (el) el.innerHTML = ''; });
    // as já enviadas estão no GitHub: não precisam mais ficar no celular
    if (lista.some(f => f.enviado)) banco.gravar('feedback', pendentes).catch(() => {});
  }
  folha.querySelector('#fbCompartilhar')?.addEventListener('click', async () => {
    try {
      const files = lista.flatMap(f => (f.imagens || []).map((x, i) => new File([b64.para(x)], `print-${dataCurta(f.em).replace(/\//g, '-')}-${i + 1}.jpg`, { type: 'image/jpeg' })));
      const texto = lista.map(f => `• ${f.texto}${f.tela ? ` (${f.tela})` : ''}`).join('\n');
      await navigator.share({ title: 'Ideias para o Lastro', text: texto, ...(files.length && navigator.canShare?.({ files }) ? { files } : {}) });
      await banco.gravar('feedback', []);
      fecharFolha();
      aviso('Anotações compartilhadas: saíram deste celular.', { tom: 'ok' });
    } catch { /* cancelou: ficam */ }
  });
  folha.querySelector('#formFb').onsubmit = async e => {
    e.preventDefault();
    const texto = folha.querySelector('#fbTexto').value.trim();
    const erro = folha.querySelector('#fbErro');
    if (!texto) return;
    const botao = folha.querySelector('#fbOk');
    botao.disabled = true;
    let imagens = [];
    try {
      imagens = await Promise.all([...(folha.querySelector('#fbImg')?.files || [])].slice(0, MAX_PRINTS).map(encolherImagem));
    } catch {
      botao.disabled = false;
      erro.textContent = 'Não consegui ler uma das imagens. Tente um print (PNG ou JPEG).';
      return;
    }
    const nova = { em: new Date().toISOString(), texto, tela: folha.querySelector('#fbTela')?.checked ? tela : null, versao: VERSAO_APP, enviado: false, ...(imagens.length ? { imagens } : {}) };
    const todas = [...lista, nova];
    await banco.gravar('feedback', todas);
    if (!estado.github || DEMO) {
      // v11.17 (A3): sem token, vai cifrada pelo Worker (o conector grava na lista); sem conector ou sem internet, fica aqui
      if (!DEMO && estado.cofre?.chave) {
        const aEnviar = todas.filter(f => !f.enviado);
        try {
          await enviarPeloConector(aEnviar);
          await banco.gravar('feedback', todas.filter(f => !aEnviar.includes(f)));
          fecharFolha();
          return aviso({ titulo: aEnviar.length === 1 ? 'Ideia enviada' : `${aEnviar.length} ideias enviadas`, detalhe: 'Está na lista do Claude para a próxima versão.' }, { tom: 'ok' });
        } catch { /* fica guardada neste aparelho, como antes */ }
      }
      fecharFolha();
      return aviso({ titulo: 'Ideia guardada neste aparelho', detalhe: DEMO ? 'Na demonstração, nada sai do aparelho.' : 'Menu ⋮ → Ideias e feedback → Compartilhar para mandar ao Bruno.' }, { tom: 'ok' });
    }
    const aEnviar = todas.filter(f => !f.enviado);
    try {
      const gh = await lerGithub();
      if (!gh) throw new Error('falta configurar a publicação (menu → Configurações)');
      await enviarFeedback(gh, aEnviar);
      aEnviar.forEach(f => { f.enviado = true; });
      await banco.gravar('feedback', todas);
      fecharFolha();
      aviso({ titulo: aEnviar.length === 1 ? 'Ideia enviada' : `${aEnviar.length} ideias enviadas`, detalhe: 'Está na lista do Claude para a próxima versão.' }, { tom: 'ok' });
    } catch (err) {
      botao.disabled = false;
      erro.textContent = `Guardada neste celular, mas não enviou: ${motivo(err)}. Ela vai junto na próxima vez.`;
    }
  };
}

