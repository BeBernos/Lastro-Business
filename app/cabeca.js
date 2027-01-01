// v15.0 — "Régua": o alto de cada tela, sempre igual: o número, uma frase, um gráfico e até 3 fatos. Os números vêm de
// numerosDoTopo (v10.js) e das contas de sempre; aqui só se junta e escolhe o que mostrar. Puro. Não importa do app.js.
import { brl, brl0, esc } from './graficos.js';
import { reserva } from './carteira.js';
import { cartaoDoMes, limiteDoCartao } from './cartao.js';
import { alocacaoVsAlvo } from './estrategia.js';
import { aportePlanejado, resumoMeses, ritmoLivre } from './indicadores.js';
import { resultadoDoMes } from './investimentos.js';
import { colunasRegua, emMil, linhaRegua, semCifra, valorCv } from './regua.js';
import { contexto, mesDeHoje } from './resumo.js';
import { cabecaDoImovel } from './telaImovel.js';
import { cabecaDoIR } from './telaIR.js';
import { hojeBrasil } from './lancamentos.js';
import { cabecaDoCartao, faturasDoCartao, itensDe } from './telaCartao.js';
import { mesesDoSeletor } from './telas.js';
import { planoSalario } from './v12.js';
import { numerosDoTopo } from './v10.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const pad = n => String(n).padStart(2, '0');
const centavos = v => Math.round(v * 100) / 100;
const mes3 = ym => MESES[Number(ym.slice(5, 7)) - 1].slice(0, 3);
const mesDe = (ym, atual) => `${MESES[Number(ym.slice(5, 7)) - 1]}${ym.slice(0, 4) === atual.slice(0, 4) ? '' : ` de ${ym.slice(0, 4)}`}`;
const fato = (rotulo, v, attr = '', tom = '') => ({ rotulo, valor: valorCv(v), attr, tom });
const curto = d => String(d).replace(/\s*\([^)]*\)/g, '').trim();
// Rótulos dos dias no eixo, sem encostar no de hoje
const diasDoEixo = (n, hoje) => Object.fromEntries([[0, '1'], [9, '10'], [19, '20'], [n - 1, String(n)]].filter(([i]) => hoje == null || Math.abs(i - hoje) > 2).concat(hoje == null ? [] : [[hoje, 'hoje']]));

// O gasto livre do cartão somado dia a dia, do dia 1 até o último dia da fatura lida. O que não tem data (veio só no total) entra
// no começo: o último ponto é sempre o mesmo número da tela.
export function gastoDiaADia(m, dados, rt) {
  const aberta = faturasDoCartao(m, dados).find(f => f.tipo === 'aberta'), porDia = Array(rt.dias).fill(0);
  for (const i of itensDe(aberta, m, dados)) if (i.tipo === 'compra' && i.data?.length === 10)
    porDia[(i.data.slice(0, 7) < dados.periodo ? 1 : Math.min(rt.dia, Number(i.data.slice(8)))) - 1] -= i.valor;
  let soma = centavos(rt.gasto - porDia.reduce((s, v) => s + v, 0));
  return porDia.map((v, i) => { soma += v; return i < rt.dia ? centavos(soma) : null; });
}

// A sobra de cada mês: os fechados, o aberto e os 12 da projeção → [{ ym, v, tipo }]
export function sobraDosMeses(m, dados) {
  const meses = m?.p12?.meses || [], c = m?.c || {};
  return [
    ...(dados.mesesFechados || []).filter(f => f.periodo < dados.periodo && Number.isFinite(f.resultado?.saldo)).map(f => ({ ym: f.periodo, v: f.resultado.saldo, tipo: 'fechado' })).sort((a, b) => a.ym.localeCompare(b.ym)),
    { ym: dados.periodo, v: c.saldoProj ?? c.saldo ?? 0, tipo: 'aberto' },
    ...resumoMeses(meses).map((x, i) => ({ ym: `${meses[i].ano}-${pad(meses[i].mes)}`, v: x.sobra, tipo: 'futuro' })),
  ];
}

// O investido mês a mês: o último ponto é o valor de agora
export function investidoMesAMes(cart, total, quantos = 12) {
  const hm = cart?.historico_mensal || {};
  const l = Object.keys(hm).sort().map(k => ({ mes: k, v: hm[k].patrimonio_total ?? hm[k].patrimonio_parcial ?? 0 })).filter(x => x.v > 0);
  if (l.length) l[l.length - 1].v = total;
  return l.slice(-quantos);
}

