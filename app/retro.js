// v14.1 — A retrospectiva do ano: para onde foi o dinheiro, em uma página (na aba Mais). Junta o que já está guardado: os meses
// fechados do caixa, as categorias de cada fatura e o histórico da carteira; o mês aberto entra com o que está lançado e o
// que está previsto nele. Função pura JSON → objeto e o desenho. Não importa do app.js nem do telas.js.
import { brl0, esc } from './graficos.js';
import { barrasAlvoCv, blocoCv, linhaCv, linkCv, listaCv, secaoCv } from './carvao.js';
import { mesmaCategoria, nomeCategoria } from './categorias.js';
import { faturasFechadas } from './motor.js';
import { metasDoCartao, totalDeOutros } from './cartao.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const centavos = v => Math.round(v * 100) / 100;
const soma = (l, f = x => x) => centavos(l.reduce((s, x) => s + (Number(f(x)) || 0), 0));
const nomeDo = ym => MESES[Number(ym.slice(5)) - 1];
const pct = f => `${Math.round(f * 100)}%`;
const varia = v => `${v <= -0.5 ? '−' : v >= 0.5 ? '+' : ''}${brl0(Math.abs(v))}`;

// Em janeiro, o ano que acabou; nos outros meses, o ano até aqui. → null com menos de 3 meses para contar
export function retrospectiva(m, dados, cart) {
  const [a, mesAberto] = String(dados?.periodo || '').split('-').map(Number), ano = String(mesAberto === 1 ? a - 1 : a), c = m?.c || {};
  const doAno = ym => String(ym).startsWith(`${ano}-`);
  const faturas = (dados?.historicoItau || []).filter(h => h.status === 'fechado' && h.valor > 0);
  const cats = Object.fromEntries(faturasFechadas(dados).map((f, i) => [f.ym, faturas[i].categorias || []]));
  const meses = (dados?.mesesFechados || []).filter(f => doAno(f.periodo) && Number.isFinite(f.resultado?.saldo)).map(f => ({
    ym: f.periodo, entrou: f.resultado.receitaTotal || 0, fixas: f.resultado.fixasTotal || 0, cartao: f.itau || 0, outras: centavos((f.resultado.variaveisTotal || 0) - (f.itau || 0)),
    soSalario: f.resultado.saldoSalario, meta: f.metaCartao, casa: centavos((f.itau || 0) - (f.deOutros || 0)), categorias: cats[f.periodo] || f.despesasVariaveis?.[0]?.categorias || [] }));
  if (doAno(dados?.periodo) && Number.isFinite(c.saldo)) {
    const it = (dados.despesasVariaveis || []).find(x => x.id === 'var-itau');
    meses.push({ ym: dados.periodo, aberto: true, entrou: c.receitas || 0, fixas: c.fixas || 0, cartao: c.itau || 0, outras: centavos((c.variaveis || 0) - (c.itau || 0)),
      soSalario: centavos((c.salario || 0) - (c.fixas || 0) - (c.variaveis || 0) + totalDeOutros(dados)), meta: metasDoCartao(dados)[0]?.meta, casa: centavos((c.itau || 0) - totalDeOutros(dados)), categorias: it?.categorias || [] });
  }
  if (meses.length < 3) return null;
  const entrou = soma(meses, x => x.entrou), fixas = soma(meses, x => x.fixas), cartao = soma(meses, x => x.cartao), outras = soma(meses, x => x.outras), saiu = centavos(fixas + cartao + outras);
  // as categorias do cartão somadas; o nome mais novo vale (o Claude e o banco escrevem cada uma do seu jeito)
  const porCat = [];
  for (const x of meses) for (const k of x.categorias) {
    if (!k?.cat || !k.valor) continue;
    let p = porCat.find(y => mesmaCategoria(y.cat, k.cat)); if (!p) porCat.push(p = { cat: k.cat, valor: 0, mes: {} });
    p.valor = centavos(p.valor + k.valor); p.mes[x.ym] = (p.mes[x.ym] || 0) + k.valor;
  }
  porCat.sort((x, y) => y.valor - x.valor);
  const grandes = porCat.filter((x, i) => i < 3 || (i < 12 && x.valor >= saiu * 0.015)), sem = soma(meses.filter(x => !x.categorias.length), x => x.cartao), resto = centavos(cartao - sem - soma(grandes, x => x.valor)); // sem = faturas antigas, só com o total
  const destinos = [{ nome: 'Contas fixas', valor: fixas }, ...grandes.map(x => ({ nome: nomeCategoria(x.cat), valor: x.valor })), ...(resto > 0.5 ? [{ nome: 'Outras do cartão', valor: resto }] : []), ...(sem > 0.5 ? [{ nome: 'Faturas sem as categorias', valor: sem }] : []), ...(outras > 0.5 ? [{ nome: 'Pix e débito', valor: outras }] : [])]
    .sort((x, y) => /^(Outras do|Faturas sem)/.test(x.nome) - /^(Outras do|Faturas sem)/.test(y.nome) || y.valor - x.valor).map(x => ({ ...x, parte: saiu ? x.valor / saiu : 0 }));
  // o que mais mudou: a média por mês das 3 primeiras faturas contra a das 3 últimas fechadas
  const fechados = meses.filter(x => !x.aberto && x.categorias.length), ini = fechados.slice(0, 3), fim = fechados.slice(-3);
  const mudou = fechados.length < 6 ? [] : porCat.map(x => ({ nome: nomeCategoria(x.cat), de: soma(ini, y => x.mes[y.ym]) / 3, para: soma(fim, y => x.mes[y.ym]) / 3 })).map(x => ({ ...x, dif: x.para - x.de })).filter(x => Math.abs(x.dif) >= 50).sort((x, y) => y.dif - x.dif);
  const comSalario = meses.filter(x => !x.aberto && Number.isFinite(x.soSalario)), comMeta = meses.filter(x => !x.aberto && x.meta > 0), porFatura = [...meses].filter(x => !x.aberto && x.cartao > 0).sort((x, y) => y.cartao - x.cartao);
  // a carteira: de quanto era no fim do ano passado para quanto é
  const hm = cart?.historico_mensal || {}, chaves = Object.keys(hm).sort(), pat = k => hm[k]?.patrimonio_total ?? hm[k]?.patrimonio_parcial, noAno = chaves.filter(doAno);
  const antes = chaves.filter(k => k < `${ano}-01` && pat(k) > 0).at(-1) || noAno.find(k => pat(k) > 0), depois = noAno.filter(k => pat(k) > 0).at(-1);
  const carteira = antes && depois && antes !== depois ? { desde: antes, de: pat(antes), para: pat(depois), ...Object.fromEntries(['aportes', 'resgates', 'dividendos'].map(k => [k, soma(noAno, y => hm[y][k])])) } : null;
  return { ano, meses, entrou, saiu, sobrou: centavos(entrou - saiu), fixas, cartao, outras, destinos,
    subiu: mudou[0]?.dif > 0 ? mudou[0] : null, caiu: mudou.at(-1)?.dif < 0 ? mudou.at(-1) : null,
    salario: { fechou: comSalario.filter(x => x.soSalario >= 0).length, de: comSalario.length }, meta: { dentro: comMeta.filter(x => x.casa <= x.meta).length, de: comMeta.length },
    maior: porFatura[0] || null, menor: porFatura.length > 1 ? porFatura.at(-1) : null, mediaCartao: porFatura.length ? soma(porFatura, x => x.cartao) / porFatura.length : 0, carteira,
    alvo: grandes.length && sem < cartao / 4 ? { nomes: grandes.slice(0, 3).map(x => nomeCategoria(x.cat)), valor: soma(grandes.slice(0, 3), x => x.valor) / meses.length * 12 * 0.1 } : null };
}

