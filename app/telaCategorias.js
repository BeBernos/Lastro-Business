// Telas das categorias (saíram do app.js na v12.3.2): o seletor no lançamento, a gestão e o editor de categoria (v6.3).
// Não importa nada do app.js: o que precisa de lá chega por configurarTelaCategorias, chamado uma vez pelo app.js.
import { CORES, GRUPOS, ICONES as ICONES_CAT, acharCategoria, categoriasAtivas, iconeCategoria, iconeDe, nomeCategoria, norm } from './categorias.js';
import { abrirFolha, aviso, brlTexto, esc } from './ui.js';
import { categoriasCartao, categoriasConta, excluirCategoria, hojeBrasil, salvarCategoria } from './lancamentos.js';
import { banco } from './banco.js';

let estado, aplicarLancamento;
export function configurarTelaCategorias(app) {
  ({ estado, aplicarLancamento } = app);
}

// ---------- categorias: seletor, gestão e editor (v6.3) ----------
// mais usadas: as maiores da fatura (cartão) ou as mais frequentes (Pix)
function categoriasUsadas(d, tipo, n = 5) {
  let usadas;
  if (tipo === 'cartao') {
    const it = (d.despesasVariaveis || []).find(x => x.id === 'var-itau');
    usadas = [...(it?.categorias || [])].sort((a, b) => b.valor - a.valor).map(c => acharCategoria(c.cat)?.nome || c.cat);
  } else {
    const conta = {};
    for (const x of d.despesasVariaveis || []) if (x.id !== 'var-itau' && x.categoria) conta[x.categoria] = (conta[x.categoria] || 0) + 1;
    usadas = Object.entries(conta).sort((a, b) => b[1] - a[1]).map(([k]) => acharCategoria(k)?.nome || k);
  }
  return [...new Set(usadas)].slice(0, n);
}
// v8.5: as mais usadas como atalhos logo abaixo do campo de categoria (um toque, sem abrir a lista)
export const atalhosCategoria = (d, tipo, atual) => {
  const usadas = categoriasUsadas(d, tipo, 4);
  if (!usadas.length) return '';
  return `<div class="cat-rapidas">${usadas.map(n => `<button type="button" class="cat-rapida${atual && norm(atual) === norm(n) ? ' on' : ''}" data-cat-rapida="${esc(n)}">${iconeCategoria(n)}<span>${esc(nomeCategoria(n))}</span></button>`).join('')}</div>`;
};

