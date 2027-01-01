// v15.0 — "Régua": as peças que toda tela usa em cima das listas (docs/superpowers/specs/2026-12-31-regua-design.md; DESIGN.md).
// O número grande, o gráfico com o eixo de tracinhos e a agulha em hoje, e os até 3 fatos. Puro: recebe dados prontos e devolve
// HTML. As posições são em % (o gráfico estica com a tela) e o texto é HTML, nunca encolhe. Não importa do app.js nem das telas.
import { brl, esc } from './graficos.js';

const p1 = v => +v.toFixed(2);
// Valor sem o "R$" (o rótulo já diz que é dinheiro). Sempre por aqui: o olho esconde o que tem a classe rg-v (ui.js, mascarar)
export const semCifra = (v, { sinal = false, centavos = false } = {}) => {
  const t = Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: centavos ? 2 : 0, maximumFractionDigits: centavos ? 2 : 0 });
  return `${v < 0 && !/^0(,00)?$/.test(t) ? '−' : sinal && v > 0 ? '+' : ''}${t}`;
};
export const valorCv = (v, o) => `<span class="rg-v">${semCifra(v, o)}</span>`;
// "2,1 mil" e "183 mil": os rótulos dentro do gráfico
export const emMil = v => { const a = Math.abs(v); return `${v < 0 ? '−' : ''}${a >= 1000 ? `${(a / 1000).toLocaleString('pt-BR', { maximumFractionDigits: a >= 100000 ? 0 : 1 })} mil` : semCifra(a)}`; };

// O número da tela: "R$" e centavos pequenos no alto. O texto inteiro continua igual ao de brl(v).
export function numeroCv(v, { esconder = false } = {}) {
  const [, antes, inteiro, cent] = brl(v).match(/^(\D*)([\d.]+)(?:,(\d\d))?$/);
  return `<b class="topo-num num" data-tam="${inteiro.length > 9 ? 'gg' : inteiro.length > 6 ? 'g' : ''}"><small>${esc(antes)}</small><span class="hero-valor rg-v" data-num="${v}">${inteiro}</span>${esconder || !cent ? '' : `<small class="cent">,${cent}</small>`}</b>`;
}

// Até 3 fatos: { rotulo, valor (HTML pronto), attr (toque), tom }
export const fatosCv = l => (l.length ? `<div class="fatos-cv">${l.slice(0, 3).map(f => {
  const t = f.attr ? 'button' : 'div';
  return `<${t}${f.attr ? ` type="button" ${f.attr}` : ''}><small>${esc(f.rotulo)}</small><b class="num${f.tom ? ` ${f.tom}` : ''}">${f.valor}</b>${f.sub ? `<small>${esc(f.sub)}</small>` : ''}</${t}>`;
}).join('')}</div>` : '');

// O eixo: um tracinho por passo, de ponta a ponta da tela; maior onde há rótulo. partes: tracinhos entre dois pontos
function regua(n, rotulos, hoje, partes, meio, marcada = -1) {
  const X = i => (meio ? ((i + 0.5) / n) * 100 : n > 1 ? (i / (n - 1)) * 100 : 50), passo = (meio ? 100 / n : 100 / Math.max(1, n - 1)) / partes, ini = X(0);
  let t = '';
  for (let k = Math.ceil((-12 - ini) / passo); ini + k * passo <= 112; k++) {
    const i = k / partes, dentro = i >= 0 && i <= n - 1, grande = dentro && Number.isInteger(i) && rotulos[i] != null;
    if (dentro && i === hoje) continue; // ali passa a agulha
    t += `<i class="${grande ? 'g' : dentro ? '' : 'f'}" style="left:${p1(ini + k * passo)}%"></i>`;
  }
  const r = Object.entries(rotulos).map(([i, x]) => `<small class="${Number(i) === hoje ? 'hoje' : Number(i) === marcada ? 'on' : ''}${X(Number(i)) > 97 && String(x).length > 3 ? ' fim' : X(Number(i)) < 3 && String(x).length > 3 ? ' ini' : ''}" style="left:${p1(X(Number(i)))}%">${esc(x)}</small>`).join('');
  return { X, html: `<div class="rg-eixo" aria-hidden="true">${t}${r}</div>` };
}
const texto = (x, y, t, lado = 'meio', cls = '') => `<span class="rg-txt ${lado}${cls ? ` ${cls}` : ''}" style="left:${p1(x)}%;top:${p1(y)}%">${t}</span>`;
const botao = (d, estilo) => `<${d.attr ? 'button type="button"' : 'span'} class="rg-toque" ${d.attr || ''} data-dica="${esc(d.dica || '')}"${d.attr ? ` aria-label="${esc(d.dica || '')}"` : ''} style="${estilo}"></${d.attr ? 'button' : 'span'}>`;

