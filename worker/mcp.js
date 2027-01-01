// v9.10 — Conector MCP do Lastro (decisão do Bruno, 11/11/2026): o Claude (claude.ai) lê caixa e carteira e grava o que
// hoje vai pela "resposta pequena" (plano, análises, fichas, estratégia, orçamentos…), sem baixar nem anexar arquivo.
//
// Custo aceito pelo Bruno: para isso a chave da família fica guardada aqui (Durable Object), junto com o token do
// GitHub do celular dele. Antes o servidor nunca via dado financeiro. Proteções:
// - o endereço do conector tem um segredo aleatório (/mcp/<segredo>); quem não tem o link não lê nada;
// - ligar, ver, desligar e as ligações dos aparelhos (GitHub, Itaú, Binance) exigem o token do GitHub com permissão de escrita no repositório (só o celular do Bruno);
// - "Desligar o Claude" no app apaga chave, token e segredo daqui na hora (o link antigo para de funcionar);
// - o Claude só grava os campos de CAMPOS_PARCIAIS (nunca valores, posições ou o mês) e só depois de validar.
// Os dados são lidos do GitHub (a versão mais nova, mesmo antes de o Cloudflare montar o site) e gravados lá cifrados,
// do mesmo jeito que o celular publica: os aparelhos recebem pelo caminho de sempre (push → buscar → decifrar).

import { b64, cifrar, decifrar, importarChave, salDo } from '../app/cofre.js';
import { aConfirmar, contaDaCompra, financiado } from '../app/imovel.js';
import { anoDoIR, contaDoIR, faltasDoIR } from '../app/ir.js';
import { CAMPOS_PARCIAIS, NOME_CAMPO, aplicarMudancas, conferirFechamento, juntarParcial, conferirGravacaoCarteira, errosNovos, textoRecusa } from '../app/parcial.js';
import { anotar } from '../app/lancamentos.js';
import { acertarCaixa, deOutros, metasDoCartao } from '../app/cartao.js';
import { seguirLista } from '../app/fatura.js';
import { aplicarDados, extrairDados } from '../app/painel.js';
import { aplicarCarteira, extrairCarteira } from '../app/carteira.js';
import { CABECALHO_FEEDBACK, CAMINHO_FEEDBACK, linhaFeedback, nomePrint } from '../app/feedback.js';

const VERSAO = '15.7.1'; // a do app: sobe junto (o rodar.mjs confere)
const TITULO_COMMIT = 'Lastro: dados atualizados pelo conector'; // neutro: o título não é cifrado (v13.0)
const ARQ = { caixa: { ler: html => acertarCaixa(extrairDados(html)), gravar: (_, d) => aplicarDados(d) }, carteira: { ler: extrairCarteira, gravar: aplicarCarteira } };
const json = (dados, status = 200) => new Response(JSON.stringify(dados), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const hojeBR = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const caminhoDe = (cfg, qual) => (qual === 'historico' ? 'arquivo/historico.enc' : qual === 'caixa' ? cfg.caminho : cfg.caminho.replace(/[^/]*$/, 'carteira.enc'));

// ---------- GitHub ----------
const gh = (cfg, token = cfg.token) => async (caminho, op = {}) => {
  const r = await fetch(`https://api.github.com/repos/${cfg.repo}${caminho}`, {
    ...op,
    headers: { Authorization: `Bearer ${token}`, Accept: op.raw ? 'application/vnd.github.raw' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'lastro-mcp', ...(op.body ? { 'Content-Type': 'application/json' } : {}) },
  });
  if (!r.ok) {
    const e = new Error(r.status === 401 ? 'o token do GitHub guardado no conector venceu ou foi trocado — no app: menu → Claude direto → Ligar de novo' : `GitHub respondeu ${r.status}`);
    e.status = r.status;
    throw e;
  }
  if (op.validade) return { dados: await r.json(), vence: r.headers.get('github-authentication-token-expiration') };
  return op.raw ? r.text() : r.json();
};

// O token tem de poder escrever no repositório do app: é o que separa o celular do Bruno de qualquer outra pessoa.
// v12.6: devolve também a validade (o GitHub manda num cabeçalho que o navegador não consegue ler; o app pergunta aqui)
async function conferirToken({ repo, token }) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo || '') || !token) throw new Error('faltam o repositório ou o token');
  let r, vence;
  try {
    ({ dados: r, vence } = await gh({ repo }, token)('', { validade: true }));
  } catch (e) {
    if (e.status === 401) throw new Error('o token do GitHub do app venceu ou está errado: troque em menu → Configurações → Token do GitHub');
    throw e;
  }
  if (!r?.permissions?.push) throw new Error('este token não pode publicar no repositório do Lastro');
  return { nome: String(r.full_name || repo).toLowerCase(), vence: /^\d{4}-\d{2}-\d{2}/.test(vence || '') ? vence.slice(0, 10) : null }; // nome atual (o GitHub redireciona nomes antigos)
}

async function lerEnvelope(cfg, qual) {
  return JSON.parse(await gh(cfg)(`/contents/${caminhoDe(cfg, qual)}?ref=${encodeURIComponent(cfg.branch)}`, { raw: true }));
}

async function abrir(cfg, qual) {
  const envelope = await lerEnvelope(cfg, qual);
  const chave = await importarChave(b64.para(cfg.chave));
  const conteudo = await decifrar(envelope, chave);
  return { envelope, conteudo, chave, dados: qual === 'historico' ? conteudo : ARQ[qual].ler(conteudo.html || '') };
}