// Seletor com ícones: "Mais usadas", busca e as categorias por grupo (subcategorias logo abaixo da principal).
// opcoes: { tipo: 'cartao'|'pix', atual, so (lista fechada, ex.: estorno), titulo, aoEscolher(nome), aoCriar(cat), aoVoltar() }
export function abrirCategorias({ tipo = 'cartao', atual = '', so = null, titulo = 'Categoria', aoEscolher, aoCriar = null, aoVoltar }) {
  const d = estado.dados;
  const lista = categoriasAtivas();
  const linha = (valor, { sub = false } = {}) => {
    const c = acharCategoria(valor);
    const on = atual && (norm(atual) === norm(valor) || (c && c === acharCategoria(atual)));
    const busca = norm([valor, nomeCategoria(valor), c?.descricao, ...(c?.aliases || [])].join(' '));
    const nome = c ? nomeCategoria(valor) : valor.charAt(0).toLocaleUpperCase('pt-BR') + valor.slice(1);
    return `<button type="button" class="cat-linha${sub ? ' sub' : ''}${on ? ' on' : ''}" data-cat="${esc(valor)}" data-busca="${esc(busca)}">${iconeCategoria(valor)}<span>${esc(nome)}${c?.descricao ? `<small class="cat-desc">${esc(c.descricao)}</small>` : ''}</span></button>`;
  };
  let corpo;
  if (so) corpo = `<div class="cats">${so.map(v => linha(v)).join('')}</div>`;
  else {
    const filhos = c => lista.filter(x => x.pai && norm(x.pai) === norm(c.nome));
    const temPai = c => c.pai && lista.some(x => norm(x.nome) === norm(c.pai));
    corpo = GRUPOS.map(g => {
      const doGrupo = lista.filter(c => (c.grupo || 'Outros') === g && !temPai(c));
      if (!doGrupo.length) return '';
      return `<p class="grupo" data-grupo>${esc(g)}</p><div class="cats">${doGrupo.map(c => linha(c.nome) + filhos(c).map(f => linha(f.nome, { sub: true })).join('')).join('')}</div>`;
    }).join('');
    const naFatura = tipo === 'cartao' ? categoriasCartao(d) : categoriasConta(d);
    const soNoPainel = naFatura.filter(v => !acharCategoria(v));
    if (soNoPainel.length) corpo += `<p class="grupo" data-grupo>Do painel</p><div class="cats">${soNoPainel.map(v => linha(v)).join('')}</div>`;
  }
  const usadas = so ? [] : categoriasUsadas(d, tipo);
  const folha = abrirFolha(`
    <h2>${esc(titulo)}</h2>
    <input class="campo busca-cat" id="catBusca" type="search" placeholder="Buscar categoria" autocomplete="off">
    ${usadas.length ? `<p class="grupo" data-grupo>Mais usadas</p><div class="cats">${usadas.map(v => linha(v)).join('')}</div>` : ''}
    ${corpo}
    ${aoCriar ? '<button type="button" class="link" id="catNova">Criar categoria nova</button>' : ''}
    <button type="button" class="btn" id="catVoltar">Voltar</button>`);
  folha.querySelectorAll('[data-cat]').forEach(b => { b.onclick = () => aoEscolher(b.dataset.cat); });
  folha.querySelector('#catVoltar').onclick = aoVoltar;
  const busca = folha.querySelector('#catBusca');
  busca.oninput = () => {
    const t = norm(busca.value);
    folha.querySelectorAll('[data-grupo]').forEach(g => { g.hidden = !!t; });
    const vistos = new Set();
    folha.querySelectorAll('[data-cat]').forEach(b => {
      const casa = !t || b.dataset.busca.includes(t);
      // na busca, cada categoria aparece uma vez só (sem a cópia de "Mais usadas")
      b.hidden = !casa || (t && vistos.has(b.dataset.cat));
      if (casa) vistos.add(b.dataset.cat);
    });
  };
  folha.querySelector('#catNova')?.addEventListener('click', () => abrirEditorCategoria({
    rascunho: { nome: busca.value.trim() },
    rotuloSalvar: 'Usar esta categoria',
    aoSalvar: async cat => {
      if (acharCategoria(cat.nome)) throw new Error(`Já existe a categoria ${acharCategoria(cat.nome).nome}.`);
      aoCriar(cat);
    },
    aoVoltar: () => abrirCategorias({ tipo, atual, so, titulo, aoEscolher, aoCriar, aoVoltar }),
  }));
}

// Menu → Categorias: todas por grupo; tocar edita, "Nova categoria" cria
export function abrirGerenciarCategorias() {
  if (!estado.github || !estado.dados) return;
  const lista = categoriasAtivas();
  const linha = c => `<button type="button" class="cat-linha${c.pai ? ' sub' : ''}" data-editar="${esc(c.nome)}">${iconeDe(c)}<span>${esc(c.nome)}${c.descricao ? `<small class="cat-desc">${esc(c.descricao)}</small>` : ''}</span><i class="cat-editar" aria-hidden="true"></i></button>`;
  const temPai = c => c.pai && lista.some(x => norm(x.nome) === norm(c.pai));
  const corpo = GRUPOS.map(g => {
    const doGrupo = lista.filter(c => (c.grupo || 'Outros') === g && !temPai(c));
    if (!doGrupo.length) return '';
    return `<p class="grupo">${esc(g)}</p><div class="cats">${doGrupo.map(c => linha(c) + lista.filter(x => x.pai && norm(x.pai) === norm(c.nome)).map(linha).join('')).join('')}</div>`;
  }).join('');
  const folha = abrirFolha(`
    <h2>Categorias</h2>
    <p class="meta">Toque numa categoria para mudar nome, ícone (ou emoji), cor e grupo — ou para excluir. Valem para o cartão e para Pix/débito, e o Rafael vê os mesmos ícones.</p>
    <button type="button" class="btn prim" id="catCriar">Nova categoria</button>
    ${corpo}`);
  folha.querySelector('#catCriar').onclick = () => abrirEditorCategoria({});
  folha.querySelectorAll('[data-editar]').forEach(b => { b.onclick = () => abrirEditorCategoria({ original: b.dataset.editar }); });
}