export function htmlRetro(r, aberto) {
  if (!r) return '';
  const ult = r.meses.at(-1), de = nomeDo(r.meses[0].ym), ate = nomeDo(ult.ym), completo = r.meses.length === 12;
  const cab = secaoCv(`Retrospectiva de ${r.ano}`, { id: 'v10-mais-retro', link: `<span class="cv-nota">${completo ? 'o ano inteiro' : `${esc(de)} a ${esc(ate)}`}</span>` });
  const topo = `<div class="cdi11"><div><small>Entrou</small><b class="num">${esc(brl0(r.entrou))}</b></div><div><small>Saiu</small><b class="num">${esc(brl0(r.saiu))}</b></div><div><small>${r.sobrou < 0 ? 'Faltou' : 'Sobrou'}</small><b class="num ${r.sobrou < 0 ? 'ruim' : 'bom'}">${esc(brl0(Math.abs(r.sobrou)))}</b></div></div>`;
  const frase = `<p class="cv-texto">De cada R$ 100 que saíram, ${esc(brl0(r.destinos[0].parte * 100))} foram para ${esc(r.destinos[0].nome === 'Contas fixas' ? 'as contas fixas' : r.destinos[0].nome)} e ${esc(brl0(r.cartao / r.saiu * 100))} para o cartão inteiro.</p>`;
  if (!aberto) return cab + blocoCv(`${topo}${frase}${linkCv('Ver para onde foi', 'data-abrir="retro"')}`);
  const linhas = [
    r.maior && linhaCv({ titulo: `Fatura mais alta: ${nomeDo(r.maior.ym)}`, sub: r.menor ? esc(`a mais baixa foi ${nomeDo(r.menor.ym)}, ${brl0(r.menor.cartao)} · média de ${brl0(r.mediaCartao)}`) : '', valor: esc(brl0(r.maior.cartao)) }),
    r.salario.de && linhaCv({ titulo: 'Meses que o salário pagou sozinho', sub: r.salario.fechou < r.salario.de ? 'nos outros, 13º, PPR, dividendos ou resgate cobriram' : 'todos', valor: `${r.salario.fechou} de ${r.salario.de}` }),
    r.meta.de && linhaCv({ titulo: 'Faturas dentro da meta', valor: `${r.meta.dentro} de ${r.meta.de}` }),
    r.subiu && linhaCv({ titulo: `Mais subiu: ${r.subiu.nome}`, sub: esc(`de ${brl0(r.subiu.de)} para ${brl0(r.subiu.para)} por mês, do começo para o fim`), valor: `<span class="cai">${esc(varia(r.subiu.dif))}</span>` }),
    r.caiu && linhaCv({ titulo: `Mais caiu: ${r.caiu.nome}`, sub: esc(`de ${brl0(r.caiu.de)} para ${brl0(r.caiu.para)} por mês, do começo para o fim`), valor: `<span class="sobe">${esc(varia(r.caiu.dif))}</span>` }),
  ].filter(Boolean);
  const k = r.carteira, inv = k && listaCv([
    linhaCv({ titulo: 'Investimentos', sub: esc(`de ${brl0(k.de)} (${nomeDo(k.desde)} de ${k.desde.slice(0, 4)}) para ${brl0(k.para)}`), valor: `<span class="${k.para < k.de ? 'cai' : 'sobe'}">${esc(varia(k.para - k.de))}</span>` }),
    linhaCv({ titulo: 'Aportes', valor: esc(varia(k.aportes)) }), linhaCv({ titulo: 'Resgates', valor: esc(varia(-k.resgates)) }),
    linhaCv({ titulo: 'Valorização', sub: 'o que os investimentos subiram ou caíram', valor: esc(varia(k.para - k.de - k.aportes + k.resgates)) }), linhaCv({ titulo: 'Dividendos', sub: 'caíram na conta', valor: esc(brl0(k.dividendos)) })]);
  return cab + blocoCv(`${topo}
    <p class="gr11">Para onde foi</p>${barrasAlvoCv(r.destinos.map(d => ({ rotulo: d.nome, valor: `${brl0(d.valor)} · ${pct(d.parte)}`, atual: d.valor, alvo: null })))}
    <p class="gr11">Como foi</p>${listaCv(linhas)}${inv ? `<p class="gr11">Na carteira, no ano todo</p>${inv}` : ''}
    ${r.alvo ? `<p class="sugestao11"><b>Para ${Number(r.ano) + 1}:</b> 10% menos em ${esc(r.alvo.nomes.join(', ').replace(/, ([^,]*)$/, ' e $1'))} são ${esc(brl0(r.alvo.valor))} no ano.</p>` : ''}
    <p class="cv-nota">${completo ? '' : `O app tem o caixa completo desde ${esc(de)}. `}${ult.aberto ? `${esc(ate[0].toUpperCase() + ate.slice(1))} ainda está aberto: conta o que já foi lançado e o que está previsto no mês. ` : ''}As parcelas contam no mês em que caem na fatura.</p>${linkCv('Ver menos', 'data-fechar="retro"')}`);
}