// Um commit só com o arquivo novo (mesmo caminho do celular: ref → árvore → commit → ref), refeito uma vez se outro
// envio entrar no meio
async function publicar(cfg, arquivos, mensagem) {
  const api = gh(cfg);
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    const ref = await api(`/git/ref/heads/${encodeURIComponent(cfg.branch)}`);
    const pai = ref.object.sha;
    const base = await api(`/git/commits/${pai}`);
    // v11.17: arquivos pode ser uma função do commit de base (a lista de ideias é lida dele); blob = já enviado (print)
    const lista = typeof arquivos === 'function' ? await arquivos(pai) : arquivos;
    const arvore = await api('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: base.tree.sha, tree: lista.map(a => ({ path: a.caminho, mode: '100644', type: 'blob', ...(a.blob ? { sha: a.blob } : { content: a.texto ?? JSON.stringify(a.envelope) }) })) }) });
    const commit = await api('/git/commits', { method: 'POST', body: JSON.stringify({ message: mensagem, tree: arvore.sha, parents: [pai] }) });
    try {
      await api(`/git/refs/heads/${encodeURIComponent(cfg.branch)}`, { method: 'PATCH', body: JSON.stringify({ sha: commit.sha, force: false }) });
      return commit.sha;
    } catch (e) {
      if (e.status !== 422 || tentativa) throw e;
    }
  }
}

// ---------- v11.17 (A3): ideias de qualquer aparelho ----------
// Quem não tem o token do GitHub manda as ideias cifradas com a chave da família; abrir com a chave do conector é a prova
// de que vêm da família. Vão para feedback/ideias.md (e os prints para feedback/imagens/) num commit só.
const erroComStatus = (msg, status) => Object.assign(new Error(msg), { status });
async function abrirDaFamilia(cfg, envelope, oque) {
  if (!cfg) throw erroComStatus('o conector do Claude está desligado', 409);
  try {
    return await decifrar(envelope, await importarChave(b64.para(cfg.chave)));
  } catch {
    throw erroComStatus(`${oque} não veio com a chave da família`, 403);
  }
}
// v11.18 (A3, parte 2): levar a configuração (cifrada) para outro aparelho por um código; o Worker não a lê, só confere
// que abre com a chave da família (assim ninguém de fora enche o armazém)
export async function semToken(acao, cfg, corpo, armazem) {
  if (acao === 'ideia') return anotarIdeias(cfg, corpo.envelope);
  if (acao === 'levar') {
    if (JSON.stringify(corpo.envelope || '').length > 100000) throw erroComStatus('configuração grande demais', 413);
    await abrirDaFamilia(cfg, corpo.envelope, 'esta configuração');
    return { codigo: await armazem.guardarLevar(corpo.envelope) };
  }
  if (!/^\d{6}$/.test(String(corpo.codigo || ''))) throw erroComStatus('o código tem 6 números', 400);
  const envelope = await armazem.tomarLevar(String(corpo.codigo));
  if (!envelope) throw erroComStatus('código não encontrado ou vencido — gere outro no aparelho configurado', 404);
  return { envelope };
}
export async function anotarIdeias(cfg, envelope) {
  const conteudo = await abrirDaFamilia(cfg, envelope, 'esta ideia');
  const ideias = (conteudo?.ideias || []).filter(x => typeof x?.texto === 'string' && x.texto.trim()).slice(0, 20)
    .map(x => ({ em: String(x.em || new Date().toISOString()), texto: x.texto.slice(0, 1500), tela: x.tela ? String(x.tela).slice(0, 120) : null, versao: String(x.versao || '?').slice(0, 20), imagens: (x.imagens || []).slice(0, 3) }));
  if (!ideias.length) throw erroComStatus('nenhuma ideia para anotar', 400);
  const api = gh(cfg);
  const prints = [];
  for (const x of ideias) {
    x.links = [];
    for (const [i, base64] of x.imagens.entries()) {
      const b = await api('/git/blobs', { method: 'POST', body: JSON.stringify({ content: String(base64), encoding: 'base64' }) });
      const nome = nomePrint(x.em, i);
      x.links.push(nome);
      prints.push({ caminho: `feedback/${nome}`, blob: b.sha });
    }
  }
  await publicar(cfg, async pai => {
    let md = CABECALHO_FEEDBACK;
    try { md = await api(`/contents/${CAMINHO_FEEDBACK}?ref=${pai}`, { raw: true }); } catch (e) { if (e.status !== 404) throw e; }
    return [...prints, { caminho: CAMINHO_FEEDBACK, texto: `${md.trimEnd()}\n\n${ideias.map(linhaFeedback).join('\n')}\n` }];
  }, `Lastro: ${ideias.length === 1 ? 'ideia anotada' : `${ideias.length} ideias anotadas`} no app (sem token)`);
  return { ok: true, anotadas: ideias.length };
}