// Editor de categoria. Sem aoSalvar: grava no painel e publica (gestão). Com aoSalvar: devolve a categoria (seletor).
function abrirEditorCategoria({ original = null, rascunho = null, aoSalvar = null, aoVoltar = null, rotuloSalvar = null }) {
  const base = original ? acharCategoria(original) : null;
  const c = { nome: '', grupo: 'Outros', icone: 'etiqueta', cor: CORES[12], descricao: '', emoji: '', ...(base || {}), ...(rascunho || {}) };
  if (c.emoji) c.icone = c.icone || 'etiqueta';
  const it = (estado.dados.despesasVariaveis || []).find(x => x.id === 'var-itau');
  const usado = base ? (it?.categorias || []).filter(x => acharCategoria(x.cat) === base).reduce((s, x) => s + x.valor, 0) : 0;
  const folha = abrirFolha(`
    <h2>${original ? 'Editar categoria' : 'Nova categoria'}</h2>
    <div class="cat-previa"><span id="ePrevIc">${iconeDe(c)}</span><b id="ePrevNome">${esc(c.nome || 'Nome da categoria')}</b></div>
    <label for="eNome">Nome</label>
    <input class="campo" id="eNome" autocomplete="off" maxlength="40" value="${esc(c.nome)}" placeholder="Ex.: Nosso apê">
    <label for="eDesc">Descrição <small class="opcional">(opcional, aparece na lista)</small></label>
    <input class="campo" id="eDesc" autocomplete="off" maxlength="80" value="${esc(c.descricao || '')}" placeholder="Ex.: Tudo do apartamento novo">
    <label for="eGrupo">Grupo</label>
    <select class="campo" id="eGrupo">${GRUPOS.map(g => `<option${g === (c.grupo || 'Outros') ? ' selected' : ''}>${esc(g)}</option>`).join('')}</select>
    <label>Ícone</label>
    <div class="icones-grade">${Object.keys(ICONES_CAT).map(k => `<button type="button" class="ic-opcao${!c.emoji && c.icone === k ? ' on' : ''}" data-icone="${k}" aria-label="${k}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONES_CAT[k]}</svg></button>`).join('')}</div>
    <label for="eEmoji">Ou um emoji como ícone <small class="opcional">(ex.: 🏠 🔑 🐶)</small></label>
    <input class="campo emoji-campo" id="eEmoji" autocomplete="off" maxlength="8" value="${esc(c.emoji || '')}" placeholder="toque e escolha um emoji">
    <label>Cor</label>
    <div class="cores-grade">${CORES.map(cor => `<button type="button" class="cor-opcao${cor === c.cor ? ' on' : ''}" data-cor="${cor}" style="--cat:${cor}" aria-label="cor ${cor}"></button>`).join('')}</div>
    <p class="erro" id="eErro"></p>
    <button type="button" class="btn prim" id="eSalvar">${esc(rotuloSalvar || 'Salvar e publicar')}</button>
    ${original && !aoSalvar ? '<button type="button" class="btn perigo" id="eExcluir">Excluir categoria</button>' : ''}
    <div id="eExcluirBox" hidden>
      <p class="meta">${usado > 0.004 ? `${esc(c.nome)} tem <b>${brlTexto(usado)}</b> na fatura deste mês. Para qual categoria esse valor vai?` : `Excluir ${esc(c.nome)}? Ela some da lista; lançamentos antigos continuam como estão.`}</p>
      ${usado > 0.004 ? `<select class="campo" id="eDestino"><option value="" disabled selected>Escolha a categoria</option>${categoriasAtivas().filter(x => x !== base).map(x => `<option>${esc(x.nome)}</option>`).join('')}</select>` : ''}
      <button type="button" class="btn perigo" id="eExcluirOk">Excluir e publicar</button>
    </div>
    <button type="button" class="btn" id="eVoltar">Voltar</button>`);
  const $e = sel => folha.querySelector(sel);
  const erro = $e('#eErro');
  const previa = () => {
    $e('#ePrevIc').innerHTML = iconeDe(c);
    $e('#ePrevNome').textContent = c.nome || 'Nome da categoria';
  };
  $e('#eNome').oninput = () => { c.nome = $e('#eNome').value; previa(); };
  $e('#eDesc').oninput = () => { c.descricao = $e('#eDesc').value; };
  $e('#eGrupo').onchange = () => { c.grupo = $e('#eGrupo').value; };
  $e('#eEmoji').oninput = () => {
    c.emoji = $e('#eEmoji').value.trim();
    folha.querySelectorAll('.ic-opcao').forEach(b => b.classList.toggle('on', !c.emoji && b.dataset.icone === c.icone));
    previa();
  };
  folha.querySelectorAll('.ic-opcao').forEach(b => {
    b.onclick = () => {
      c.icone = b.dataset.icone;
      c.emoji = '';
      $e('#eEmoji').value = '';
      folha.querySelectorAll('.ic-opcao').forEach(o => o.classList.toggle('on', o === b));
      previa();
    };
  });
  folha.querySelectorAll('.cor-opcao').forEach(b => {
    b.onclick = () => {
      c.cor = b.dataset.cor;
      folha.querySelectorAll('.cor-opcao').forEach(o => o.classList.toggle('on', o === b));
      previa();
    };
  });
  $e('#eVoltar').onclick = aoVoltar || abrirGerenciarCategorias;
  const executar = async (botao, fn) => {
    erro.textContent = '';
    botao.disabled = true;
    try {
      await fn();
    } catch (e) {
      if (erro.isConnected) erro.textContent = e.message;
      else aviso(e.message, { erro: true, fixo: true });
    } finally {
      botao.disabled = false;
    }
  };
  const categoria = () => ({ nome: c.nome.trim(), grupo: c.grupo, cor: c.cor, descricao: (c.descricao || '').trim(), ...(c.emoji ? { emoji: c.emoji } : { icone: c.icone }) });
  $e('#eSalvar').onclick = () => executar($e('#eSalvar'), async () => {
    const nova = categoria();
    if (aoSalvar) return aoSalvar(nova);
    const hoje = hojeBrasil();
    salvarCategoria(estado.dados, { original, categoria: nova }, hoje); // confere antes de publicar
    await aplicarLancamento(x => salvarCategoria(x, { original, categoria: nova }, hoje), original ? `Categoria: ${nova.nome}` : `Categoria nova: ${nova.nome}`);
    // a categoria lembrada por loja acompanha a troca de nome
    if (original && norm(original) !== norm(nova.nome)) {
      const lojas = (await banco.ler('lojas')) || {};
      for (const k of Object.keys(lojas)) if (norm(lojas[k]) === norm(original)) lojas[k] = nova.nome;
      await banco.gravar('lojas', lojas);
    }
  });
  $e('#eExcluir')?.addEventListener('click', () => { $e('#eExcluirBox').hidden = false; $e('#eExcluir').hidden = true; });
  $e('#eExcluirOk')?.addEventListener('click', () => executar($e('#eExcluirOk'), async () => {
    const destino = $e('#eDestino')?.value || null;
    const hoje = hojeBrasil();
    excluirCategoria(estado.dados, { nome: original, destino }, hoje); // confere antes de publicar
    await aplicarLancamento(x => excluirCategoria(x, { nome: original, destino }, hoje), `Categoria excluída: ${original}`);
  }));
}