// Uma linha no tempo. pontos: [{ v, dica, attr }]; degraus: o valor vale o dia inteiro (saldo, gasto); até `hoje` cheia, depois
// tracejada; outra: [valores] = uma segunda linha, mais apagada; alvo: [de, até] = a reta do ritmo; textos: [{ i, v, t (HTML), lado: 'dir'|'esq'|'meio', forte, baixo, cima }]; canto: frase no alto
export function linhaRegua({ pontos, hoje = null, degraus = false, alvo = null, rotulos = {}, textos = [], canto = '', de = null, ate = null, rotulo = 'Gráfico', partes = 1, outra = null }) {
  if (pontos.length < 2) return '';
  const vs = [...pontos.map(p => p.v), ...(outra || [])].filter(Number.isFinite), n = pontos.length;
  const mx = ate ?? Math.max(...vs, ...(alvo || [])), mn = de ?? Math.min(0, ...vs), Y = v => 100 - ((v - mn) / (mx - mn || 1)) * 100;
  const { X, html } = regua(n, rotulos, hoje, partes, false);
  const caminho = (a, b, valor = i => pontos[i].v) => { let d = '', ant = null; for (let i = a; i <= b; i++) { const v = valor(i); if (!Number.isFinite(v)) continue; const y = p1(Y(v)), x = p1(X(i)); d += ant == null ? `M${x} ${y}` : degraus ? `H${x}V${y}` : `L${x} ${y}`; ant = y; } return d; };
  const h = hoje == null ? n - 1 : hoje, larg = 100 / (n - 1);
  return `<div class="rg" role="group" aria-label="${esc(rotulo)}"><div class="rg-area">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${mn < 0 ? `<path class="rg-zero" d="M0 ${p1(Y(0))}H100"/>` : ''}${alvo ? `<path class="rg-alvo" d="M0 ${p1(Y(alvo[0]))}L100 ${p1(Y(alvo[1]))}"/>` : ''}${outra ? `<path class="rg-linha outra" d="${caminho(0, n - 1, i => outra[i])}"/>` : ''}<path class="rg-linha" d="${caminho(0, h)}"/>${h < n - 1 ? `<path class="rg-linha prev" d="${caminho(h, n - 1)}"/>` : ''}</svg>
    ${hoje == null ? '' : `<i class="rg-agulha" style="left:${p1(X(h))}%"></i>${Number.isFinite(pontos[h].v) ? `<i class="rg-ponto" style="left:${p1(X(h))}%;top:${p1(Y(pontos[h].v))}%"></i>` : ''}`}
    ${textos.map(t => texto(X(t.i), Y(t.v), t.t, t.lado, [t.forte && 'forte', t.baixo && 'baixo', t.cima && 'cima'].filter(Boolean).join(' '))).join('')}${canto ? `<span class="rg-canto">${canto}</span>` : ''}
    ${pontos.map((p, i) => (p.dica ? botao(p, `left:${p1(X(i) - larg / 2)}%;width:${p1(larg)}%;--y:${p1(Y(p.v))}`) : '')).join('')}</div>${html}</div>`;
}

// Colunas. itens: [{ rotulo, valor, partes?: [[classe, valor]], dica, attr, marcada, prevista }]; hoje = o índice da agulha; meta = a linha
// tracejada; com mais de `cabem` colunas, a faixa rola de lado (classe rg-rola; o app.js deixa a escolhida à vista)
export function colunasRegua({ itens, hoje = null, meta = 0, textoMeta = '', cabem = 12, rotulo = 'Gráfico', formato = emMil }) {
  if (!itens.length) return '';
  const n = itens.length, mx = Math.max(meta * 1.12, ...itens.map(i => i.valor), 1), mn = Math.min(0, ...itens.map(i => i.valor)), T = mx - mn, Y = v => 100 - ((v - mn) / T) * 100;
  const { X, html } = regua(n, Object.fromEntries(itens.map((x, i) => [i, x.rotulo])), hoje, 4, true, itens.findIndex(x => x.marcada)), w = 100 / n, zero = Y(0);
  const praEsq = i => i > n - 3 || (hoje != null && i === hoje - 1 && i > 0); // o valor não passa por cima da agulha
  const topo = i => { const v = itens[i]?.valor; return v == null || v < 0 ? zero : Y(v); };
  const cols = itens.map((it, i) => {
    const alt = Math.abs(it.valor) / T * 100, soma = (it.partes || []).reduce((s, [, v]) => s + v, 0) || 1;
    const dentro = (it.partes || []).filter(([, v]) => v > 0).map(([c, v]) => `<b class="${c}" style="height:${p1((v / soma) * 100)}%"></b>`).join('');
    const cls = [it.marcada && 'on', it.prevista && 'prev', it.partes ? 'pilha' : '', it.valor < 0 && 'neg'].filter(Boolean).join(' ');
    return `<i class="rg-col ${cls}" style="left:${p1(X(i))}%;top:${p1(it.valor < 0 ? zero : zero - alt)}%;height:${p1(Math.max(alt, 0.8))}%">${dentro}</i>`
      + (it.marcada ? texto(X(i), praEsq(i) ? Math.min(topo(i), topo(i - 1), topo(i - 2)) : Math.min(topo(i), topo(i + 1), topo(i + 2)), `<span class="rg-v">${formato(it.valor)}</span>`, praEsq(i) ? 'esq' : 'dir', 'forte alto') : '') + botao(it, `left:${p1(X(i) - w / 2)}%;width:${p1(w)}%`);
  }).join('');
  const corpo = `<div class="rg-area">${hoje == null ? '' : `<i class="rg-agulha" style="left:${p1(X(hoje))}%"></i>`}${mn < 0 ? `<i class="rg-base" style="top:${p1(zero)}%"></i>` : ''}${meta ? `<i class="rg-meta" style="top:${p1(Y(meta))}%"></i>` : ''}${cols}</div>${html}`;
  return `<div class="rg" role="group" aria-label="${esc(rotulo)}">${meta && textoMeta ? `<span class="rg-meta-txt" style="--y:${p1(Y(meta))}">${textoMeta}</span>` : ''}<div class="rg-rola"${n > cabem ? ' data-rola' : ''}><div class="rg-faixa"${n > cabem ? ` style="--n:${n}"` : ''}>${corpo}</div></div></div>`;
}

// Barra fina com o alvo: uma parte de um todo contra a meta dela
export const barraFina = (v, alvo, max) => `<i class="bf-cv" aria-hidden="true"><i style="width:${p1(Math.max(0, Math.min(100, (v / (max || 1)) * 100)))}%"></i>${alvo == null ? '' : `<em style="left:${p1(Math.min(100, (alvo / (max || 1)) * 100))}%"></em>`}</i>`;
