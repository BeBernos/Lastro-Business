// Busca rápida, primeira abertura guiada, aviso do token do GitHub e novidades da versão (saíram do app.js na v12.3.2).
// Não importa nada do app.js: o que precisa de lá chega por configurarAjuda, chamado uma vez pelo app.js.
import { ABAS, SUBABAS } from './telas.js';
import { listaAtivos } from './investimentos.js';
import { semRS } from './carvao.js';
import { extratoDoMes, filtrarExtrato } from './extrato.js';
import { norm } from './categorias.js';
import { $, abrirFolha, aviso, brlTexto, esc, fecharFolha, icone } from './ui.js';
import { banco } from './banco.js';
import { hojeBrasil } from './lancamentos.js';
import { NOVIDADES } from './novidades.js';

let estado, irDaFolha, abrirExtrato, abrirItemExtrato, abrirConfigGithub, VERSAO_APP;
export function configurarAjuda(app) {
  ({ estado, irDaFolha, abrirExtrato, abrirItemExtrato, abrirConfigGithub, VERSAO_APP } = app);
}

// ---------- v8.7: busca rápida (lupa no topo) ----------
export function abrirBusca() {
  const telas = [];
  for (const a of ABAS) for (const [id, nome] of SUBABAS[a.id] || [[null, a.nome]]) telas.push({ aba: a.id, sub: id, nome: id ? `${a.nome} › ${nome}` : a.nome });
  // v12.0: as ferramentas da aba Mais
  for (const [id, nome] of [['salario', 'O salário fecha o mês?'], ['sobra', 'Onde pôr a sobra'], ['ese', 'E se…'], ['resumo', 'Resumo do mês'], ['cartao', 'Meta do cartão'], ['retro', 'Retrospectiva do ano'], ['imovel', 'Apartamento ou casa: compra e financiamento'], ['ir', 'Imposto de Renda: declaração, fichas e comprovantes']]) telas.push({ aba: 'mais', sub: id, nome: `Mais › ${nome}` });
  const ativos = estado.cart.dados ? listaAtivos(estado.cart.dados) : [];
  const todos = estado.dados ? extratoDoMes(estado.dados) : [];
  const resultados = texto => {
    const t = norm(texto);
    if (!t) return '<p class="nota">Busque uma conta, uma loja, um ativo ou uma tela. Ex.: "uber", "HGLG11", "agenda".</p>';
    const tl = telas.filter(x => norm(x.nome).includes(t)).slice(0, 5);
    const ex = filtrarExtrato(todos, { texto });
    const at = ativos.filter(a => norm(`${a.nome} ${a.chave} ${a.rotulo}`).includes(t)).slice(0, 5);
    const grupo = (titulo, html) => (html ? `<p class="grupo">${titulo}</p><ul class="recorrentes">${html}</ul>` : '');
    const html = grupo('Telas', tl.map(x => `<li><button type="button" class="rec-linha" data-busca-tela="${x.aba}${x.sub ? `/${x.sub}` : ''}"><span class="rec-nome">${esc(x.nome)}</span></button></li>`).join(''))
      + grupo(`No extrato do mês${ex.itens.length > 6 ? ` · ${ex.itens.length}` : ''}`, ex.itens.slice(0, 6).map(i => `<li><button type="button" class="rec-linha" data-busca-extrato="${esc(i.chave)}"><span class="rec-nome">${esc(i.descricao)}<small>${esc([i.categoria, i.detalhe].filter(Boolean).join(' · '))}</small></span><b>${i.valor > 0 ? '+' : '−'}${semRS(esc(brlTexto(Math.abs(i.valor))))}</b></button></li>`).join('')
        + (ex.itens.length > 6 ? `<li><button type="button" class="rec-linha" data-busca-todos><span class="rec-nome"><b>Ver os ${ex.itens.length} no extrato</b></span></button></li>` : ''))
      + grupo('Investimentos', at.map(a => `<li><button type="button" class="rec-linha" data-busca-tela="carteira/ativos"><span class="rec-nome">${esc(a.nome)}<small>${esc(a.rotulo)}</small></span><b>${semRS(esc(brlTexto(a.valor)))}</b></button></li>`).join(''));
    return html || '<p class="nota">Nada encontrado.</p>';
  };
  const folha = abrirFolha(`
    <h2>Buscar</h2>
    <input class="campo busca-cat" id="buscaTexto" type="search" enterkeyhint="search" placeholder="Conta, loja, ativo ou tela" aria-label="Buscar no app">
    <div id="buscaRes">${resultados('')}</div>`, { classe: 'folha-busca' });
  const campo = folha.querySelector('#buscaTexto');
  campo.focus(); // aqui o teclado é o objetivo: abrir a busca é para digitar
  campo.addEventListener('input', () => { folha.querySelector('#buscaRes').innerHTML = resultados(campo.value); });
  folha.querySelector('#buscaRes').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.buscaTela) return irDaFolha(b.dataset.buscaTela);
    if (b.hasAttribute('data-busca-todos')) return abrirExtrato({ texto: campo.value, tipo: 'tudo' });
    const i = todos.find(x => x.chave === b.dataset.buscaExtrato);
    if (i) abrirItemExtrato(i);
  });
}

