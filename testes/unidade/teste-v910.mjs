// v9.10 — conector MCP: ligar (token + chave conferidos), ler, validar, gravar (commit cifrado), desligar.
// GitHub falso em memória; dados fictícios (nunca os da família).
import { rotaConector, servidorMcp } from '../../worker/mcp.js';
import { b64, cifrar, decifrar, derivarBruta, importarChave, novoSal } from '../../app/cofre.js';
let n = 0, f = 0; const ok = (nome, c, x = '') => { n++; if (!c) f++; console.log((c ? 'PASSA ' : 'FALHA ') + nome + (x ? ' — ' + x : '')); };

const sal = novoSal();
const bruta = await derivarBruta('senha-de-teste', sal, 1000);
const chave = await importarChave(bruta);
const cf = { periodo: '2026-11', ultimaAtualizacao: '2026-11-11', receitas: [{ id: 'r1', descricao: 'Salário', valor: 1000, dia: 15, status: 'pendente' }], despesasFixas: [], despesasVariaveis: [], atualizacoes: [], analises: [] };
const cart = { historico_mensal: { '2026-11': { status: 'em_andamento', patrimonio_parcial: 500, ativos: { renda_fixa: { x: 500 } } } }, target_allocation: { renda_fixa: 25 }, plano_aportes: [] };
const html = (id, d) => `<html><script type="application/json" id="${id}">${JSON.stringify(d)}</script></html>`;
const arquivos = {
  'app/data/painel.enc': JSON.stringify(await cifrar({ html: html('cashflow-data', cf) }, chave, sal, 1000)),
  'app/data/carteira.enc': JSON.stringify(await cifrar({ html: html('carteira-data', cart) }, chave, sal, 1000)),
  'docs/AGENTE-FINANCEIRO.md': 'nota interna\n▼ (copie daqui)\nPARTE DO CAIXA\n▲ (até aqui)\nfim',
  'app/projeto.txt': 'PARTE DO LASTRO\n',
};
const TOKEN_BOM = 'tok-bom', TOKEN_LEITURA = 'tok-leitura';
let commits = 0;
globalThis.fetch = async (url, op = {}) => {
  const u = new URL(url); const auth = op.headers?.Authorization;
  const resp = (b, s = 200) => new Response(typeof b === 'string' ? b : JSON.stringify(b), { status: s });
  if (![`Bearer ${TOKEN_BOM}`, `Bearer ${TOKEN_LEITURA}`].includes(auth)) return resp({ message: 'Bad credentials' }, 401);
  if (u.pathname === '/repos/fam/antigo') return resp({ full_name: 'fam/lastro', permissions: { push: true } }); // nome antigo: o GitHub redireciona
  const p = u.pathname.replace('/repos/fam/lastro', '');
  if (p === '') return resp({ full_name: 'fam/lastro', permissions: { push: auth === `Bearer ${TOKEN_BOM}` } });
  if (p.startsWith('/contents/')) return resp(arquivos[p.slice(10)] ?? '', arquivos[p.slice(10)] ? 200 : 404);
  if (p === '/git/ref/heads/main') return resp({ object: { sha: 'c' + commits } });
  if (p.startsWith('/git/commits/')) return resp({ tree: { sha: 't' } });
  if (p === '/git/trees') { const b = JSON.parse(op.body); for (const t of b.tree) arquivos[t.path] = t.content; return resp({ sha: 't2' }); }
  if (p === '/git/commits') return resp({ sha: 'c' + (commits + 1) });
  if (p === '/git/refs/heads/main') { commits++; return resp({}); }
  return resp({}, 404);
};
let guardado = null;
let rascunhos = {};
const armazem = { lerConector: async () => guardado, gravarConector: async c => { guardado = c; }, apagarConector: async () => { guardado = null; },
  gravarRascunho: async (a, x) => { rascunhos[a] = x; }, lerRascunhos: async () => ({ ...rascunhos }), apagarRascunho: async a => { delete rascunhos[a]; } };