function noHoje(m, dados, cart, ctx, agora, info) {
  const c = m.c, limite = limiteDoCartao(dados), rt = ritmoLivre(c, limite, ctx), k = cartaoDoMes(c, dados), falta = Math.max(0, c.diasRest || 0);
  const out = { frase: k.passou ? esc(info.nota) : k.porDia ? `<b class="rg-v">${esc(brl0(k.porDia))}</b> por dia${falta > 1 ? `, pelos próximos ${falta} dias` : ''}` : '' };
  if (rt) {
    const h = rt.dia - 1, serie = gastoDiaADia(m, dados, rt), noDia = rt.dia === ctx.diaHoje;
    out.grafico = linhaRegua({
      pontos: serie.map((v, i) => ({ v, dica: v == null ? '' : `Dia ${i + 1}: ${brl(v)} de gasto livre` })), hoje: h, degraus: true, alvo: [0, rt.livre], de: 0,
      rotulos: { ...diasDoEixo(rt.dias, h), [h]: noDia ? 'hoje' : `dia ${rt.dia}`, ...(rt.dias - 1 - h > 4 ? { [rt.dias - 1]: 'fecha' } : {}) },
      canto: `<span class="${rt.dif > 0 ? 'cai' : ''}"><b class="rg-v">${esc(brl0(Math.abs(rt.dif)))}</b> ${rt.dif > 0 ? 'acima' : 'abaixo'} do ritmo</span>`,
      textos: [{ i: h, v: rt.gasto, t: `<b class="rg-v">${semCifra(rt.gasto)}</b> gastos`, lado: h > rt.dias * 0.6 ? 'esq' : 'dir', cima: true }],
      rotulo: `Gasto livre no cartão: ${brl0(rt.gasto)} até o dia ${rt.dia}; o ritmo que fecha na meta seria ${brl0(rt.ideal)}`,
    });
  }
  const n = a => { try { return numerosDoTopo(a, m, dados, cart, agora).valor; } catch { return null; } }, conta = n('mes'), inv = n('carteira');
  out.fatos = [conta != null && fato('Na conta', conta, 'data-aba="mes"'), fato('Fatura', k.fatura, 'data-aba="cartao"'), inv != null && fato('Investido', inv, 'data-aba="carteira"')].filter(Boolean);
  return out;
}

function naConta(m, dados, ctx, info) {
  const novo = mesDeHoje(m, ctx), dias = novo?.porDia || m.tl.porDia, c = m.c, h = ctx.mesPassou && !novo ? null : (novo?.dia || ctx.diaHoje) - 1;
  const mes = novo?.mes || ctx.mes, daqui = dias.slice(h || 0), abertos = (novo ? daqui : dias).flatMap(p => p.eventos || []).filter(e => e.status !== 'confirmado');
  const soma = f => centavos(abertos.filter(f).reduce((s, e) => s + e.valor, 0)), entrar = soma(e => e.valor > 0), pagar = soma(e => e.valor < 0), fecha = dias.at(-1).saldo;
  const sobra = c.saldoProj ?? c.saldo ?? 0, pior = daqui.reduce((a, p) => (p.saldo < a.saldo ? p : a), daqui[0]);
  const entradas = daqui.map(p => ({ dia: p.dia, saldo: p.saldo, v: (p.eventos || []).filter(e => e.valor > 0 && e.status !== 'confirmado').reduce((s, e) => s + e.valor, 0) })).filter(x => x.v >= 500), maior = entradas.sort((a, b) => b.v - a.v)[0];
  const n = dias.length, lado = d => (d > n * 0.62 ? 'esq' : 'dir'), textos = [];
  if (pior && h != null && pior.dia - 1 > h + 1) textos.push({ i: pior.dia - 1, v: pior.saldo, t: `<b class="rg-v${pior.saldo < 0 ? ' cai' : ''}">${emMil(pior.saldo)}</b>`, lado: 'meio', forte: true });
  if (maior && Math.abs(maior.dia - (pior?.dia || 0)) > 3) textos.push({ i: maior.dia - 1, v: maior.saldo, t: `${maior.dia}: <b class="rg-v">+${semCifra(maior.v)}</b>`, lado: lado(maior.dia) });
  return {
    frase: [novo || ctx.mesPassou ? `${MESES[ctx.mes - 1]} ainda não foi fechado` : c.receitas > 0 ? `O mês ${sobra < 0 ? 'fecha faltando' : 'deve sobrar'} <b class="rg-v">${esc(brl0(Math.abs(sobra)))}</b>${sobra > 0 ? `, ou ${esc((sobra / c.receitas * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }))}%` : ''}` : '', esc(info.nota || '')].filter(Boolean).join('. ').replace(/^./, x => x.toUpperCase()),
    fraseAttr: !novo && !ctx.mesPassou && c.receitas > 0 ? 'data-detalhe="det-baldes"' : '',
    grafico: linhaRegua({
      pontos: dias.map(p => {
        const evs = (p.eventos || []).filter(e => Math.abs(e.valor) >= 1);
        return { v: p.saldo, attr: evs.length && !novo ? `data-detalhe="det-cal-${p.dia}"` : '', dica: `Dia ${p.dia}: saldo ${brl(p.saldo)}${evs.length ? ` · ${evs.slice(0, 3).map(e => `${curto(e.desc)} ${e.valor > 0 ? '+' : ''}${brl(e.valor)}`).join(' · ')}` : ''}` };
      }),
      hoje: h, degraus: true, rotulos: diasDoEixo(n, h), textos, rotulo: `Saldo da conta em ${MESES[mes - 1]}, dia a dia. Toque num dia para ver o que entra e o que sai.`,
    }),
    fatos: [fato('Falta entrar', entrar, 'data-ir-aba="mes/agenda"'), fato('Falta pagar', -pagar, 'data-ir-aba="mes/agenda"'), fato('Fecha com', fecha, '', fecha < 0 ? 'cai' : '')],
  };
}

