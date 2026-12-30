// A casca do app (nasceu no Carvão, v9.18; Meia-noite desde a v11.4 e a única interface desde a v11.5). Funções puras:
// os destinos da barra, os números do topo de cada tela, o HTML do topo, da barra e da abertura.
import { brl, brl0, esc } from './graficos.js';
import { posicao, reserva } from './carteira.js';
import { alocacaoVsAlvo } from './estrategia.js';
import { resultadoDoMes, valorPorFonte } from './investimentos.js';
import { emTransito } from './liquidez.js';
import { contexto, mesDeHoje } from './resumo.js';
import { livreDeVerdade, metaDoCartao } from './indicadores.js';
import { limiteDoCartao } from './cartao.js';
import { caixaHoje, hojeBrasil } from './lancamentos.js';
import { planoSalario } from './v12.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const pad = n => String(n).padStart(2, '0');

// A barra: Hoje · Mês · Patrimônio · Plano · Mais · ＋ (v12.0; o ＋ na ponta desde a v12.2; o Cartão mora no Mês desde a v11.1). O menu (⋯) continua no
// topo, ao lado da busca e do olho
export const DESTINOS = [
  { id: 'hoje', aba: 'inicio', nome: 'Hoje', icone: '<path d="M4 10.5 12 4l8 6.5V20H4z"/>' },
  { id: 'mes', aba: 'mes', nome: 'Mês', icone: '<path d="M5 8.5V7a2 2 0 0 1 2-2h10"/><rect x="4" y="8.5" width="16" height="10.5" rx="2.5"/><path d="M16 13.75h.01"/>' },
  { id: 'patrimonio', aba: 'carteira', nome: 'Patrimônio', icone: '<path d="M4 19V5M4 19h16M8 15l3-4 3 2 5-6"/>' },
  { id: 'plano', aba: 'analises', nome: 'Plano', icone: '<path d="M10 6h10M10 12h10M10 18h10M4 6l1.2 1.2L7.5 5M4 12l1.2 1.2L7.5 11M4 18l1.2 1.2L7.5 17"/>' },
  // v12.0: as ferramentas para agir (salário, sobra, e se, resumo do mês, limite do cartão) e o caminho para o menu
  { id: 'mais', aba: 'mais', nome: 'Mais', icone: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/>' },
];
const MAIS = '<circle cx="5.5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18.5" cy="12" r="1.4"/>';

function saudacao(agora) {
  const h = Number(agora.toLocaleString('en-US', { timeZone: 'America/Sao_Paulo', hour: 'numeric', hourCycle: 'h23' }));
  return h >= 5 && h < 12 ? 'Bom dia' : h >= 12 && h < 18 ? 'Boa tarde' : 'Boa noite'; // madrugada é "Boa noite"
}

// { titulo, sub, eyebrow, valor (número ou null), pilulas }
export function numerosDoTopo(aba, m, dados, cart, agora = new Date()) {
  const ctx = contexto(dados, agora);
  // v11.19: o dia de hoje de verdade (não o último dia dos dados): com o mês ainda aberto depois da virada, o que liquidou
  // e os passos atrasados são os de hoje — o mesmo dia das telas e do Conferir com o banco
  const hoje = hojeBrasil(agora);
  const c = m?.c || {};
  const sub = `${MESES[ctx.mes - 1].slice(0, 3)} · ${ctx.mesPassou ? 'falta fechar' : (n => (n > 1 ? `faltam ${n} dias` : n ? 'falta 1 dia' : 'último dia'))(ctx.dias - ctx.diaHoje)}`;
  const base = { titulo: saudacao(agora), sub, eyebrow: '', valor: null, pilulas: [] };
  if (aba === 'inicio') {
    if (ctx.mesPassou) return { ...base, eyebrow: `Falta fechar ${MESES[ctx.mes - 1]}` };
    // v11.0: o "Livre de verdade" — a sobra do mês já tem dono (os aportes do plano); livre é o que cabe no cartão
    if (m?.c) {
      const l = livreDeVerdade(m, dados, cart, ctx), mt = metaDoCartao(c, dados);
      if (l.cartao) return { ...base, eyebrow: l.cartao.passou ? 'O cartão passou da meta' : 'Livre para gastar até a fatura fechar', valor: l.cartao.passou ? -l.cartao.passou : l.valor, detalhe: 'det-livre',
        pilulas: [...(l.cartao.passou ? (mt ? [`Até ${brl0(mt.porDia)} por dia fecha em ${brl0(mt.alvo)}`] : []) : [`${brl(l.cartao.porDia)} por dia`]), l.planoPassa ? { texto: `Faltam ${brl(l.planoPassa)} para os aportes do plano caberem`, tom: 'ruim' } : 'O resto do mês já tem destino'] };
      return { ...base, eyebrow: 'Livre para gastar', valor: l.valor, detalhe: 'det-livre', pilulas: l.aportes ? ['Já sem os aportes do plano'] : [] };
    }
    const falta = ctx.dias - ctx.diaHoje, porDia = falta > 0 ? c.saldo / falta : c.saldo;
    return { ...base, eyebrow: 'Dá para gastar até o fim do mês', valor: c.saldo, pilulas: [`Hoje ${brl(porDia)}`, `Semana ${brl(porDia * Math.min(7, Math.max(1, falta)))}`] };
  }
  if (aba === 'carteira') {
    if (!cart) return { ...base, eyebrow: 'Carteira ainda não carregada' };
    const p = posicao(cart), r = resultadoDoMes(cart);
    const mercado = Number(r?.mercado) || 0;
    let s = { estado: null, fiel: null };
    try { s = saudeCarteira(alocacaoVsAlvo(cart), reserva(cart)); } catch { /* carteira sem estratégia */ }
    const tom = { Saudável: 'bom', Atenção: 'atencao', 'Fora do plano': 'ruim' }[s.estado];
    // v10.0.1: a data dos valores (as atualizações automáticas), não a última data oficial do Claude — "posição de 13/11"
    // com valores de 19/11 confundia
    const liq = emTransito(dados, cart, hoje); // v11.7: compras que o banco ainda não mostra (já contam aqui)
    const dv = [p.data, ...Object.values(p.h?.ativos_atualizado_em || {})].filter(d => /^\d{4}-\d{2}-\d{2}/.test(d || '')).sort().pop() || p.data;
    return { ...base, titulo: 'Patrimônio', sub: `valores de ${dv.slice(8, 10)}/${dv.slice(5, 7)}`, eyebrow: 'Patrimônio investido', valor: p.total,
      fontes: valorPorFonte(cart), // v9.30: Itaú e Binance logo embaixo do total
      pilulas: [...(s.estado ? [{ texto: { Saudável: 'Carteira saudável', Atenção: 'Carteira pede atenção' }[s.estado] || s.estado, tom }] : []), { texto: `${brl(Math.abs(mercado))} no mês`, seta: mercado < 0 ? 'cai' : 'sobe' }, ...(s.fiel != null ? [`${s.fiel}% fiel ao alvo`] : []), ...(liq.aporte ? [`${brl(liq.aporte)} a liquidar`] : [])] }; // v11.6.2: rótulos que dizem de quê
  }
  if (aba === 'cartao') {
    const limite = limiteDoCartao(dados);
    const dia = dados.calendario?.faturaCartao;
    const prox = ctx.mes === 12 ? 1 : ctx.mes + 1;
    return { ...base, titulo: 'Cartão', eyebrow: `Fatura de ${MESES[ctx.mes - 1]} até agora`, valor: c.itau,
      pilulas: [limite && c.itau > limite ? { texto: `${brl(c.itau - limite)} acima da meta`, tom: 'ruim' } : `Cabem ${brl(Math.max(0, limite - c.itau))}`, ...(dia ? [`Vence ${pad(dia)}/${pad(prox)}`] : [])] };
  }
  if (aba === 'mes' && Array.isArray(m?.tl?.porDia) && m.tl.porDia.length && Number.isFinite(c.caixa)) {
    // v9.25: o Caixa também responde no topo — o saldo de hoje, o pior ponto daqui em diante e como o mês fecha
    // v13.1: com o mês virado, o mês de hoje (projeção), nunca um dia que já passou
    const novo = mesDeHoje(m, ctx), porDia = novo?.porDia || m.tl.porDia;
    const futuro = porDia.filter(p => p.dia >= (novo?.dia || ctx.diaHoje));
    const min = (futuro.length ? futuro : porDia).reduce((a, p) => (p.saldo < a.saldo ? p : a));
    const fim = porDia[porDia.length - 1];
    // v11.6.3 (bug do Bruno): na conta = só o confirmado até hoje, como o banco e o "Conferir com o saldo do banco". A
    // v11.1 usava a agenda do dia, que soma também o "a receber": voltar uma entrada para "a receber" não mudava nada
    // v11.8: mais o aporte que o banco ainda não tirou da conta (o mesmo número do Conferir com o banco)
    const hj = hoje, tr = emTransito(dados, cart, hj);
    const valor = Math.round((caixaHoje(dados, hj) + tr.aporte) * 100) / 100;
    const sai = tr.itens.filter(i => i.tipo === 'aporte').map(i => i.ate).sort()[0];
    return { ...base, titulo: 'Mês', eyebrow: 'Na conta hoje', valor,
      pilulas: [...(tr.aporte ? [`${brl(tr.aporte)} de aporte sai ${sai.slice(8, 10)}/${sai.slice(5, 7)}`] : []), `${min.saldo < 0 ? 'Fica negativa' : 'Menor saldo'} ${brl(min.saldo)} no dia ${min.dia}`, `${novo ? `Fecha ${MESES[novo.mes - 1]}` : 'Fecha'} com ${brl(fim.saldo)}`] };
  }
  if (aba === 'analises') {
    // v11.3: o Plano responde no topo com os passos feitos do plano; a nota de saúde saiu
    const ps = cart?.plano_acao?.passos || [], hj = hoje;
    const total = ps.filter(p => !/cancel/i.test(p.status || '')).length, feitos = ps.filter(p => /conclu/i.test(p.status || '')).length;
    const pend = ps.filter(p => !/conclu|decidid|cancel/i.test(p.status || '')), atras = pend.filter(p => String(p.quando || '').slice(0, 10) && String(p.quando).slice(0, 10) < hj).length;
    const prox = pend.map(p => String(p.quando || '').slice(0, 10)).filter(q => q >= hj).sort()[0];
    return { ...base, titulo: 'Plano', eyebrow: total ? 'Passos do plano feitos' : 'Plano', valor: null, numeroTexto: total ? String(feitos) : '', numeroSufixo: total ? ` de ${total}` : '',
      pilulas: [atras ? { texto: `${atras} ${atras === 1 ? 'atrasado' : 'atrasados'}`, tom: 'ruim' } : '', prox ? `Próximo: ${prox.slice(8, 10)}/${prox.slice(5, 7)}` : ''].filter(Boolean) };
  }
  if (aba === 'mais') {
    // v12.0: o Mais responde no topo se o salário paga o mês (a meta de lá)
    let ps = null;
    try { ps = ctx.mesPassou ? null : planoSalario(m, dados); } catch { /* sem motor */ }
    // v14.1: um número no topo, como nas outras abas
    return ps ? { ...base, titulo: 'Mais', eyebrow: ps.fecha ? 'Sobra só com o salário, no ritmo' : 'Falta para o salário pagar o mês', valor: ps.fecha ? ps.saldo : ps.falta,
      pilulas: [{ texto: `${brl(ps.proj)} em variáveis no ritmo`, tom: ps.fecha ? 'bom' : 'ruim' }, `Meta: até ${brl(ps.teto)}`] } : { ...base, titulo: 'Mais', eyebrow: 'Para agir no mês', pilulas: [] };
  }
  const nomes = { mes: 'Mês' };
  return { ...base, titulo: nomes[aba] || base.titulo, sub: '' };
}

const ic = d => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;

// pílula do topo: texto, ou { texto, seta: 'sobe'|'cai' } (seta desenhada) ou { texto, tom } (estado: ícone + texto)
const ESTADOS = {
  ruim: '<circle cx="12" cy="12" r="9" fill="currentColor" stroke="none"/><path d="M12 7.6v5.2M12 16.4v.01" style="stroke:var(--cv-tinta)" stroke-width="2.6"/>',
  atencao: '<circle cx="12" cy="12" r="9" fill="currentColor" stroke="none"/><path d="M12 7.6v5.2M12 16.4v.01" style="stroke:var(--cv-tinta)" stroke-width="2.6"/>',
  bom: '<circle cx="12" cy="12" r="9" fill="currentColor" stroke="none"/><path d="m8 12.3 2.8 2.8L16.2 9.6" style="stroke:var(--cv-tinta)" stroke-width="2.4"/>',
};
const SETAS = { sobe: '<path d="M12 18V6M7 11l5-5 5 5"/>', cai: '<path d="M12 6v12M7 13l5 5 5-5"/>' };
const pilula = p => (typeof p === 'string' ? `<span>${esc(p)}</span>`
  : `<span class="${p.seta || (p.tom ? `tom-${p.tom}` : '')}">${p.seta ? ic(SETAS[p.seta]) : p.tom ? ic(ESTADOS[p.tom] || ESTADOS.atencao) : ''}${esc(p.texto)}</span>`);

export function htmlTopoCarvao(info, { esconder = false } = {}) {
  let numero = '';
  if (info.valor != null) {
    const [inteiro, cent] = brl(info.valor).split(',');
    numero = `<b class="hero-valor topo-num num">${esc(inteiro)}${esconder || !cent ? '' : `<span class="cent">,${esc(cent)}</span>`}</b>`;
  } else if (info.numeroTexto) {
    numero = `<b class="topo-num num">${esc(info.numeroTexto)}${info.numeroSufixo ? `<span class="cent">${esc(info.numeroSufixo)}</span>` : ''}</b>`;
  }
  return `<header class="topo-carvao">
    <img class="topo-assinatura" src="icons/logo.svg" alt="">
    <div class="topo-linha">
      <div class="topo-oi"><b>${esc(info.titulo)}</b>${info.sub ? `<span>${esc(info.sub)}</span>` : ''}</div>
      <div class="topo-botoes">
        <button type="button" class="topo-btn" id="appBusca" aria-label="Buscar no app">${ic('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>')}</button>
        <button type="button" class="topo-btn" data-olho aria-label="Esconder os valores" aria-pressed="false">${ic('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>')}</button>
        <button type="button" class="topo-btn" id="appMenu" aria-label="Menu: contas, análises e configurações">${ic(MAIS)}</button>
      </div>
    </div>
    ${info.eyebrow ? `<p class="topo-eyebrow">${esc(info.eyebrow)}</p>` : ''}
    ${info.detalhe && numero ? `<button type="button" class="topo-num-btn" data-detalhe="${esc(info.detalhe)}" aria-label="Por que este número">${numero}</button>` : numero}
    ${info.fontes?.length ? `<p class="topo-fontes">${info.fontes.map(f => `<span>${esc(f.nome)} <b class="num">${esc(brl(f.valor))}</b></span>`).join('')}</p>` : ''}
    ${info.pilulas.length ? `<div class="topo-pilulas">${info.pilulas.map(pilula).join('')}</div>` : ''}
  </header>
  <!-- v9.21: fora do header (o overflow dele escondia o cabeçalho fixo) -->
  <div class="topo-mini" aria-hidden="true"><span>${esc(info.eyebrow || info.titulo)}</span>${info.valor != null ? `<b class="num">${esc(brl(info.valor))}</b>` : info.numeroTexto ? `<b class="num">${esc(info.numeroTexto)}${esc(info.numeroSufixo || '')}</b>` : ''}</div>`;
}

// v12.2: o ＋ entende a tela — no Patrimônio e no Plano ele abre o que é de investimento (e "Outros" leva ao de sempre)
export function opcoesDoMais(aba, { temCartao = true, temCarteira = false, todos = false } = {}) {
  if (!todos && (aba === 'carteira' || aba === 'analises') && temCarteira) return ['aporte', 'resgate', 'dividendo', 'valores', 'outros'];
  return [temCartao && 'cartao', 'pix', 'entrada', temCarteira && 'investir', temCartao && 'sms'].filter(Boolean);
}
export const DICA_MAIS = { inicio: 'Lançar', mes: 'Lançar gasto', carteira: 'Aportar', analises: 'Aportar', mais: 'Lançar' };
// v12.2: o leque do ＋ — onde cada opção fica em volta do botão (x para o lado, y para cima, em px, a partir do centro dele).
// Com o ＋ no meio: meia-lua acima dele, da esquerda para a direita. Com o ＋ na ponta direita (o Bruno escolheu, 16/12): uma
// pilha de pílulas subindo dele, alinhadas pela direita, a primeira opção mais perto do polegar (o arco ali parecia uma escada).
export function posicoesLeque(n, { lado = 'meio' } = {}) {
  if (lado === 'direita') return Array.from({ length: n }, (_, i) => ({ x: 0, y: 72 + i * 62 }));
  const [de, ate, rx, ry, base] = [168, 12, 136, 118, 52];
  if (n <= 1) return [{ x: 0, y: base + ry }];
  return Array.from({ length: n }, (_, i) => {
    const a = Math.PI * (de - ((de - ate) * i) / (n - 1)) / 180;
    return { x: Math.round(Math.cos(a) * rx), y: Math.round(base + Math.sin(a) * ry) };
  });
}

// v12.2: a gota — o destaque da aba estica e escorre até a aba tocada. A barra é redesenhada a cada troca de aba,
// então a gota nasce onde estava e anda até a aba nova.
let gotaAntes = null;
export function posicionarGota(raiz) {
  const nav = raiz?.querySelector('.v10-nav'), g = nav?.querySelector('.v10-gota'), alvo = nav?.querySelector('.v10-aba.on svg');
  if (!g || !alvo || !nav.offsetWidth || getComputedStyle(g).display === 'none') return;
  const n = nav.getBoundingClientRect(), s = alvo.getBoundingClientRect();
  const novo = { l: s.left - n.left - nav.clientLeft, r: n.right - s.right - nav.clientLeft, t: s.top - n.top - nav.clientTop, h: s.height };
  g.style.top = `${novo.t}px`; g.style.height = `${novo.h}px`;
  if (gotaAntes && Math.abs(gotaAntes.l - novo.l) > 1) {
    g.style.transition = 'none'; g.style.left = `${gotaAntes.l}px`; g.style.right = `${gotaAntes.r}px`;
    void g.offsetWidth; // o navegador guarda o ponto de partida antes de andar
    g.classList.toggle('pra-esq', novo.l < gotaAntes.l);
    g.style.transition = '';
  }
  g.style.left = `${novo.l}px`; g.style.right = `${novo.r}px`;
  gotaAntes = novo;
}
// v12.2: ao trocar de aba, um balão diz o que o ＋ faz ali — só nas 3 primeiras vezes de cada aba (depois cansa)
export function dicaDoMais(raiz, aba) {
  const d = raiz?.querySelector('.v10-dica');
  if (!d || !DICA_MAIS[aba]) return;
  let vistas = {};
  try { vistas = JSON.parse(localStorage.getItem('lastro-dica-mais') || '{}'); } catch { /* sem memória: mostra */ }
  if ((vistas[aba] || 0) >= 3) return;
  vistas[aba] = (vistas[aba] || 0) + 1;
  try { localStorage.setItem('lastro-dica-mais', JSON.stringify(vistas)); } catch { /* fica só nesta vez */ }
  const mais = raiz.querySelector('#appLancar');
  if (mais && mais.offsetParent === d.offsetParent) d.style.left = `${mais.offsetLeft + mais.offsetWidth / 2}px`; // em cima do ＋ dentro da barra; fora dela o CSS alinha
  d.textContent = `No +: ${DICA_MAIS[aba]}`;
  requestAnimationFrame(() => d.classList.add('ver'));
  setTimeout(() => d.classList.remove('ver'), 1700);
}

// o ＋ (#appLancar) só no celular de quem publica. v12.2: ele vem depois das abas — no celular é um botão redondo na ponta
// direita, fora da pílula das abas (o Bruno escolheu, 16/12); no computador o CSS o põe no alto da barra lateral
export function htmlNavV10(aba, { lancar = false } = {}) {
  const abaAtual = aba === 'cartao' ? 'mes' : aba; // o Cartão mora no Mês: sem isso a barra encolhida ficava vazia (nada para tocar)
  const botao = d => `<button type="button" class="aba v10-aba ${d.aba === abaAtual ? 'on' : ''}" data-aba="${d.aba}" aria-current="${d.aba === abaAtual ? 'page' : 'false'}">${ic(d.icone)}<span>${d.nome}</span></button>`; // v9.28: o nome à vista
  const meio = lancar ? `<button type="button" class="v10-mais" id="appLancar" aria-label="Lançar" aria-haspopup="dialog">${ic('<path d="M12 5v14M5 12h14"/>')}</button>` : '';
  return `<nav class="abas v10-nav${lancar ? ' com-lancar' : ''}" aria-label="Seções"><span class="v10-gota" aria-hidden="true"></span>${lancar ? '<span class="v10-dica" aria-hidden="true"></span>' : ''}${DESTINOS.map(botao).join('')}${meio}</nav>`;
}

// ---------- v9.20 (etapa 3): o Cartão — composição da fatura até a meta do mês ----------
// Junta o que eram o destaque da Fatura (barra) e o cartão "Até o limite" (o topo já mostra o valor da fatura).
export function htmlComposicaoV10({ c = {}, limite = 0 }) {
  const itau = c.itau || 0, total = Math.max(limite, itau);
  if (!total) return '';
  const livre = Math.max(0, limite - itau);
  const pct = v => +((Math.max(0, v) / total) * 100).toFixed(1);
  const partes = [['p1', 'Parcelas', c.parcelas || 0], ['p2', 'Fixos', c.agendado || 0], ['p3', 'Gastos do mês', c.gastoLivre || 0]];
  const acima = limite && itau > limite; // v14.1: quanto passou e o ritmo estão nas linhas de cima; aqui, só do que é feita
  return `<section class="comp-v10">
    <div class="comp-barra-v10" role="img" aria-label="Composição da fatura">${partes.map(([k, , v]) => `<i class="${k}" style="width:${pct(v)}%"></i>`).join('')}${livre > 0 ? `<i class="livre" style="width:${pct(livre)}%"></i>` : ''}${acima ? `<b class="marca-v10" style="left:${pct(limite)}%"></b>` : ''}</div>
    <ul class="comp-legenda-v10">${partes.map(([k, n, v]) => `<li><i class="${k}"></i>${n}<b>${esc(brl(v))}</b></li>`).join('')}</ul>
  </section>`;
}

// ---------- v9.21 (etapa 4): "os investimentos vão bem?" — o quanto a carteira segue a estratégia ----------
// fiel = 100 − metade da soma das distâncias entre o % de cada classe e o alvo (0 = tudo no lugar errado, 100 = no alvo).
// Saudável ≥ 90; Atenção ≥ 75 (ou reserva de emergência incompleta); abaixo disso, Fora do plano.
export function saudeCarteira(aloc, res) {
  if (!aloc?.linhas?.length) return { estado: null, fiel: null };
  const fora = aloc.linhas.reduce((t, l) => t + Math.abs((Number(l.pct) || 0) - (Number(l.alvo) || 0)), 0) / 2;
  const fiel = Math.max(0, Math.min(100, Math.round(100 - fora)));
  const reservaCheia = !res || !(res.alvo > 0) || res.atual >= res.alvo;
  const estado = fiel >= 90 && reservaCheia ? 'Saudável' : fiel >= 75 ? 'Atenção' : 'Fora do plano';
  return { estado, fiel };
}

// ---------- v9.23 (etapa 6): a abertura — a marca acesa (anéis que acendem um por um), a saudação e a digital embaixo ----------
// Os ids são os da trava de sempre (mostrarTrava liga os mesmos eventos): destravar, usarSenha, formTrava, senhaTrava, erroTrava.
const DIGITAL = '<path d="M7.5 18.5c1.3-1.7 2-3.9 2-6.5a2.5 2.5 0 0 1 5 0c0 1-.1 2-.3 3"/><path d="M5 15.5c.6-1.1 1-2.3 1-3.5a6 6 0 0 1 10.6-3.9"/><path d="M18.4 10.5c.1.5.1 1 .1 1.5 0 2.8-.7 5.3-1.9 7.4"/><path d="M12 12c0 3.3-1 6.2-2.6 8.3"/><path d="M14.6 17.5c-.4 1.3-1 2.5-1.7 3.5"/>';
// v14.2: no iPhone é o Face ID, não a digital
const ROSTO = '<path d="M4 8V6a2 2 0 0 1 2-2h2"/><path d="M16 4h2a2 2 0 0 1 2 2v2"/><path d="M20 16v2a2 2 0 0 1-2 2h-2"/><path d="M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M9 9.5v1"/><path d="M15 9.5v1"/><path d="M12 9.5v3h-.8"/><path d="M9.2 15.2a4.2 4.2 0 0 0 5.6 0"/>';
export function htmlAberturaV10({ soSenha = false, rosto = false, agora = new Date(), usuario = '' } = {}) {
  // v9.27 (pedido do Bruno): sem o pedido automático da digital e sem o botão dela — a tela inteira (marca, anéis,
  // saudação) é o botão; tocar chama a digital. Só a senha da família continua como link. v11.6 (Bruno): o ícone sem o
  // fundo quadrado (icons/marca.svg), solto dentro dos anéis
  const marca = `<span class="abertura-marca">
      <i class="anel-v10 a1"></i><i class="anel-v10 a2"></i><i class="anel-v10 a3"></i>
      <img class="marca-solta" src="icons/marca.svg" alt="">
    </span>
    <span class="abertura-oi">${esc(saudacao(agora))}</span>`;
  return `<div class="abertura-v10">
    ${soSenha ? `<div class="abertura-toque">${marca}<span class="abertura-sub">Digite a senha da família para abrir.</span></div>`
      : `<button type="button" class="abertura-toque" id="destravar" aria-label="Abrir o Lastro com ${rosto ? 'o Face ID' : 'a digital'}">${marca}<span class="abertura-dica">${ic(rosto ? ROSTO : DIGITAL)}</span></button>`}
    <div class="abertura-acoes">
      ${soSenha ? '' : `<p class="abertura-sub" id="avisoTrava" role="status" hidden>Não abriu. Toque de novo ou entre com a senha da família. Se a chave sumiu, entre com a senha e refaça em menu › Configurações › Proteção do app.</p>`}
      <form id="formTrava"${soSenha ? '' : ' hidden'}>
        ${usuario}
        <label for="senhaTrava">Senha da família</label>
        <input class="campo mono" id="senhaTrava" name="password" type="password" autocomplete="current-password" autocapitalize="off" spellcheck="false" required>
        <p class="erro" id="erroTrava"></p>
        <button class="btn prim">Destrancar com a senha</button>
      </form>
      ${soSenha ? '' : '<button type="button" class="link" id="usarSenha">Usar a senha da família</button>'}
    </div>
  </div>`;
}