const post = (url, corpo) => new Request(url, { method: 'POST', body: JSON.stringify(corpo), headers: { 'Content-Type': 'application/json' } });
const base = { repo: 'fam/lastro', branch: 'main', caminho: 'app/data/painel.enc' };

let erro = ''; try { await rotaConector('ligar', post('https://x/mcp/ligar', { ...base, token: TOKEN_LEITURA, chave: b64.de(bruta) }), {}, armazem); } catch (e) { erro = e.message; }
ok('token sem permissão de escrita não liga', /não pode publicar/.test(erro) && !guardado, erro);
erro = ''; try { await rotaConector('ligar', post('https://x/mcp/ligar', { ...base, token: TOKEN_BOM, chave: b64.de(crypto.getRandomValues(new Uint8Array(32))) }), {}, armazem); } catch (e) { erro = e.message; }
ok('chave errada não liga', /não abre o painel/.test(erro) && !guardado, erro);
const lig = await (await rotaConector('ligar', post('https://x/mcp/ligar', { ...base, token: TOKEN_BOM, chave: b64.de(bruta) }), {}, armazem)).json();
ok('liga e devolve o endereço secreto', lig.ligado && /^https:\/\/x\/mcp\/[\w-]{40,}$/.test(lig.url), lig.url);
const lig2 = await (await rotaConector('ligar', post('https://x/mcp/ligar', { ...base, token: TOKEN_BOM, chave: b64.de(bruta) }), {}, armazem)).json();
ok('ligar de novo mantém o mesmo endereço', lig2.url === lig.url);
const segredo = lig.url.split('/').pop();