// As colunas da sobra de cada mês, com o mês aberto na agulha; tocar troca o mês (só na Conta)
const colunasDaSobra = (serie, dados, { ver = null, toca = false } = {}) => colunasRegua({
  cabem: 13,
  itens: serie.map(x => ({ rotulo: mes3(x.ym), valor: x.v, marcada: x.ym === (ver || dados.periodo), prevista: x.tipo === 'futuro', dica: `${mesDe(x.ym, dados.periodo)}: ${x.v < 0 ? 'falta' : 'sobra'} ${brl(Math.abs(x.v))}`, attr: toca ? `data-mes-ver="${x.ym === dados.periodo ? '' : x.ym}"` : '' })),
  hoje: serie.findIndex(x => x.tipo === 'aberto'), rotulo: 'A sobra de cada mês',
});
function outroMes(ym, m, dados) {
  const serie = sobraDosMeses(m, dados), x = serie.find(s => s.ym === ym), grafico = colunasDaSobra(serie, dados, { ver: ym, toca: true }), nome = mesDe(ym, dados.periodo);
  if (ym < dados.periodo) {
    const f = (dados.mesesFechados || []).find(z => z.periodo === ym) || {}, r = f.resultado || {}, v = r.saldo ?? 0;
    return { eyebrow: `${v < 0 ? 'Faltou' : 'Sobrou'} em ${nome}`, valor: v, grafico,
      frase: `Mês fechado${f.fechadoEm ? ` em ${esc(f.fechadoEm.slice(8, 10))}/${esc(f.fechadoEm.slice(5, 7))}` : ''}${f.editadoApp ? ', corrigido no app' : ''}`,
      fatos: [fato('Entrou', r.receitaTotal || 0), fato('Saiu', (r.fixasTotal || 0) + (r.variaveisTotal || 0)), ...(Number.isFinite(f.itau) ? [fato('Fatura', f.itau, 'data-ver-cartao')] : [])] };
  }
  const p = resumoMeses(m.p12.meses)[serie.filter(s => s.tipo === 'futuro').indexOf(x)];
  if (!p) return { eyebrow: `A projeção não chega a ${nome}`, valor: null };
  return { eyebrow: `${p.sobra < 0 ? 'Deve faltar' : 'Deve sobrar'} em ${nome}`, valor: p.sobra, grafico,
    frase: p.vermelho ? `A conta fica no vermelho no dia ${p.minDia}` : 'Projeção com o que já se sabe hoje', fatos: [fato('Entra', p.entra), fato('Sai', p.sai), ...(p.colchao ? [fato('Comece com', p.colchao)] : [])] };
}