// ---------- v8.7: primeira abertura guiada ----------
function passosTour() {
  const publica = !!estado.github;
  return [
    ['Livre para gastar', 'O número grande do Hoje é quanto ainda dá para gastar até a fatura fechar, já descontando contas e cartão. Ele muda na hora a cada lançamento.'],
    publica
      ? ['O "+"', 'Compras no cartão, Pix, entradas e investimentos. Copie o SMS do Itaú e use "Colar SMS do Itaú": o app lê tudo e você só confere.']
      : ['Tudo atualizado sozinho', 'Quando o Bruno lança alguma coisa, o seu celular recebe o painel novo. Puxe a tela para baixo para buscar na hora.'],
    ['O Mês', publica ? 'O Mês tem duas vistas no título: a Conta, com o saldo dia a dia, e o Cartão, com todas as faturas. Toque numa conta para editar, marcar como paga ou excluir.' : 'O Mês tem duas vistas no título: a Conta, com o que já foi pago e o que ainda vem, e o Cartão, com todas as faturas.'],
    ['Lupa, Plano, Mais e menu', 'A lupa acha qualquer conta, loja ou ativo. O Plano traz a revisão do mês, para onde vai a sobra e as análises do Claude. O Mais (última aba) tem a meta do salário, o "e se", o resumo do mês e onde pôr a sobra. No menu ⋯ ficam Ideias e feedback e "Como usar o Lastro".'],
  ];
}
export function abrirTour(i = 0) {
  const passos = passosTour();
  const [titulo, texto] = passos[i];
  const ultimo = i === passos.length - 1;
  const folha = abrirFolha(`<p class="sub-titulo">Como usar o Lastro · ${i + 1} de ${passos.length}</p>
    <h2>${esc(titulo)}</h2>
    <p class="meta">${esc(texto)}</p>
    <div class="tour-pontos" aria-hidden="true">${passos.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
    <button type="button" class="btn prim" id="tourOk">${ultimo ? 'Começar' : 'Próximo'}</button>
    ${ultimo ? '' : '<button type="button" class="link" id="tourPular">Pular</button>'}`);
  folha.querySelector('#tourOk').onclick = () => (ultimo ? fecharFolha() : abrirTour(i + 1));
  folha.querySelector('#tourPular')?.addEventListener('click', fecharFolha);
}

// ---------- v8.7: aviso antes de o token do GitHub vencer ----------
// O GitHub manda a validade no cabeçalho github-authentication-token-expiration, mas não deixa o navegador lê-lo (fica
// fora do Access-Control-Expose-Headers). v12.6: o servidor lê para o app (conferirServidor, app.js); a data digitada fica de reserva.
let tokenConferido = false;
export async function avisarToken() {
  if (tokenConferido || !estado.github) return;
  tokenConferido = true;
  const vence = await banco.ler('tokenVence').catch(() => null);
  if (!vence) return;
  const dias = Math.round((Date.parse(vence) - Date.parse(hojeBrasil())) / 86400000);
  if (dias > 7) return;
  setTimeout(() => aviso({
    titulo: dias < 0 ? 'O token do GitHub venceu' : dias === 0 ? 'O token do GitHub vence hoje' : `O token do GitHub vence em ${dias} ${dias === 1 ? 'dia' : 'dias'}`,
    detalhe: 'Crie um novo no GitHub e cole em Renovar; senão o app para de enviar para a família.',
  }, { erro: dias < 0, fixo: true, acao: { rotulo: 'Renovar', fn: () => abrirConfigGithub() } }), 2500);
}