const rpc = async (corpo, seg = segredo) => { const r = await servidorMcp(seg, post('https://x/mcp/' + seg, corpo), armazem); return { status: r.status, j: r.status === 200 ? await r.json() : null }; };
ok('endereço errado não responde', (await rpc({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, 'x'.repeat(43))).status === 404);
const ini = await rpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 't' } } });
ok('initialize com instruções', ini.j.result.serverInfo.name === 'lastro' && ini.j.result.protocolVersion === '2025-03-26' && /so_validar/.test(ini.j.result.instructions));
ok('notificação = 202', (await rpc({ jsonrpc: '2.0', method: 'notifications/initialized' })).status === 202);
const lista = await rpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
ok('6 ferramentas', lista.j.result.tools.map(t => t.name).join() === 'instrucoes,ler_resumo,ler_dados,formato_escrita,gravar,fechamento');
const ins = (await rpc({ jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'instrucoes', arguments: {} } })).j.result.content[0].text;
ok('instrucoes junta a parte do caixa (só entre ▼ e ▲) e a do Lastro', ins === 'PARTE DO CAIXA\n\n---\n\nPARTE DO LASTRO', JSON.stringify(ins));
const texto = r => JSON.parse(r.j.result.content[0].text);
const res = texto(await rpc({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'ler_resumo', arguments: {} } }));
ok('ler_resumo traz caixa e carteira', res.caixa.periodo === '2026-11' && res.caixa.receitas[0].valor === 1000 && res.carteira.patrimonio === 500);
const ld = texto(await rpc({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'ler_dados', arguments: { arquivo: 'carteira', campos: ['target_allocation'] } } }));
ok('ler_dados traz o campo', ld.target_allocation.renda_fixa === 25);
const val = texto(await rpc({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'gravar', arguments: { arquivo: 'carteira', campos: { target_allocation: { renda_fixa: 28 }, ativos: {} }, so_validar: true } } }));
ok('validar não grava e avisa o que ignora', val.valido && commits === 0 && val.ignorados.includes('ativos') && val.vai_mudar.target_allocation, JSON.stringify(val));
const g = texto(await rpc({ jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'gravar', arguments: { arquivo: 'carteira', campos: { target_allocation: { renda_fixa: 28 } }, resumo: 'meta alinhada', so_validar: false } } }));
const novo = await decifrar(JSON.parse(arquivos['app/data/carteira.enc']), chave);
const dadosNovos = JSON.parse(novo.html.match(/id="carteira-data">([\s\S]*?)<\/script>/)[1]);
ok('gravar faz um commit cifrado com a mesma chave e o mesmo sal', g.gravado && commits === 1 && dadosNovos.target_allocation.renda_fixa === 28 && dadosNovos.historico_mensal['2026-11'].patrimonio_parcial === 500 && JSON.parse(arquivos['app/data/carteira.enc']).kdf.sal === b64.de(sal));
const ga = texto(await rpc({ jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'gravar', arguments: { arquivo: 'caixa', campos: { analises: [{ data: '2026-11-11', titulo: 'Teste', texto: 'x' }] }, so_validar: false } } }));
const cfNovo = JSON.parse((await decifrar(JSON.parse(arquivos['app/data/painel.enc']), chave)).html.match(/id="cashflow-data">([\s\S]*?)<\/script>/)[1]);
ok('análise no caixa entra com o rastro "[app] Do Claude"', ga.gravado && cfNovo.analises.length === 1 && /\[app\] Do Claude: análises no caixa/.test(cfNovo.atualizacoes.at(-1).acao));
const proibido = await rpc({ jsonrpc: '2.0', id: 8, method: 'tools/call', params: { name: 'gravar', arguments: { arquivo: 'caixa', campos: { receitas: [] }, so_validar: true } } });
ok('campo proibido é recusado', proibido.j.result.isError && /nada que o Lastro saiba juntar/.test(proibido.j.result.content[0].text));
{ // v9.17: fechamento pelo conector vira rascunho; nada é publicado até o Bruno aplicar no app
  const antes = commits;
  const fech = args => rpc({ jsonrpc: '2.0', id: 40, method: 'tools/call', params: { name: 'fechamento', arguments: args } });
  const cxNovo = { ...cfNovo, periodo: '2026-12', mesesFechados: [{ periodo: '2026-11' }], caixaInicial: 900 };
  const v = texto(await fech({ arquivo: 'caixa', dados: cxNovo, so_validar: true }));
  ok('fechamento so_validar: válido, resumo e nada guardado', v.valido && v.vai_mudar.periodo.join() === '2026-11,2026-12' && !rascunhos.caixa, JSON.stringify(v));
  const gv = texto(await fech({ arquivo: 'caixa', dados: cxNovo, resumo: 'novembro fechado', so_validar: false }));
  const pub = JSON.parse(arquivos['app/data/painel.enc']).publicadoEm;
  const abre = rascunhos.caixa && await decifrar(rascunhos.caixa.envelope, chave);
  ok('fechamento grava o rascunho cifrado com a base publicada', gv.guardado && rascunhos.caixa.base === pub && abre.dados.periodo === '2026-12' && rascunhos.caixa.resumo === 'novembro fechado');
  const voltou = texto(await fech({ arquivo: 'caixa', dados: { ...cxNovo, periodo: '2026-10' }, so_validar: true }));
  ok('fechamento que volta o período é recusado', voltou.valido === false && voltou.erros.some(e => /voltou/.test(e)), JSON.stringify(voltou));
  const parte = texto(await fech({ arquivo: 'caixa', mudancas: { caixaInicial: 950 }, so_validar: false }));
  const abre2 = await decifrar(rascunhos.caixa.envelope, chave);
  ok('nova parte soma ao rascunho (substitui o guardado)', parte.guardado && abre2.dados.caixaInicial === 950 && abre2.dados.periodo === '2026-12' && rascunhos.caixa.base === pub);
  // v12.5: a versão que o Claude leu vai no rascunho (o app junta o que o Bruno lançar até aplicar) e não muda nas partes
  ok('o rascunho guarda a versão lida, a mesma em todas as partes', abre.base?.periodo === '2026-11' && abre2.base?.periodo === '2026-11' && abre2.base?.caixaInicial === abre.base?.caixaInicial, JSON.stringify(abre2.base || {}).slice(0, 120));
  const ctNovo = { ...cart, historico_mensal: { ...cart.historico_mensal, '2026-11': { status: 'fechado', patrimonio_total: 520 } } };
  texto(await fech({ arquivo: 'carteira', dados: ctNovo, so_validar: false }));
  const ldr = texto(await rpc({ jsonrpc: '2.0', id: 41, method: 'tools/call', params: { name: 'ler_dados', arguments: { arquivo: 'carteira', campos: ['historico_mensal'] } } }));
  ok('ler_dados da carteira usa o rascunho e avisa', ldr.historico_mensal['2026-11'].status === 'fechado' && /ainda não aplicado/.test(ldr.rascunho_do_fechamento || ''), JSON.stringify(ldr).slice(0, 200));
  ok('nenhum commit enquanto é rascunho', commits === antes);
  let e2 = ''; try { await rotaConector('rascunho', post('https://x/mcp/rascunho', { repo: 'fam/lastro', token: TOKEN_LEITURA, acao: 'ler' }), {}, armazem); } catch (e) { e2 = e.message; }
  ok('rascunho: token sem escrita não lê', /não pode publicar/.test(e2), e2);
  const lr = await (await rotaConector('rascunho', post('https://x/mcp/rascunho', { repo: 'fam/lastro', token: TOKEN_BOM, acao: 'ler' }), {}, armazem)).json();
  ok('rascunho: o app lê os dois', lr.rascunhos.caixa && lr.rascunhos.carteira && lr.rascunhos.caixa.envelope);
  await rotaConector('rascunho', post('https://x/mcp/rascunho', { repo: 'fam/lastro', token: TOKEN_BOM, acao: 'apagar', arquivo: 'carteira' }), {}, armazem);
  ok('rascunho: apagar tira só um', rascunhos.caixa && !rascunhos.carteira);
}
guardado.repo = 'fam/antigo'; // o repositório foi renomeado depois de ligar
const est = await (await rotaConector('estado', post('https://x/mcp/estado', { repo: 'fam/lastro', token: TOKEN_BOM }), {}, armazem)).json();
ok('repositório renomeado: continua ligado e guarda o nome novo', est.ligado && est.url === lig.url && guardado.repo === 'fam/lastro');
{
  const r = await rpc({ jsonrpc: '2.0', id: 77, method: 'tools/call', params: { name: 'gravar', arguments: { arquivo: 'carteira', so_validar: true, campos: { analise_mercado: { data_geral: new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }), ativos: [{ n: 'Tesouro X', urgencia: 'alta', d7: null, dm: null, acao: 'a' }] } } } } });
  ok('análise de mercado com ativo urgente sem variação é recusada', r.j.result.isError && /d7/.test(r.j.result.content[0].text), r.j.result.content[0].text);
}
{ // v9.15: trocar o endereço (link vazado)
  const lig3 = await (await rotaConector('ligar', post('https://x/mcp/ligar', { ...base, token: TOKEN_BOM, chave: b64.de(bruta), novoLink: true }), {}, armazem)).json();
  const seg3 = lig3.url.split('/').pop();
  const lista3 = { jsonrpc: '2.0', id: 3, method: 'tools/list' };
  ok('trocar o endereço: link novo funciona e o antigo para', lig3.url !== lig.url && (await rpc(lista3)).status === 404 && (await rpc(lista3, seg3)).status === 200);
}
erro = ''; try { await rotaConector('desligar', post('https://x/mcp/desligar', { repo: 'fam/lastro', token: TOKEN_LEITURA }), {}, armazem); } catch (e) { erro = e.message; }
ok('desligar exige o token de quem publica', guardado && /não pode publicar/.test(erro));
await rotaConector('desligar', post('https://x/mcp/desligar', { repo: 'fam/lastro', token: TOKEN_BOM }), {}, armazem);
ok('desligar apaga os rascunhos', !Object.keys(rascunhos).length);
ok('desligado: o endereço antigo para de responder', !guardado && (await rpc({ jsonrpc: '2.0', id: 9, method: 'tools/list' })).status === 404);
console.log(`${n - f}/${n}`); process.exit(f ? 1 : 0);