function noPatrimonio(m, dados, cart, ctx, info) {
  const r = resultadoDoMes(cart), serie = investidoMesAMes(cart, info.valor), n = serie.length, mercado = Number(r.mercado) || 0, muda = r.base != null ? centavos(r.patrimonio - r.base) : null;
  const menor = n ? serie.reduce((a, b) => (b.v < a.v ? b : a)) : null, iMenor = serie.indexOf(menor), min = n ? menor.v : 0, max = n ? Math.max(...serie.map(x => x.v)) : 0, folga = (max - min) * 0.25 || max * 0.1;
  const soMercado = Math.abs((r.aportes || 0) - (r.resgates || 0)) < 1;
  const fut = m?.plp?.meses?.at(-1);
  let ap = null;
  try { ap = aportePlanejado(m, dados, cart, ctx); } catch { /* sem plano */ }
  return {
    frase: muda == null ? '' : Math.abs(muda) < 0.5 ? 'Sem mudança no mês' : `${muda < 0 ? 'Caiu' : 'Subiu'} <b class="rg-v">${esc(brl0(Math.abs(muda)))}</b> no mês, ${soMercado ? 'só com o mercado' : `${mercado < 0 ? 'com o mercado tirando' : 'com'} <b class="rg-v">${esc(brl0(Math.abs(mercado)))}</b>${mercado < 0 ? '' : ' do mercado'}`}`,
    fraseAttr: muda == null ? '' : 'data-detalhe="det-mudou"',
    grafico: n < 2 ? '' : linhaRegua({
      pontos: serie.map(x => ({ v: x.v, dica: `${mesDe(x.mes, dados.periodo)}: ${brl(x.v)}` })), hoje: n - 1, de: Math.max(0, min - folga), ate: max + folga * 0.4, partes: 4,
      rotulos: Object.fromEntries(serie.map((x, i) => [i, mes3(x.mes)]).filter(([i]) => (n - 1 - i) % (n > 7 ? 2 : 1) === 0)),
      textos: [...(iMenor < n - 3 ? [{ i: iMenor, v: min, t: `<b class="rg-v">${emMil(min)}</b> em ${MESES[Number(serie[iMenor].mes.slice(5)) - 1]}`, lado: iMenor < 2 ? 'dir' : 'meio', baixo: iMenor < 2 }] : []), { i: n - 1, v: serie[n - 1].v, t: `<b class="rg-v">${emMil(serie[n - 1].v)}</b>`, lado: 'esq', forte: true, cima: true }],
      rotulo: `Investido nos últimos ${n} meses`,
    }),
    fatos: [fato('Renda no mês', r.dividendos || 0, 'data-detalhe="det-renda"'), ap ? fato('Aporte do mês', ap.valor, 'data-ir-aba="analises/sobra"') : fato('Aportes no mês', r.aportes || 0), ...(fut && Number.isFinite(fut.patrimonio) ? [{ rotulo: `Em ${`${fut.mesLabel}/${fut.ano}`.toLowerCase()}`, valor: `<span class="rg-v">${emMil(fut.patrimonio)}</span>`, attr: 'data-detalhe="det-futuro"' }] : [])],
  };
}

function noPlano(m, dados, cart, info) {
  const serie = sobraDosMeses(m, dados).filter(x => x.tipo !== 'fechado'), futuros = serie.filter(x => x.tipo === 'futuro');
  const media = futuros.length ? centavos(futuros.reduce((s, x) => s + x.v, 0) / futuros.length) : null, fatos = [], r = cart ? reserva(cart) : null;
  let dolar = null;
  try { dolar = cart && alocacaoVsAlvo(cart)?.linhas.find(l => l.classe === 'dolar'); } catch { /* sem estratégia */ }
  if (r?.alvo) fatos.push({ rotulo: 'Reserva', valor: r.atual >= r.alvo ? 'completa' : `${Math.floor(r.atual / r.alvo * 100)}%`, attr: 'data-ir-aba="analises/metas"' });
  if (dolar?.alvo) fatos.push({ rotulo: 'Dólar', valor: `${(Math.round(dolar.pct * 10) / 10).toLocaleString('pt-BR')}% de ${dolar.alvo}%`, attr: 'data-ir-aba="analises/metas"' });
  if (info.proximo) fatos.push({ rotulo: 'Próximo passo', valor: esc(info.proximo), attr: 'data-ir-aba="analises/decisoes"' });
  const frase = [info.atrasados ? `<span class="cai">${info.atrasados} ${info.atrasados === 1 ? 'atrasado' : 'atrasados'}</span>` : info.numeroTexto ? 'Nenhum atrasado' : '', media != null && info.numeroTexto ? `sobra média de <b class="rg-v">${esc(brl0(media))}</b> por mês` : ''].filter(Boolean).join(', ');
  return { frase, grafico: futuros.length ? colunasDaSobra(serie, dados) : '', fatos, ...(info.numeroTexto || media == null ? {} : { eyebrow: 'Sobra média por mês', valor: media }) };
}