// ---------- ligar / ver / desligar (chamadas do app, com o token do GitHub) ----------
export async function rotaConector(acao, request, env, armazem) {
  const corpo = await request.json().catch(() => ({}));
  const origem = new URL(request.url).origin;
  const guardado = await armazem.lerConector();
  if (acao === 'ligar') {
    const cfg = { repo: corpo.repo, branch: corpo.branch || 'main', caminho: corpo.caminho || 'app/data/painel.enc', token: corpo.token, chave: corpo.chave };
    if (!/^app\/data\/[\w.-]+\.enc$/.test(cfg.caminho)) throw new Error('caminho do painel inesperado');
    await conferirToken(cfg);
    try {
      await abrir(cfg, 'caixa'); // a chave tem de abrir o painel publicado
    } catch (e) {
      if (e.status) throw e;
      throw new Error('a chave mandada pelo app não abre o painel publicado');
    }
    // religar (token novo) mantém o mesmo endereço: o conector no claude.ai continua funcionando;
    // v9.15: "novoLink" sorteia outro (o antigo para de funcionar na hora — para quando o link vazou)
    cfg.segredo = (!corpo.novoLink && guardado?.segredo) || b64url(crypto.getRandomValues(new Uint8Array(32)));
    cfg.em = new Date().toISOString();
    await armazem.gravarConector(cfg);
    return json({ ligado: true, url: `${origem}/mcp/${cfg.segredo}`, em: cfg.em });
  }
  if (['ideia', 'levar', 'trazer'].includes(acao)) { // v11.17–18: sem token — a prova é a chave da família no envelope
    try {
      return json(await semToken(acao, guardado, corpo, armazem));
    } catch (e) {
      return json({ erro: String(e.message || e) }, e.status && e.status < 500 ? e.status : 502);
    }
  }
  const { nome, vence } = await conferirToken({ repo: corpo.repo, token: corpo.token });
  if (guardado && nome !== guardado.repo.toLowerCase()) {
    if (nome !== (await conferirToken({ repo: guardado.repo, token: corpo.token })).nome) throw new Error('o conector está ligado a outro repositório');
    await armazem.gravarConector({ ...guardado, repo: corpo.repo }); // mesmo repositório, renomeado
  }
  if (acao === 'estado') return json({ ...(guardado ? { ligado: true, url: `${origem}/mcp/${guardado.segredo}`, em: guardado.em } : { ligado: false }), tokenVence: vence });
  if (acao === 'rascunho') {
    if (corpo.acao === 'apagar') {
      if (!ARQ[corpo.arquivo]) throw new Error('arquivo tem de ser "caixa" ou "carteira"');
      await armazem.apagarRascunho(corpo.arquivo);
      return json({ ok: true });
    }
    return json({ rascunhos: guardado ? await armazem.lerRascunhos() : {} });
  }
  // v15.3: só com o token que escreve no repositório (conferido acima) e com o conector ligado, que diz qual é o repositório
  if (acao === 'ligacoes') {
    if (!guardado) throw new Error('o conector do Claude está desligado');
    if (!corpo.envelope) return json({ envelope: await armazem.lerLigacoes() });
    if (JSON.stringify(corpo.envelope).length > 100000) throw new Error('configuração grande demais');
    await abrirDaFamilia(guardado, corpo.envelope, 'esta configuração');
    await armazem.gravarLigacoes(corpo.envelope);
    return json({ ok: true });
  }
  if (acao === 'desligar') {
    await armazem.apagarConector();
    for (const a of Object.keys(ARQ)) await armazem.apagarRascunho(a);
    return json({ ligado: false });
  }
  return json({ erro: 'ação desconhecida' }, 404);
}

// ---------- o servidor MCP (Streamable HTTP, sem sessão; respostas em JSON) ----------
const INSTRUCOES = `Este conector é o Lastro, o app de finanças da família do Bruno (caixa do mês no Itaú + carteira de investimentos).
No começo de toda conversa do Projeto "Vida financeira", chame instrucoes e siga o texto que ela devolve (é a versão mais nova das instruções).
Use-o no lugar dos arquivos anexados: nos modos PLANO, PESQUISA e na análise do dia, leia por aqui e grave por aqui.
1. ler_resumo dá o mês, as contas, a fatura, o patrimônio e o plano; ler_dados traz campos inteiros (caixa ou carteira).
2. formato_escrita diz o que dá para gravar e como.
3. gravar com so_validar=true; mostre ao Bruno o que vai mudar e só grave (so_validar=false) depois do "pode gravar" dele.
4. O mês quem fecha e abre é o app, no dia 1 (ou no último dia do mês, se o Bruno tocar em Fechar no Hoje): você só revisa o último mês fechado quando ele pedir. Todo ajuste que gravar não aceita (valor, data ou status de uma conta, conta nova ou tirada, posição de um ativo, correção de um mês fechado) vai pela ferramenta fechamento, com mudancas só no que muda: fica como rascunho até o Bruno tocar em Aplicar no app. Nunca peça para ele mudar à mão no app o que você pode deixar pronto assim.
5. O Bruno não precisa dizer o modo (CAIXA, CARTEIRA, PLANO, PESQUISA): descubra pelo que ele pede e siga as regras daquele modo.
6. Toda análise da carteira é 360 (regra do Bruno): cenário do dia pesquisado na internet (Copom/Selic, Fed, fiscal, IPCA, dólar, juros futuros, Ibovespa, IFIX, bolsas lá fora, ouro, cripto), como a carteira foi, cada ativo linha por linha (foi bem ou mal e por quê), o efeito no plano, o que fazer (sempre com onde pôr a sobra do mês, ou de onde resgatar, olhando o caixa do ler_resumo) e o veredito final (promissor, cautela ou ruim: a carteira está indo bem ou não). Vai no campo analise_mercado (formato_escrita mostra o formato); faltou algo, gravar e fechamento recusam e dizem o que falta.`;

