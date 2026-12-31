// Os componentes das listas (nasceram no Carvão, v9.26; sem quadros desde a v15.0): título de seção, linha, lista, barras e
// botões. Puros: recebem dados prontos e devolvem HTML; os toques reusam os atributos que o app já trata (data-pagar…). O
// número, o gráfico e os fatos do alto da tela estão em regua.js. Não importa do app.js.
import { brl0, esc } from './graficos.js';
import { barraFina } from './regua.js';

export const ic = (d, cls = '') => `<svg class="ic-cv${cls ? ` ${cls}` : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const SETA = '<path d="m9 6 6 6-6 6"/>';
export const CHECK = '<path d="m5 12.5 4.5 4.5L19 7.5"/>';

export const pct1 = v => `${(Math.round(v * 10) / 10).toLocaleString('pt-BR')}%`;

// título de seção (é o próprio título, não um rótulo em cima dele); "id" vira âncora para os links "aba/sub"
export function secaoCv(titulo, { id = '', link = '', contagem = null } = {}) {
  return `<div class="secao-cv"${id ? ` id="${esc(id)}"` : ''}><h2>${esc(titulo)}${contagem != null ? `<small>${contagem}</small>` : ''}</h2>${link}</div>`;
}
export const linkCv = (texto, attr) => `<button type="button" class="link-cv" ${attr}>${esc(texto)}</button>`;

// Barras: { rotulo, valor (texto), direita (texto à direita; sem ele, o valor vai lá), atual, alvo (null = sem o risco), nota, detalhe ou attr (toque), tom }.
// Uma escala só: o maior entre atual e alvo vira ~90% da linha (ou a linha inteira, se ninguém passa do alvo), e o alvo é um risco.
export function barrasAlvoCv(linhas) {
  if (!linhas.length) return '';
  const max = Math.max(...linhas.map(l => Math.max(l.atual || 0, l.alvo || 0)), 1) / (linhas.every(l => (l.atual || 0) <= (l.alvo ?? 0)) ? 1 : 0.9);
  return `<ul class="barras-cv">${linhas.map(l => {
    const attr = l.detalhe ? `data-detalhe="${esc(l.detalhe)}"` : l.attr || '', t = attr ? 'button' : 'div';
    return `<li${l.tom ? ` class="tom-${l.tom}"` : ''}><${t}${attr ? ` type="button" ${attr}` : ''}><span class="ba-l"><b>${esc(l.rotulo)}</b>${l.direita ? `<small class="num">${semRS(esc(l.valor))}</small>` : ''}<b class="num">${semRS(esc(l.direita || l.valor))}</b></span>${barraFina(l.atual || 0, l.alvo, max)}${l.nota ? `<small>${esc(l.nota)}</small>` : ''}</${t}></li>`;
  }).join('')}</ul>`;
}

// As listas falam de dinheiro sem o "R$" (o cabeçalho e o número grande já dizem); a classe rg-v é o que o olho esconde (ui.js)
export const semRS = html => String(html).replace(/R\$[\s\u00a0]?([\d.]+(?:,\d+)?)/g, '<span class="rg-v">$1</span>');

// Linha de lista: { icone (HTML), marca: { attr, rotulo } (círculo que se marca), titulo, sub, valor, valorSub (HTML), attr (toque),
// acao: { rotulo, attr, principal, icone } }
export function linhaCv({ icone = '', marca = null, titulo, sub = '', valor = '', valorSub = '', attr = '', acao = null, classe = '' }) {
  const dentro = `${icone}<span class="li-txt"><b>${esc(titulo)}</b>${sub ? `<small>${sub}</small>` : ''}</span>${valor || valorSub ? `<span class="li-val"><b class="num">${semRS(valor)}</b>${valorSub ? `<small>${valorSub}</small>` : ''}</span>` : ''}`;
  const corpo = attr ? `<button type="button" class="li-corpo" ${attr}>${dentro}${acao || valor ? '' : ic(SETA, 'li-seta')}</button>` : `<span class="li-corpo">${dentro}</span>`;
  return `<li class="linha-cv${classe ? ` ${classe}` : ''}">${marca ? `<button type="button" class="li-marca" ${marca.attr} aria-label="${esc(`${marca.rotulo}: ${titulo}`)}"><i></i></button>` : ''}${corpo}${acao ? (acao.icone ? `<button type="button" class="li-acao redondo" aria-label="${esc(`${acao.rotulo}: ${titulo}`)}" title="${esc(acao.rotulo)}" ${acao.attr}>${ic(acao.icone)}</button>` : `<button type="button" class="li-acao${acao.principal ? ' principal' : ''}" ${acao.attr}>${esc(acao.rotulo)}</button>`) : ''}</li>`;
}
export const listaCv = linhas => (linhas.length ? `<ul class="lista-cv">${linhas.join('')}</ul>` : '');

// Um pedaço da tela, sem fundo nem borda: só junta o que é do mesmo assunto
export const blocoCv = (html, classe = '') => (html ? `<section class="bloco-cv${classe ? ` ${classe}` : ''}">${html}</section>` : '');

// Fileira de botões: [{ rotulo, attr, principal }]
export const acoesCv = botoes => (botoes.length ? `<div class="acoes-cv">${botoes.map(b => `<button type="button" class="${b.principal ? 'principal' : ''}" ${b.attr}>${esc(b.rotulo)}</button>`).join('')}</div>` : '');

// O dia na frente da linha; hoje em pêssego
export const diaCv = (dia, semana = '', hoje = false) => `<span class="dia-cv${hoje ? ' hoje' : ''}"><b>${esc(String(Number(dia)))}</b>${semana ? `<small>${esc(semana)}</small>` : ''}</span>`;

export { brl0 };
