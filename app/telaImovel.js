// v15.6 — a vista do imóvel, dentro do Mais: quanto financiar, o que falta em dinheiro, o que muda por mês e o que já foi pago.
// Só desenha: toda conta é do imovel.js. Os toques que gravam (data-imovel) abrem as folhas de folhasImovel.js. Não importa do app.js.
import { brl, brl0, esc } from './graficos.js';
import { emMil, fatosCv, linhaRegua, valorCv } from './regua.js';
import { acoesCv, blocoCv, linhaCv, linkCv, listaCv, secaoCv } from './carvao.js';
import { TIPOS_PAGAMENTO, aConfirmar, amortizar, compararBancos, contaDaCompra, fgtsPorMes, financiado, fundoDoImovel, pagoPorAno } from './imovel.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const mesAno = ym => `${MESES[Number(ym.slice(5, 7)) - 1]} de ${ym.slice(0, 4)}`;
const ddmmaa = d => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const pct = v => `${Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;
const tempo = n => { const a = Math.floor(n / 12), m = n % 12; return [a && `${a} ${a === 1 ? 'ano' : 'anos'}`, m && `${m} ${m === 1 ? 'mês' : 'meses'}`].filter(Boolean).join(' e ') || '0 meses'; };
const limite = { cota: b => `o ${b.nome} financia até ${pct(b.cota || 80)} do preço`, renda: () => 'é até onde a sua renda deixa', linha: b => `é o máximo desta linha do ${b.nome}`, escolha: () => 'é o valor que você escolheu' };
export const nomeDaVista = im => im.tipo || 'Imóvel';
const pessoal = (im, cart, dados, hoje) => contaDaCompra(im, { hoje, fundo: fundoDoImovel(im, cart), dados });

// O alto da tela (cabeca.js): antes de assinar, quanto financiar; depois, quanto falta pagar ao banco
export function cabecaDoImovel(im, cart, dados, hoje) {
  const f = financiado(im, hoje), c = f ? null : pessoal(im, cart, dados, hoje), sim = f ? f.sim : c.sim;
  const base = { titulo: 'Mais', sub: im.nome || '' };
  if (!sim) return { ...base, eyebrow: 'Falta pagar nas chaves', valor: c.saldo.chaves, frase: 'Sem um banco na conta ainda não há financiamento', grafico: '', fatos: [] };
  const ini = f ? (im.financiamento.saldo?.em || im.financiamento.primeira) : im.chaves || hoje, ano0 = Number(ini.slice(0, 4)), anos = Math.ceil(sim.meses / 12);
  const pontos = Array.from({ length: anos + 1 }, (_, i) => ({ v: sim.saldos[Math.min(i * 12, sim.meses)], dica: `${ano0 + i}: falta pagar ${brl0(sim.saldos[Math.min(i * 12, sim.meses)])}` })), passo = anos > 16 ? 10 : anos > 6 ? 5 : 1, meio = pontos.findIndex(p => p.v <= pontos[0].v / 2);
  const grafico = linhaRegua({
    pontos, hoje: f ? Math.min(anos, Math.floor(f.k / 12)) : 0, rotulos: Object.fromEntries(pontos.map((_, i) => [i, String(ano0 + i)]).filter(([i]) => i === anos || (i % passo === 0 && anos - i > passo / 3))),
    textos: meio > 0 && meio < anos ? [{ i: meio, v: pontos[meio].v, t: `metade em ${ano0 + meio}`, lado: 'dir', cima: true }] : [], rotulo: `O que falta pagar ao banco, ano a ano, até ${ano0 + anos}`,
  });
  if (f) return { ...base, eyebrow: 'Falta pagar ao banco', valor: f.saldo, grafico,
    frase: `Quita em ${mesAno(f.quita)}: ${f.pagas} ${f.pagas === 1 ? 'parcela paga' : 'parcelas pagas'}, faltam ${f.faltam}`,
    fatos: [{ rotulo: 'Parcela', valor: valorCv(f.parcela) }, { rotulo: 'Já abatido', valor: valorCv(Math.max(0, f.valor - f.saldo)) }, { rotulo: 'Juros até o fim', valor: `<span class="rg-v">${emMil(sim.custo)}</span>` }] };
  return { ...base, eyebrow: aConfirmar(im, hoje).length ? 'Financiar, pela estimativa' : 'Financiar com o banco', valor: c.financiar, grafico,
    frase: c.juntar > 0 ? `Falta juntar <b class="rg-v">${esc(brl0(c.juntar))}</b>${im.chaves ? ` até ${esc(mesAno(im.chaves))}` : ''}` : 'O dinheiro guardado cobre o resto', fraseAttr: 'data-ir-aba="mais/imovel-conta"',
    fatos: [{ rotulo: '1ª parcela', valor: valorCv(sim.primeira), attr: 'data-ir-aba="mais/imovel-mes"' }, { rotulo: 'Juros até o fim', valor: `<span class="rg-v">${emMil(sim.custo)}</span>`, attr: 'data-ir-aba="mais/imovel-bancos"' }, { rotulo: 'Deve nas chaves', valor: `<span class="rg-v">${emMil(c.saldo.chaves)}</span>`, attr: 'data-ir-aba="mais/imovel-conta"' }] };
}

// Amortizar: o que se digita fica só na tela
export const estadoAmortizar = { mes: 0, fgts: null };
export const limparAmortizar = () => Object.assign(estadoAmortizar, { mes: 0, fgts: null });
const fgtsPadrao = im => Math.round(fgtsPorMes(im) * 24 / 100) * 100;
export function htmlAmortizar(im, c, hoje) {
  const a = amortizar(im, c, hoje, { mes: estadoAmortizar.mes, fgts: estadoAmortizar.fgts ?? fgtsPadrao(im) });
  if (!a) return '';
  if (a.meses <= 0) return '<p class="cv-nota">Escreva um valor para ver quanto tempo e quantos juros ele tira.</p>';
  return `${fatosCv([{ rotulo: 'Quita em', valor: esc(tempo(a.com.meses)), sub: `em vez de ${tempo(a.sem.meses)}` }, { rotulo: 'Economiza', valor: valorCv(a.economia), sub: 'em juros, TR e seguros' }])}`;
}

const campo = (rotulo, k, v) => `<label>${esc(rotulo)}<input class="campo" data-amortizar="${k}" inputmode="decimal" autocomplete="off" placeholder="0" value="${v ? esc(Number(v).toLocaleString('pt-BR')) : ''}"></label>`;

export function imovelCv(im, dados, cart, hoje, o = {}) {
  const gh = o.github, mudar = (qual, texto = 'Mudar') => (gh ? linkCv(texto, `data-imovel="${qual}"`) : ''), toca = qual => (gh ? `data-imovel="${esc(qual)}"` : '');
  const f = financiado(im, hoje), c = pessoal(im, cart, dados, hoje), partes = ['<span id="v10-mais-imovel"></span>'], p = (...x) => partes.push(...x), nota = t => `<p class="cv-nota">${t}</p>`;
  const falta = aConfirmar(im, hoje);
  if (falta.length) p(secaoCv('Falta confirmar', { contagem: falta.length }), listaCv(falta.map(x => linhaCv({ titulo: x.titulo, sub: esc(x.porque), attr: toca(x.folha) }))));

  if (!f) {
    const nas = im.chaves ? `nas chaves, em ${mesAno(im.chaves)}` : 'hoje';
    p(secaoCv('A conta até as chaves', { id: 'v10-mais-imovel-conta', link: mudar('compra') }), listaCv([
      linhaCv({ titulo: 'Preço no contrato', sub: im.compradoEm ? `assinado em ${ddmmaa(im.compradoEm)}` : '', valor: esc(brl(im.preco)) }),
      linhaCv({ titulo: 'Deve à construtora', sub: esc([nas, Math.abs(c.saldo.correcao) >= 1 && `${brl0(Math.abs(c.saldo.correcao))} ${c.saldo.correcao > 0 ? 'a mais' : 'a menos'} que ${im.saldo ? `em ${ddmmaa(im.saldo.em)}` : 'hoje'}${im.indice?.aoAno ? `, com ${im.indice.nome || 'a correção'} de ${pct(im.indice.aoAno)} ao ano` : ''}`].filter(Boolean).join(': ')), valor: esc(brl(c.saldo.chaves)) }),
      linhaCv({ titulo: 'FGTS', sub: im.fgts ? esc(`${brl0(im.fgts.valor)} em ${ddmmaa(im.fgts.em)}, mais os depósitos até lá`) : 'ainda não informado', valor: c.usado ? `−${esc(brl(c.usado))}` : esc(brl(0)), attr: toca('dinheiro') }),
      ...(c.sim ? [linhaCv({ titulo: `O ${c.banco.nome} financia`, sub: esc(c.limite ? limite[c.limite](c.banco) : 'cobre tudo o que falta'), valor: `−${esc(brl(c.financiar))}`, attr: toca(`banco:${c.banco.id}`) })] : []),
      linhaCv({ titulo: 'Entrada que falta', sub: 'o que sobra para pagar em dinheiro', valor: esc(brl(c.falta)) }),
      linhaCv({ titulo: 'ITBI', sub: im.itbi ? esc(im.itbi.valor != null ? 'valor informado' : `${pct(im.itbi.pct || 0)} do valor${im.itbi.reduzido != null ? `, e ${pct(im.itbi.reduzido)} sobre a parte financiada${im.itbi.teto ? ` até ${brl0(im.itbi.teto)}` : ''}` : ''}`) : 'falta a alíquota da cidade', valor: esc(brl(c.itbi)), attr: toca('custos') }),
      ...(im.custos || []).map(x => linhaCv({ titulo: x.nome, sub: esc(x.nota || ''), valor: esc(brl(x.valor)), attr: toca('custos') })),
      ...(c.obraAntes ? [linhaCv({ titulo: 'Obra antes de mudar', valor: esc(brl(c.obraAntes)), attr: 'data-ir-aba="mais/imovel-obra"' })] : []),
      linhaCv({ titulo: 'Já guardado', sub: im.fundo?.length ? 'os investimentos que você marcou' : 'nenhum investimento marcado para isto', valor: c.fundo ? `−${esc(brl(c.fundo))}` : esc(brl(0)), attr: toca('dinheiro') }),
      linhaCv({ titulo: 'Falta juntar', valor: `<span class="${c.juntar > 0 ? 'cai' : ''}">${esc(brl(c.juntar))}</span>` }),
    ]), gh && im.chaves ? acoesCv([{ rotulo: 'Assinei com o banco', attr: 'data-imovel="assinar"' }]) : '');

    const bancos = compararBancos(im, { hoje, fundo: c.fundo, dados });
    if (bancos.length || gh) p(secaoCv('Bancos', { id: 'v10-mais-imovel-bancos', link: mudar('banco:novo', 'Novo') }), listaCv(bancos.map(x => linhaCv({
      titulo: `${x.banco.nome}${x.banco.id === c.banco.id ? ' (na conta)' : ''}`, sub: `${esc(pct(x.banco.taxa))} ao ano${im.tr ? ' + TR' : ''}, ${(x.banco.sistema || 'sac') === 'sac' ? 'SAC' : 'Price'} em ${tempo(x.banco.prazo || 420)}. Financia ${esc(brl0(x.financiar))}${x.falta >= 1 ? ` e falta ${esc(brl0(x.falta))} de entrada` : ', sem entrada'}`,
      valor: esc(brl0(x.sim.primeira)), valorSub: '1ª parcela', attr: toca(`banco:${x.banco.id}`) }))),
    nota(`Taxas "a partir de": a sua sai na análise de crédito.${im.renda > 0 ? ` A 1ª parcela vai até ${pct(im.comprometer || 30)} da renda bruta.` : ''}${im.tr ? ` A TR entra a ${pct(im.tr)} ao ano, a dos últimos 12 meses.` : ''}`));
  }

  if (c.antes || c.morar || c.sim || f) {
    const parcela = f ? f.parcela : c.sim?.primeira || 0, depois = parcela + c.morar, dif = depois - c.antes;
    p(secaoCv('Por mês, morando lá', { id: 'v10-mais-imovel-mes', link: mudar('dinheiro') }), listaCv([
      ...c.saem.map(x => linhaCv({ titulo: x.descricao, sub: 'deixa de pagar depois da mudança', valor: `−${esc(brl(x.valorBaseFuturo ?? x.valorBase ?? x.valor))}` })),
      linhaCv({ titulo: f ? 'Parcela do banco' : 'Parcela do banco, a 1ª', sub: c.sim && !f && (c.banco.sistema || 'sac') === 'sac' && !im.tr ? 'no SAC ela cai um pouco todo mês' : 'com os seguros', valor: esc(brl(parcela)) }),
      linhaCv({ titulo: 'Condomínio', sub: im.condominio ? '' : 'falta informar', valor: esc(brl(im.condominio || 0)) }), linhaCv({ titulo: 'IPTU', sub: im.iptu ? 'por mês, um doze avos do ano' : 'falta informar', valor: esc(brl((im.iptu || 0) / 12)) }),
    ]), c.antes ? `<p class="cv-texto">${dif > 0 ? `São <b class="rg-v">${esc(brl0(dif))}</b> a mais por mês do que hoje.` : `São <b class="rg-v">${esc(brl0(-dif))}</b> a menos por mês do que hoje.`}</p>` : '',
    gh ? acoesCv([{ rotulo: im.naProjecao ? 'Tirar da projeção' : 'Levar para a projeção', attr: 'data-imovel="projecao"' }]) : '',
    nota(im.naProjecao ? 'Tudo isto já está na projeção dos próximos meses: o que falta juntar, a parcela, o condomínio e as contas que param.' : 'Ainda fora da projeção do Lastro. Quando os números estiverem confirmados, leve para lá.'));
  }

  if (im.obra?.length || gh) {
    const lista = (t, l) => (l.length ? `<h3 class="grupo-cv">${t}</h3>${listaCv(l.map(x => linhaCv({ titulo: x.nome, sub: esc([x.nota, x.mes && mesAno(x.mes)].filter(Boolean).join(' · ')), valor: esc(brl(x.valor)), attr: toca(`obra:${x.id}`) })))}` : '');
    p(secaoCv('Obra', { id: 'v10-mais-imovel-obra', link: mudar('obra:novo', 'Novo') }), im.obra?.length ? blocoCv(lista('Antes de mudar', im.obra.filter(x => x.antes)) + lista('Depois, aos poucos', im.obra.filter(x => !x.antes))) : nota('Nenhum item de obra ainda.'));
  }

  if (c.sim || f) p(secaoCv('E se amortizar?', { id: 'v10-mais-imovel-amortizar' }), `<section class="bloco-cv" data-amortizar-bloco><p class="selo-sim">Simulação: nada aqui muda os seus dados</p>
    <div class="v12-campos">${campo('FGTS a cada 2 anos', 'fgts', estadoAmortizar.fgts ?? fgtsPadrao(im))}${campo('A mais todo mês', 'mes', estadoAmortizar.mes)}</div><div data-amortizar-resultado>${htmlAmortizar(im, c, hoje)}</div>
    ${im.renda > 0 ? nota('O valor do FGTS é o que a sua renda deposita em 2 anos. A lei deixa usar a cada 2 anos.') : ''}</section>`);

  const pgs = [...(im.pagamentos || [])].reverse(), aberto = o.abertos?.has('imovel-pagos'), anos = pagoPorAno(im);
  if (pgs.length || gh) p(secaoCv('Já pago', { id: 'v10-mais-imovel-pagos', contagem: pgs.length || null, link: mudar('pagamento:novo', 'Registrar') }), pgs.length ? listaCv(anos.map(a => linhaCv({ titulo: `Em ${a.ano}`, sub: esc(`${brl(a.acumulado)} até 31/12/${a.ano}${a.semComprovante ? ` · ${a.semComprovante} sem comprovante` : ''}`), valor: esc(brl(a.valor)) }))) : nota('Registre o que você já pagou, com a data: é o que o Imposto de Renda pede.'),
    pgs.length ? (aberto ? `${listaCv(pgs.map(x => linhaCv({ titulo: TIPOS_PAGAMENTO[x.tipo], sub: esc([ddmmaa(x.data), x.comprovante ? 'com comprovante' : 'sem comprovante', x.nota].filter(Boolean).join(' · ')), valor: esc(brl(x.valor)), attr: toca(`pagamento:${x.id}`) })))}${linkCv('Ver menos', 'data-fechar="imovel-pagos"')}` : linkCv(`Ver os ${pgs.length}`, 'data-abrir="imovel-pagos"')) : '');
  return partes.join('');
}

// No Mais, para quem ainda não tem um imóvel no app
export const semImovelCv = gh => (gh ? `${secaoCv('Comprar um imóvel', { id: 'v10-mais-imovel' })}${blocoCv(`<p class="cv-texto">Quanto financiar, quanto juntar até as chaves, FGTS, ITBI, registro, obra, juros e o que já foi pago, num lugar só.</p>${linkCv('Começar', 'data-imovel="compra"')}`)}` : '');