const FERRAMENTAS = [
  {
    name: 'instrucoes',
    description: 'As instruções completas e atualizadas do Projeto "Vida financeira" (modos CAIXA, CARTEIRA, PLANO e PESQUISA). Chame no começo de toda conversa do Projeto e siga o texto.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'ler_resumo',
    description: 'Resumo do Lastro de hoje: mês do caixa, entradas, contas, fatura do cartão por categoria, patrimônio por ativo, plano de ação, plano de aportes, pendências e a lista dos campos que ler_dados traz inteiros.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'ler_dados',
    description: 'Campos inteiros do JSON do caixa (cashflow-data) ou da carteira (carteira-data). Sem "campos", lista os campos que existem e o tamanho de cada um. arquivo "historico" = as mudanças dos meses já fechados, guardadas à parte: "campos" são os meses (ex.: ["2026-10"]).',
    inputSchema: { type: 'object', properties: { arquivo: { type: 'string', enum: ['caixa', 'carteira', 'historico'] }, campos: { type: 'array', items: { type: 'string' } } }, required: ['arquivo'] },
  },
  {
    name: 'formato_escrita',
    description: 'O que o Claude pode gravar no Lastro por este conector (campos do caixa e da carteira) e as regras de cada um.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'gravar',
    description: 'Grava no Lastro só os campos permitidos (ver formato_escrita). Use so_validar=true primeiro, mostre ao Bruno o resultado e grave com so_validar=false só depois que ele confirmar. Chega nos celulares em 1 a 5 minutos.',
    inputSchema: {
      type: 'object',
      properties: {
        arquivo: { type: 'string', enum: ['caixa', 'carteira'] },
        campos: { type: 'object', description: 'Campo → valor novo (lista ou objeto inteiro, como no painel).' },
        resumo: { type: 'string', description: 'Uma linha para o histórico do app (ex.: "plano de dezembro revisto").' },
        so_validar: { type: 'boolean' },
      },
      required: ['arquivo', 'campos', 'so_validar'],
    },
  },
  {
    name: 'fechamento',
    description: 'Ajuste que gravar não aceita (valor, data ou status de conta, posição, correção de um mês fechado): grava como RASCUNHO — nada vai para a família até o Bruno tocar em Aplicar no app. O JSON do caixa é grande: mande só o que muda (mudancas e acrescentar, em quantas chamadas precisar; cada uma soma ao rascunho) ou o JSON inteiro em dados. Use so_validar=true primeiro, mostre o resumo ao Bruno e grave com so_validar=false depois do "pode gravar". O conector recusa o que perde meses, volta o período ou apaga campos do Lastro.',
    inputSchema: {
      type: 'object',
      properties: {
        arquivo: { type: 'string', enum: ['caixa', 'carteira'] },
        dados: { description: 'O JSON inteiro (objeto ou texto), como no painel. Troca o rascunho todo.' },
        mudancas: { type: 'object', description: 'Caminho → valor novo, com "/" entre as partes (ex.: {"receitas": [...], "historico_mensal/2026-12/resultado_mercado": 120.5}). Não troque periodo: o mês vira no app.' },
        acrescentar: { type: 'object', description: 'Caminho de uma lista → itens a somar no fim (ex.: {"pendencias": ["..."]}).' },
        resumo: { type: 'string', description: 'Uma linha para o Bruno ver no app: o que muda (ex.: "IR 7/8 passa para 20/12").' },
        so_validar: { type: 'boolean' },
      },
      required: ['arquivo', 'so_validar'],
    },
  },
];

const tamanho = v => { const n = JSON.stringify(v ?? null).length; return n > 1024 ? `${Math.round(n / 1024)} KB` : `${n} B`; };
const soma = l => Math.round((l || []).reduce((s, x) => s + (Number(x?.valor) || 0), 0) * 100) / 100;

function resumoCaixa(d, cart) {
  const linha = x => ({ descricao: x.descricao, valor: x.valor, dia: x.dia, status: x.status });
  const itau = (d.despesasVariaveis || []).find(x => x.id === 'var-itau');
  return {
    periodo: d.periodo, ultimaAtualizacao: d.ultimaAtualizacao, caixaInicial: d.caixaInicial,
    receitas: (d.receitas || []).map(linha), despesasFixas: (d.despesasFixas || []).map(linha),
    despesasVariaveis: (d.despesasVariaveis || []).filter(x => x.id !== 'var-itau').map(linha),
    obrigacoesCaixa: (d.obrigacoesCaixa || []).map(linha), resgates: (d.resgates || []).map(linha), ajustesCaixa: (d.ajustesCaixa || []).map(linha),
    cartao: itau && { total: itau.valor, total_e_a_soma_de: 'lançamentos, parcelas e recorrentes (mude a lista; o total acompanha)', meta_do_mes: metasDoCartao(d)[0], de_outras_pessoas: deOutros(d).map(x => `${x.pessoa}: ${x.descricao} R$ ${x.valor}`), composicao: itau.composicao, categorias: itau.categorias, parcelamentos: (itau.parcelamentos || []).map(p => `${p.item} (${p.atual})`), recorrentes: (itau.assinaturas || []).map(a => `${a.nome} R$ ${a.valor} dia ${a.dia}${a.valorNoMes ? ` (R$ ${a.valorNoMes.valor} em ${a.valorNoMes.mes})` : ''}${a.foraDoMes ? ' (fora deste mês)' : ''}`) },
    totais: { receitas: soma(d.receitas), despesasFixas: soma(d.despesasFixas) },
    patrimonio: d.patrimonio, pendencias: d.pendencias, orcamentos: d.orcamentos, valoresConhecidos: d.valoresConhecidos, cartaoFechaDia: d.cartaoFechaDia, ...(d.imovel ? { imovel: resumoImovel(d.imovel) } : {}), imposto_de_renda: resumoIR(d, cart),
  };
}
// v15.7: a conta do Imposto de Renda, feita pelo app (ir.js)
function resumoIR(d, cart) {
  const hoje = hojeBR(), c = contaDoIR(d, cart, anoDoIR(hoje), hoje);
  return { ano_do_dinheiro: c.ano, resultado: c.resultado, resultado_quer_dizer: 'positivo = a pagar; negativo = a receber', melhor: c.melhor, renda: c.renda, deducoes: c.deducoes, imposto: c.devido, ja_descontado: c.retido, meses_sem_holerite: c.meses.filter(m => m.origem !== 'holerite').length, entregue: c.entregue,
    falta: faltasDoIR(c, d, cart, hoje).map(f => `${f.titulo}: ${f.porque}`) };
}
// v15.6: a conta da compra do imóvel, feita pelo app (imovel.js). O já guardado mora na carteira e fica de fora daqui
function resumoImovel(im) {
  const hoje = hojeBR(), f = financiado(im, hoje), c = f ? null : contaDaCompra(im, { hoje });
  return { nome: im.nome, chaves: im.chaves, na_projecao: !!im.naProjecao, a_confirmar: aConfirmar(im, hoje).map(x => x.titulo),
    ...(f ? { saldo_no_banco: f.saldo, parcela: f.parcela, quita: f.quita } : { deve_nas_chaves: c.saldo.chaves, fgts_nas_chaves: c.fgts, financiar: c.financiar, limitado_por: c.limite, entrada_que_falta: c.falta, itbi: c.itbi, precisa_ter_em_dinheiro: c.precisaTer, primeira_parcela: c.sim?.primeira, banco: c.banco?.nome }) };
}
function resumoCarteira(c) {
  const meses = Object.keys(c.historico_mensal || {}).sort();
  const atual = c.historico_mensal?.[meses.at(-1)] || {};
  return {
    mes: meses.at(-1), status: atual.status, atualizado_em: atual.atualizado_em, patrimonio: atual.patrimonio_parcial ?? atual.patrimonio_total,
    ativos: atual.ativos, ouro_detalhe: atual.ativos_ouro_detalhe, fluxos_do_mes: atual.fluxos, dividendos_do_mes: atual.dividendos_detalhe,
    target_allocation: c.target_allocation, estrategia_alvos: c.estrategia?.alvos, prioridade_aporte: c.estrategia?.prioridade_aporte,
    meta_dolarizacao: c.meta_dolarizacao, plano_aportes: c.plano_aportes,
    plano_acao: c.plano_acao && { atualizado_em: c.plano_acao.atualizado_em, passos: (c.plano_acao.passos || []).map(p => ({ n: p.n, titulo: p.titulo, status: p.status, quando: p.quando, valor: p.valor, ativo: p.valor_ref })) },
    analise_mercado_de: c.analise_mercado?.data_geral, meses_no_historico: meses,
  };
}