function noMais(m, dados, ctx) {
  const ps = ctx.mesPassou ? null : planoSalario(m, dados);
  if (!ps) return {};
  const itens = [...ps.historico.map(h => ({ ym: h.periodo, v: h.saldo })), { ym: dados.periodo, v: ps.saldo }];
  return {
    frase: `No ritmo, os gastos variáveis fecham em <b class="rg-v">${esc(brl0(ps.proj))}</b>`,
    grafico: itens.length < 2 ? '' : colunasRegua({ itens: itens.map((x, i) => ({ rotulo: mes3(x.ym), valor: x.v, marcada: i === itens.length - 1, dica: `${mesDe(x.ym, dados.periodo)}: ${x.v < 0 ? 'faltou' : 'sobrou'} ${brl(Math.abs(x.v))}${i === itens.length - 1 ? ', no ritmo' : ''}` })), hoje: itens.length - 1, rotulo: 'Quanto sobrou ou faltou em cada mês contando só o salário' }),
    fatos: [fato('Gasto até agora', ps.variaveis, 'data-ir-aba="mais/salario"'), fato('Teto do mês', ps.teto, 'data-ir-aba="mais/salario"'), ...(ps.porDia > 0 ? [fato('Por dia', ps.porDia, 'data-ir-aba="mais/salario"')] : [])],
  };
}

// Tudo o que o alto da tela mostra. vista: 'resumo' | 'cartao' | 'detalhes' | 'ir'; mesVer: o mês escolhido no Mês (null = o aberto)
export function cabecaDaTela(aba, m, dados, cart, agora = new Date(), { vista = 'resumo', mesVer = null, github = false, temDetalhes = false, cartaoSel = {} } = {}) {
  const ctx = contexto(dados, agora), cartao = aba === 'mes' && vista === 'cartao';
  let info = numerosDoTopo(cartao ? 'cartao' : aba, m, dados, cart, agora);
  const nomes = aba === 'mes' ? [['resumo', 'Conta'], ['cartao', 'Cartão']] : aba === 'mais' ? [['resumo', 'Mais'], ...(dados.imovel ? [['detalhes', 'Imóvel']] : []), ['ir', 'IR']] : temDetalhes ? [['resumo', info.titulo], ['detalhes', 'Detalhes']] : [];
  info = { ...info, id: aba, vista, vistas: nomes, fatos: [] };
  if (!m?.c || (aba === 'carteira' && !cart)) return info;
  if (aba === 'mes') {
    const lista = cartao ? faturasDoCartao(m, dados).map(f => f.ym) : mesesDoSeletor(dados, m), ym = mesVer || dados.periodo, i = lista.indexOf(ym);
    info.mes = { nome: mesDe(ym, dados.periodo), antes: lista[i - 1], depois: lista[i + 1], fora: ym !== dados.periodo };
  }
  try {
    const virou = aba === 'inicio' && ctx.mesPassou; // sem o mês aberto não há "livre": o Hoje mostra a conta
    if (virou) info = { ...info, ...numerosDoTopo('mes', m, dados, cart, agora), titulo: info.titulo, sub: info.sub };
    const x = cartao ? cabecaDoCartao(m, dados, ctx, { mesVer, github, tipo: cartaoSel?.tipo || '' })
      : aba === 'inicio' && !virou ? noHoje(m, dados, cart, ctx, agora, info)
        : aba === 'mes' && mesVer ? outroMes(mesVer, m, dados)
          : aba === 'mes' || virou ? naConta(m, dados, ctx, info)
            : aba === 'carteira' ? noPatrimonio(m, dados, cart, ctx, info)
              : aba === 'analises' ? noPlano(m, dados, cart, info) : aba === 'mais' ? (vista === 'ir' ? cabecaDoIR(dados, cart, hojeBrasil(agora)) : vista === 'detalhes' && dados.imovel ? cabecaDoImovel(dados.imovel, cart, dados, hojeBrasil(agora)) : noMais(m, dados, ctx)) : {};
    return { ...info, ...x };
  } catch (e) { console.warn('Cabeça da tela:', e); return info; }
}