// ---------- v8.6: novidades da versão ----------
// desde: a última versão que o celular viu — junta as novidades das versões puladas (ex.: da 8.6 direto para a 8.8)
const numVersao = v => String(v).split('.').reduce((s, n) => s * 1000 + Number(n || 0), 0);
// desde = versão já vista (mostra as posteriores); 'todas' = histórico inteiro, a atual aberta e as outras em dobras.
// Cada novidade: [título, texto, tipo?] — tipo 'nova' | 'melhoria' | 'correcao' (desde a v9.9.6).
const TIPO_NOVIDADE = { nova: 'Novo', melhoria: 'Melhoria', correcao: 'Correção' };
export function abrirNovidades(desde) {
  const todas = desde === 'todas';
  const versoes = Object.keys(NOVIDADES).filter(v => numVersao(v) <= numVersao(VERSAO_APP) && (todas || (desde ? numVersao(v) > numVersao(desde) : v === VERSAO_APP))).sort((a, b) => numVersao(b) - numVersao(a));
  if (!versoes.length) return aviso('Sem novidades registradas para esta versão.');
  const lista = v => `<ul class="novidades">${NOVIDADES[v].map(([t, x, tipo]) => `<li>${icone('novidade')}<span>${tipo ? `<small class="nov-tipo ${tipo}">${TIPO_NOVIDADE[tipo]}</small>` : ''}<b>${esc(t)}</b>${esc(x)}</span></li>`).join('')}</ul>`;
  const corpo = versoes.length === 1 ? lista(versoes[0])
    : versoes.map((v, i) => `<details class="dobra nov-versao"${i === 0 ? ' open' : ''}><summary><span>Versão ${v}${v === VERSAO_APP ? ' · esta' : ''}</span></summary>${lista(v)}</details>`).join('');
  const folha = abrirFolha(`<p class="sub-titulo">Versão ${VERSAO_APP}</p>
    <h2>${todas ? 'Histórico de versões' : 'O que mudou no Lastro'}</h2>
    ${corpo}
    ${todas ? '' : '<button type="button" class="btn" id="novTodas">Ver o histórico de todas as versões</button>'}
    <button type="button" class="btn prim" id="novOk">Entendi</button>`);
  folha.querySelector('#novTodas')?.addEventListener('click', () => abrirNovidades('todas'));
  folha.querySelector('#novOk').onclick = fecharFolha;
}
// uma vez por versão em cada celular; no aparelho recém-configurado não aparece (não há "o que mudou" para ele)
let novidadesConferidas = false;
export function mostrarNovidades() {
  if (novidadesConferidas) return;
  novidadesConferidas = true;
  let visto;
  try {
    visto = localStorage.getItem('lastro-versao');
    if (!visto && !estado.jaUsava) localStorage.setItem('lastro-versao', VERSAO_APP);
  } catch {
    return;
  }
  if (!visto && !estado.jaUsava) {
    // v8.7: aparelho recém-configurado vê a abertura guiada (uma vez)
    let viu = true;
    try { viu = !!localStorage.getItem('lastro-tour'); localStorage.setItem('lastro-tour', '1'); } catch { /* sem armazenamento */ }
    if (!viu) setTimeout(() => { if ($('veu').hidden && !estado.travado && estado.resumoOk) abrirTour(); }, 900);
    return;
  }
  if (visto === VERSAO_APP || !NOVIDADES[VERSAO_APP]) return;
  setTimeout(() => {
    if (!$('veu').hidden || estado.travado || !estado.resumoOk) return; // fica para a próxima abertura
    try { localStorage.setItem('lastro-versao', VERSAO_APP); } catch { /* sem armazenamento */ }
    abrirNovidades(visto);
  }, 900);
}