const REGRAS = {
  imovel: 'Objeto da compra do imóvel: mande só os campos que mudam (os outros ficam; null tira um campo). Listas (bancos, custos, obra, pagamentos) são trocadas inteiras: leia antes e mande todas as linhas, cada uma com id. Dinheiro em R$, taxas em % ao ano, meses AAAA-MM, dias AAAA-MM-DD. nome, tipo, preco, avaliacao, compradoEm, chaves, mudanca; saldo {valor, em, estimado} = o que deve à construtora; indice {nome, aoAno}; parcelaObra {valor, ate, daConta}; fgts {valor, em}; renda (bruta por mês), comprometer (% da renda na parcela); bancos [{id, nome, taxa, sistema "sac"|"price", prazo em meses, cota em %, maximo}] e banco = o id do que está na conta; tr; seguros {mip e dfi em % ao mês, tarifa}; itbi {pct, reduzido e teto, ou valor da guia}; custos [{id, nome, valor}] (registro com id "registro"); obra [{id, nome, valor, antes, mes}]; condominio por mês, iptu por ano; saem = ids das despesasFixas que param depois da mudança; fundo = chaves dos ativos da carteira guardados para isto; pagamentos [{id, data, valor, tipo, juros, comprovante, nota}] com tipo entrada, obra, fgts, banco, amortizacao, itbi, registro, corretagem, reforma ou outro; financiamento {banco, valor, taxa, sistema, prazo, primeira, saldo {valor, em}} só depois de assinado. naProjecao é do Bruno: não mande. Número sem fonte é estimativa: diga isso a ele e use saldo.estimado. Em pagamentos, quemPaga = o nome de quem pagou no lugar do Bruno (vira doação no Imposto de Renda).',
  ir: 'Objeto do Imposto de Renda: mande só o que entra ou muda. As listas juntam pelo id (mande só as linhas novas ou mudadas, inteiras; {id, tirar: true} tira uma); nos objetos, null tira o campo. O ano é sempre o do dinheiro, não o da entrega. Valores em R$, meses AAAA-MM, dias AAAA-MM-DD, códigos em texto ("07"). empresa {nome, cnpj}; dependentes [{id, nome, codigo ("11" cônjuge ou companheiro(a), "21" filho, "22" universitário, "31" pais, "99" outro), nascimento}]; holerites [{id, mes em que caiu na conta, tipo "mensal"|"ferias"|"13"|"ppr", bruto, inss, irrf}]: no "13" e na "ppr", o total do ano; no mensal, sem a PPR e o 13º; pagamentos [{id, data, codigo da ficha Pagamentos ("21" clínica, "10" médico, "11" dentista, "12" psicólogo, "13" fisioterapeuta, "14" terapeuta, "09" fonoaudiólogo, "26" plano de saúde, "01" escola, "36" PGBL, "70" aluguel, "72" corretor, "99" outro), nome, doc (CPF ou CNPJ), quem (id do dependente; sem ele, o titular), valor, reembolso, comprovante}]; informes {"2026": {renda, inss, irrf, decimo, ppr}} = o informe da empresa, que vale mais que os holerites (decimo e ppr já líquidos); bens [{id, grupo, codigo, nome, cnpj, texto, valores {"2025": x, "2026": y} em 31/12, ignorar}]: para um ativo da carteira use a chave dele como id (ex.: "hglg11") e para o imóvel "imovel"; rendimentos [{id, ano, ficha "isento"|"exclusivo"|"tributavel"|"exterior", codigo, nome, cnpj, descricao, valor, imposto, de}]: de = "div-<ativo>" troca os dividendos que o app somou pelo total do informe; vendas [{id, data, ativo, tipo "etf"|"fii"|"acao", valor, custo, irrf, de}]; darfs {"2026-05": "dia em que pagou"}; entregues {"2026": "dia"} só se o Bruno disser que entregou. Só grave número que está num papel (holerite, informe, recibo): nunca estime aqui, o app já estima o que falta. Nunca grave CPF da família.',
  rentabilidade_banco: 'Objeto {modalidade:"ajustada", fonte, atualizado_em:"AAAA-MM-DD", meses:[{mes:"AAAA-MM", carteira_pct, cdi_pct}], acumulado:{de, ate, carteira_pct, cdi_pct, pct_do_cdi, rendimento}}. Dos prints da tela Rentabilidade do app do Itaú (modalidade ajustada). Os % são do MÊS (não acumulados), em pontos (3,89% = 3.89). Mês novo soma, mês repetido troca: dá para mandar o histórico em partes.',
  analises: 'Lista [{data:"AAAA-MM-DD", tipo, titulo, texto, acao}]. Soma às que já existem; mesmo título troca a antiga. O app mostra só as da data mais nova: conselho que caiu, regrave com o mesmo título e resolvida:true.',
  plano_acao: 'Objeto {atualizado_em, concluidos, total, passos:[{n, titulo, status:"pendente"|"CONCLUIDO"|"CANCELADO", quando:"AAAA-MM-DD", valor, valor_ref, nota}], anteriores}. Troca o plano inteiro; mantenha os passos que o Bruno já marcou como feitos ou descartados. valor_ref = chave do ativo; ativo novo = nome em minúsculas com _ (ex.: tesouro_prefixado_2029, vwra11), que é a chave que o app cria em "+ Investimento novo". Passo que é pagar uma conta do caixa leva conta:"lista|id" (ex.: "despesasVariaveis|var-ir-78"): marcar um marca o outro. Quando os aportes dependem da fatura, grave contou_com:{mes:"AAAA-MM", fatura} com a fatura usada na conta; o app avisa se o ritmo fugir dela.',
  plano_aportes: 'Lista [{mes:"AAAA-MM", ativo, valor, motivo}]. Troca a lista inteira.',
  fichas_ativos: 'Objeto ativo → ficha. Só troca a ficha dos ativos enviados.',
  projecao_ativos: 'Objeto inteiro {atualizado_em, horizonte_anos, ativos:[{ativo: chave, nome, taxa_anual (% a.a.), premissa, anos:[{ano, valor}]}]} — a projeção de cada ativo, sem aportes novos (ver as instruções).',
  target_allocation: 'Não mande: com estrategia.alvos, o Lastro calcula sozinho (soma os alvos por grupo do painel).',
  estrategia: 'Objeto inteiro (troca a estratégia; leia antes). alvos [{classe, pct, tese?, painel?}] somando 100 — classes reserva, renda_fixa, fiis, etfs, acoes_br, dolar, ouro, cripto; alvo que cai em mais de um grupo do painel (renda_fixa, etfs_fiis, dolar, ouro, cripto) leva "painel" com a divisão (ex.: dolar 17 com VWRA11/IVVB11 = {"etfs_fiis": 15, "dolar": 2}). prioridade_aporte, prioridade_resgate e evitar_retirar_de: listas de {ativo: chave, nome} (ou classe por extenso: "FIIs"). gatilhos: texto, ou {texto, se: {indicador: "dolar"|"cdi"|"salario", op: ">"|"<", valor}} para o app vigiar. Não mande "pausados" (é do Bruno; o Lastro mantém).',
  analise_mercado: 'Objeto inteiro: é a análise 360 da carteira, e só grava completa (o conector diz o que falta). {data_geral: hoje "AAAA-MM-DD", nota, cenario: [{tema, titulo, numero, leitura, efeito, fonte, data}] com um item para cada tema — selic (Copom e Selic: decisão, próxima reunião, o que o comunicado sinalizou), fed (Fed e juros dos EUA), fiscal (contas do governo, pacotes, dívida), inflacao (IPCA, IPCA-15, Focus), cambio (dólar: nível, motivo, tendência), juros (DI futuro e taxas do Tesouro: prefixado, IPCA+, Selic), bolsa (Ibovespa e small caps), fiis (IFIX, crédito e tijolo), exterior (S&P 500, mundo, VWRA11), ouro, cripto —; numero = o número do dia ("Selic 13,75%"), leitura = o que aconteceu e as nuances, efeito = o que isso faz na carteira do Bruno, fonte e data = de onde e de quando é o número (pesquise na internet no dia). carteira: texto de como a carteira foi (rendimento × CDI, Ibovespa e IFIX; alocação × alvo; dólar × meta). plano: texto do efeito no plano (aportes, estratégia, meta de dólar), mantém ou muda e por quê. o_que_fazer: lista de textos, com data e valor quando houver — sempre com onde pôr a sobra do mês ou de onde resgatar. veredito: {tom: "promissor"|"cautela"|"ruim", texto, porque} — a análise final, em linguagem simples: texto = o cenário é bom ou ruim para o Bruno, se a carteira está indo bem ou não e com o que ter cautela; porque = o porquê, com os números que levaram a esse veredito; propositos = {diversificacao, protecao, crescimento, liquidez}: um texto para cada propósito da carteira (diversificar; proteger do cenário brasileiro — governo, juros, câmbio, economia; crescer o patrimônio; liquidez — reserva acessível sem vender no prejuízo), dizendo se está cumprindo e por quê. ativos: um cartão para cada ativo com valor na carteira ({n, ativo: chave, classe, resultado: "bem"|"mal"|"neutro", dm, bench, benchm, expl: o porquê, com número, acao, urgencia, badge, d7, data_ref}); dm = variação NO MÊS corrente, em % (não o ano), e d7 = últimos 7 dias; um cartão que cobre mais de uma chave lista as outras em cobre: ["chave"]. urgencia "alta" precisa de d7 ou dm com número (0 se ainda não há histórico) — sem isso o painel da carteira quebra. As análises (campo analises) resumem e apontam para cá; análise nova na carteira só grava com a analise_mercado de hoje.}',
};

function formatoEscrita() {
  return {
    campos: Object.fromEntries(Object.entries(CAMPOS_PARCIAIS).map(([arq, c]) => [arq, Object.fromEntries(Object.entries(c).map(([k, tipo]) => [k, { tipo, nome: NOME_CAMPO[k] || k, ...(REGRAS[k] ? { regra: REGRAS[k] } : {}) }]))])),
    regras_gerais: [
      'Leia o valor atual (ler_dados) antes de trocar um campo inteiro: o que não vier, some.',
      'Nada de valores de conta, posições, mês ou fluxos: isso é do app e da ferramenta fechamento.',
      'Grave primeiro com so_validar=true e mostre ao Bruno; grave de verdade só depois do "pode gravar".',
    ],
  };
}

async function gravar(cfg, { arquivo, campos, resumo, so_validar }) {
  if (!ARQ[arquivo]) throw new Error('arquivo tem de ser "caixa" ou "carteira"');
  if (!campos || typeof campos !== 'object' || Array.isArray(campos)) throw new Error('campos tem de ser um objeto campo → valor');
  const atual = await abrir(cfg, arquivo);
  // v11.29: análise da carteira é 360 e do dia (a estrutura, juntarParcial confere)
  const recusa = arquivo === 'carteira' && conferirGravacaoCarteira(atual.dados, campos, hojeBR());
  if (recusa) throw new Error(recusa);
  const { dados, mudou, ignorados, estrategia } = juntarParcial(atual.dados, { ...campos, lastro_parcial: arquivo });
  const quebrou = errosNovos(atual.dados, dados, arquivo); // v12.7.1: a conferência única
  if (quebrou.length) throw new Error(textoRecusa(quebrou));
  const rotulo = `Do Claude: ${mudou.map(k => NOME_CAMPO[k] || k).join(', ')}${arquivo === 'carteira' ? ' na carteira' : ' no caixa'}${resumo ? ` (${String(resumo).slice(0, 120)})` : ''}`;
  const antesDepois = Object.fromEntries(mudou.map(k => [k, { antes: tamanho(atual.dados[k]), depois: tamanho(dados[k]), ...(Array.isArray(dados[k]) ? { itens: `${(atual.dados[k] || []).length} → ${dados[k].length}` } : {}) }]));
  if (so_validar) return { valido: true, vai_mudar: antesDepois, ...(estrategia.length ? { estrategia_muda: estrategia } : {}), ignorados, historico: rotulo, proximo_passo: 'Mostre ao Bruno e chame gravar de novo com so_validar=false depois do "pode gravar".' };
  if (arquivo === 'caixa') anotar(dados, hojeBR(), `[app] ${rotulo}`);
  if (arquivo === 'carteira') (dados.meta_arquivo ||= {}).alterado_app = hojeBR();
  const html = ARQ[arquivo].gravar(atual.conteudo.html, dados);
  const envelope = await cifrar({ ...atual.conteudo, html }, atual.chave, salDo(atual.envelope), atual.envelope.kdf.iteracoes);
  const sha = await publicar(cfg, [{ caminho: caminhoDe(cfg, arquivo), envelope }], TITULO_COMMIT);
  return { gravado: true, mudou, ...(estrategia.length ? { estrategia_mudou: estrategia } : {}), ignorados, commit: sha, aviso: 'Chega no app em 1 a 5 minutos (o site é remontado a cada envio).' };
}

// v9.17: fechamento como rascunho — o conector confere e guarda cifrado no Durable Object; quem publica é o app (Aplicar).
// As partes se somam ao rascunho que já existe; a conferência é sempre contra o PUBLICADO (é o que não pode se perder).
async function fechamento(cfg, armazem, { arquivo, dados, mudancas, acrescentar, resumo, so_validar }) {
  if (!ARQ[arquivo]) throw new Error('arquivo tem de ser "caixa" ou "carteira"');
  if (dados == null && !mudancas && !acrescentar) throw new Error('mande dados (o JSON inteiro) ou mudancas/acrescentar');
  const atual = await abrir(cfg, arquivo);
  const guardado = (await armazem.lerRascunhos())[arquivo];
  const anterior = guardado ? await decifrar(guardado.envelope, atual.chave) : null;
  const base = anterior ? anterior.dados : atual.dados;
  // v12.5: a versão que o Claude leu vai junto, para o app juntar o que o Bruno lançar até tocar em Aplicar
  const lida = anterior ? anterior.base || null : atual.dados;
  let novo = dados;
  if (typeof novo === 'string') { try { novo = JSON.parse(novo); } catch { return { valido: false, erros: ['o JSON veio cortado ou inválido'] }; } }
  novo = aplicarMudancas(base, { dados: novo, mudancas, acrescentar });
  if (arquivo === 'caixa' && !errosNovos(atual.dados, novo, arquivo).length) seguirLista(novo, base); // a fatura é a soma da lista (v14.3)
  const c = conferirFechamento(atual.dados, novo, arquivo, hojeBR());
  if (c.erros.length) return { valido: false, erros: c.erros, proximo_passo: 'Corrija e chame de novo (nada foi guardado).' };
  if (so_validar) return { valido: true, vai_mudar: c.resumo, ...(guardado ? { soma_ao_rascunho_de: guardado.em } : {}), proximo_passo: 'Mostre ao Bruno e chame de novo com so_validar=false depois do "pode gravar".' };
  const envelope = await cifrar({ dados: novo, base: lida, arquivo, gravadoEm: new Date().toISOString() }, atual.chave, salDo(atual.envelope), atual.envelope.kdf.iteracoes);
  await armazem.gravarRascunho(arquivo, { envelope, em: new Date().toISOString(), resumo: String(resumo || guardado?.resumo || '').slice(0, 200), conferencia: c.resumo, base: guardado?.base || atual.envelope.publicadoEm });
  return { guardado: true, vai_mudar: c.resumo, proximo_passo: 'Pronto. O Bruno aplica no app: no Hoje, "ver e aplicar" → Aplicar (é aí que vai para a família).' };
}

// carteira do rascunho do fechamento (para a etapa Caixa ver a carteira já fechada)
async function carteiraAtual(cfg, armazem) {
  const pub = await abrir(cfg, 'carteira');
  const r = armazem && (await armazem.lerRascunhos())?.carteira;
  return r ? { dados: (await decifrar(r.envelope, pub.chave)).dados, rascunho: true } : { dados: pub.dados, rascunho: false };
}
const AVISO_RASCUNHO = 'carteira do rascunho do fechamento, ainda não aplicado pelo Bruno';

// v9.12.4: as instruções do Projeto vêm do repositório (a mesma fonte do menu → Instruções do Projeto do app): parte do
// caixa (docs/AGENTE-FINANCEIRO.md, entre ▼ e ▲) + parte do Lastro (app/projeto.txt). O Projeto guarda só um texto curto
// que manda chamar esta ferramenta — mudar as instruções não exige mais recolar nada.
async function instrucoes(cfg) {
  const ler = c => gh(cfg)(`/contents/${c}?ref=${encodeURIComponent(cfg.branch)}`, { raw: true });
  const [md, lastro] = await Promise.all([ler('docs/AGENTE-FINANCEIRO.md').catch(() => ''), ler('app/projeto.txt')]);
  const ini = md.indexOf('▼ (copie daqui)'), fim = md.indexOf('▲ (até aqui)');
  const caixa = ini < 0 ? '' : md.slice(md.indexOf('\n', ini) + 1, fim < 0 ? undefined : fim).trim();
  return [caixa, lastro.trim()].filter(Boolean).join('\n\n---\n\n');
}

async function chamar(cfg, nome, args = {}, armazem = null) {
  if (nome === 'instrucoes') return instrucoes(cfg);
  if (nome === 'ler_resumo') {
    const [cx, ct] = await Promise.all([abrir(cfg, 'caixa'), carteiraAtual(cfg, armazem).catch(() => null)]);
    return { hoje: hojeBR(), caixa: resumoCaixa(cx.dados, ct?.dados), carteira: ct ? resumoCarteira(ct.dados) : null, ...(ct?.rascunho ? { rascunho_do_fechamento: AVISO_RASCUNHO } : {}), campos_do_caixa: Object.keys(cx.dados), campos_da_carteira: ct ? Object.keys(ct.dados) : [] };
  }
  if (nome === 'ler_dados') {
    if (args.arquivo === 'historico') { // v13.0: mês → o que mudou nele (app/arquivo.js)
      const meses = {};
      for (const i of (await abrir(cfg, 'historico').catch(e => { if (e.status === 404) return null; throw e; }))?.dados.itens || []) (meses[i.mes] ||= []).push(...[].concat(i.valor));
      return Object.fromEntries((args.campos?.length ? args.campos : Object.keys(meses)).map(m => [m, args.campos?.length ? meses[m] || '(nada guardado)' : tamanho(meses[m])]));
    }
    if (!ARQ[args.arquivo]) throw new Error('arquivo tem de ser "caixa", "carteira" ou "historico"');
    const { dados, rascunho } = args.arquivo === 'carteira' ? await carteiraAtual(cfg, armazem) : await abrir(cfg, args.arquivo);
    const extra = rascunho ? { rascunho_do_fechamento: AVISO_RASCUNHO } : {};
    if (!args.campos?.length) return { ...Object.fromEntries(Object.entries(dados).map(([k, v]) => [k, tamanho(v)])), ...extra };
    return { ...Object.fromEntries(args.campos.map(k => [k, k in dados ? dados[k] : '(não existe)'])), ...extra };
  }
  if (nome === 'formato_escrita') return formatoEscrita();
  if (nome === 'gravar') return gravar(cfg, args);
  if (nome === 'fechamento') return fechamento(cfg, armazem, args);
  throw Object.assign(new Error(`ferramenta desconhecida: ${nome}`), { codigo: -32602 });
}

async function responder(cfg, msg, armazem) {
  const { id, method, params } = msg || {};
  const ok = result => ({ jsonrpc: '2.0', id, result });
  if (method === 'initialize') {
    return ok({ protocolVersion: params?.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'lastro', version: VERSAO }, instructions: INSTRUCOES });
  }
  if (method === 'ping') return ok({});
  if (method === 'tools/list') return ok({ tools: FERRAMENTAS });
  if (method === 'tools/call') {
    try {
      const r = await chamar(cfg, params?.name, params?.arguments, armazem);
      return ok({ content: [{ type: 'text', text: typeof r === 'string' ? r : JSON.stringify(r, null, 1) }] });
    } catch (e) {
      if (e.codigo) return { jsonrpc: '2.0', id, error: { code: e.codigo, message: e.message } };
      return ok({ content: [{ type: 'text', text: `Não deu: ${e.message}` }], isError: true });
    }
  }
  return { jsonrpc: '2.0', id, error: { code: -32601, message: `método desconhecido: ${method}` } };
}

export async function servidorMcp(segredo, request, armazem) {
  const cfg = await armazem.lerConector();
  // comparação de tamanho fixo (o segredo é o que protege a leitura)
  const esperado = new TextEncoder().encode(cfg?.segredo || '');
  const veio = new TextEncoder().encode(segredo);
  let dif = esperado.length !== veio.length || !cfg ? 1 : 0;
  for (let i = 0; i < Math.min(esperado.length, veio.length); i++) dif |= esperado[i] ^ veio[i];
  if (dif) return new Response('Conector desligado ou endereço errado.', { status: 404 });
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  const corpo = await request.json().catch(() => null);
  if (!corpo) return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON inválido' } }, 400);
  const lote = Array.isArray(corpo) ? corpo : [corpo];
  const respostas = (await Promise.all(lote.filter(m => m && m.id !== undefined && m.id !== null).map(m => responder(cfg, m, armazem))));
  if (!respostas.length) return new Response(null, { status: 202 }); // só notificações (ex.: notifications/initialized)
  return json(Array.isArray(corpo) ? respostas : respostas[0]);
}
