// v14.4 — o Cartão como vista do Mês (telaCartao.js): as barras das faturas, a fatura escolhida e a lista dela, com busca, por
// dia, categoria ou loja. A lista soma a fatura em qualquer mês. Roda sem dados reais (família de demonstração).
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
const R = new URL('../../app/', import.meta.url).href;
const { agrupar, cabecaDoCartao, cartaoCv, faturasDoCartao, itensDe } = await import(R + 'telaCartao.js');
const { cabecaDaTela } = await import(R + 'cabeca.js');
const { htmlAba } = await import(R + 'telas.js');
const { rodarMotor } = await import(R + 'motor.js');
const { contexto } = await import(R + 'resumo.js');
const { conhecidosNaProjecao } = await import(R + 'lancamentos.js');
const { gerarDemo } = await import(R + 'demo/gerar.js');

let ok = 0, falhas = 0;
const confere = (nome, cond, extra = '') => { if (cond) { ok++; console.log('PASSA', nome); } else { falhas++; console.log('FALHA', nome, extra); } };
const nb = s => s.replace(/\u00a0/g, ' '), brl = v => `R$ ${v.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
const soma = l => Math.round(l.reduce((s, i) => s - i.valor, 0) * 100) / 100;

const hoje = '2026-11-20', agora = new Date(`${hoje}T12:00:00-03:00`), { cf } = gerarDemo(hoje), m = rodarMotor(conhecidosNaProjecao(cf)), ctx = contexto(cf, agora);
const it = cf.despesasVariaveis.find(x => x.id === 'var-itau');
const tela = (o = {}, dados = cf, mot = m) => nb(cartaoCv(mot, dados, ctx, { github: true, ...o }));
// v15: a fatura, as barras, o que cabe e o ritmo moram no alto da tela
const alto = (o = {}, dados = cf, mot = m) => { const x = cabecaDoCartao(mot, dados, ctx, { github: true, ...o }); return { ...x, fato: Object.fromEntries(x.fatos.map(f => [f.rotulo, f.valor.replace(/<[^>]+>/g, '')])), txt: nb(JSON.stringify(x)) }; };

// 1. as faturas: um número só com o resto do app
const faturas = faturasDoCartao(m, cf), aberta = faturas.find(f => f.tipo === 'aberta'), futuras = faturas.filter(f => f.tipo === 'futura');
confere('fechadas, a aberta e as próximas, em ordem', faturas.filter(f => f.tipo === 'fechada').length > 2 && futuras.length === 6 && faturas.every((f, i) => !i || f.ym > faturas[i - 1].ym), faturas.map(f => f.ym).join());
confere('a aberta é a fatura do caixa e as três partes somam', aberta.valor === it.valor && Math.abs(aberta.parcelas + aberta.recorrentes + aberta.compras - it.valor) < 0.005, JSON.stringify(aberta));
confere('uma barra por fatura, a escolhida marcada', (alto().grafico.match(/data-mes-ver=/g) || []).length === faturas.length && (alto().grafico.match(/data-mes-ver="[^"]*" aria-pressed="true"/g) || []).join() === 'data-mes-ver="" aria-pressed="true"');

// 2. a lista soma a fatura, em qualquer mês, e os grupos não perdem nada
for (const f of [aberta, ...futuras]) confere(`${f.ym}: a lista soma a fatura`, Math.abs(soma(itensDe(f, m, cf)) - f.valor) < 0.01, `${soma(itensDe(f, m, cf))} × ${f.valor}`);
const itens = itensDe(aberta, m, cf);
for (const [t, campo] of [['parcela', 'parcelas'], ['rec', 'recorrentes'], ['compra', 'compras']]) confere(`filtro ${campo}: o mesmo número do botão`, Math.abs(soma(itens.filter(i => i.tipo === t)) - aberta[campo]) < 0.01);
for (const modo of ['dia', 'cat', 'loja']) confere(`por ${modo}: a soma dos grupos é a fatura`, Math.abs(agrupar(itens, modo, { f: aberta, hoje }).reduce((s, g) => s + g.total, 0) - aberta.valor) < 0.01);
const dias = agrupar(itens, 'dia', { f: aberta, hoje }).map(g => g.k), soDias = dias.filter(k => k.length === 10);
confere('por dia: o que ainda vai cobrar em cima, depois do dia mais novo ao mais velho', dias.indexOf('v') <= 0 && soDias.every((d, i) => !i || d < soDias[i - 1]) && soDias.every(d => d <= hoje), dias.join());

// 3. mês fechado: as compras guardadas e o resto só como total; sem nada guardado, sem busca à toa
const fechado = { ...cf, historicoItau: cf.historicoItau.map((h, i, l) => (i === l.map(x => x.status).lastIndexOf('fechado') ? { ...h, categorias: [{ cat: 'Supermarket', valor: h.valor - 100 }, { cat: 'Games', valor: 100 }] } : h)) };
const ult = faturasDoCartao(m, fechado).filter(f => f.tipo === 'fechada').at(-1);
fechado.mesesFechados = [...(cf.mesesFechados || []).filter(x => x.periodo !== ult.ym), { periodo: ult.ym, itau: ult.valor, lancamentosApp: [{ data: `${ult.ym}-22`, descricao: 'Loja X', valor: 26.7, cat: 'Games' }] }];
const ih = itensDe(ult, m, fechado), hf = tela({ mesVer: ult.ym }, fechado);
confere('mês fechado: a compra guardada e o resto por categoria somam a fatura', ih.length === 3 && Math.abs(soma(ih) - ult.valor) < 0.01, JSON.stringify(ih.map(i => [i.descricao, i.valor])));
confere('mês fechado: mostra a compra e deixa corrigir', /Loja X/.test(hf) && hf.includes(`data-mes-fechado="${ult.ym}"`) && !/data-ct-tipo/.test(hf));
const vazio = { ...cf, mesesFechados: [], historicoItau: cf.historicoItau.map(({ categorias, ...h }) => h) }, hv = tela({ mesVer: ult.ym }, vazio);
confere('mês fechado sem compras guardadas: diz e não mostra busca nem filtros', /guardado só o total/.test(hv) && !/ctBusca|ct-modo/.test(hv));

// 4. filtros e busca
const loja = itens.find(i => i.tipo === 'compra').descricao, hb = tela({ cartaoSel: { busca: loja.toLowerCase() } });
confere('a busca acha a loja e diz quantos itens e quanto', hb.includes(`<b>${loja}</b>`) && /\d+ ite(m|ns) · <b class="num">/.test(hb) && hb.includes(brl(soma(itens.filter(i => i.descricao === loja)))), hb.match(/ct-cab[^]{0,120}/)?.[0]);
confere('busca sem resultado: diz o que fazer', /Apague a busca/.test(tela({ cartaoSel: { busca: 'zzzz' } })));
const hr = tela({ cartaoSel: { tipo: 'rec' } });
confere('Recorrentes: todas, com quanto custam por mês e por ano, Revisar e Nova', (hr.match(/data-assinatura="/g) || []).length === it.assinaturas.length && /por mês · /.test(hr) && /data-revisar-assinaturas/.test(hr) && /data-nova-recorrente/.test(hr));
const semUma = structuredClone(cf); semUma.despesasVariaveis.find(x => x.id === 'var-itau').assinaturas[0].foraDoMes = cf.periodo;
confere('recorrente fora só desta fatura continua editável', /Fora desta fatura[^]*data-assinatura="0"/.test(tela({ cartaoSel: { tipo: 'rec' } }, semUma)));

// 5. o Rafael só vê
const rafael = nb(cartaoCv(m, cf, ctx, { cartaoSel: { tipo: 'rec' } })) + nb(cartaoCv(m, cf, ctx, {})) + nb(cartaoCv(m, cf, ctx, { mesVer: futuras[0].ym }));
confere('sem token: nada que edite', !/data-(compra|compra-fatura|assinatura|parcelamento|nova-recorrente|orcamento|mes-fechado|marcar-outros|entrada-futura)[="\s>]/.test(rafael), rafael.match(/data-(compra|assinatura|parcelamento|nova-recorrente)[^>]*/)?.[0]);

// 6. a meta: cabe, passou, sem meta e sem fatura (o que a composição antiga conferia, v9.20)
const c = { itau: 3000, parcelas: 1000, agendado: 500, gastoLivre: 1500, itauProjetado: 4200, diasRest: 11 }, simples = { periodo: '2026-11', regras: { limiteSaudavelItau: 5600 }, despesasVariaveis: [{ id: 'var-itau', valor: 3000 }] };
const cabe = alto({}, simples, { c }), passou = alto({}, simples, { c: { ...c, itau: 6000, gastoLivre: 4500, itauProjetado: 7000 } }), semMeta = alto({}, { ...simples, regras: {} }, { c }), nada = alto({}, { periodo: '2026-11', despesasVariaveis: [] }, { c: { itau: 0 } });
confere('cabe: quanto ainda cabe, o ritmo e a meta', cabe.valor === 3000 && cabe.fato['Ainda cabe'] === '2.600' && cabe.fato.Meta === '5.600' && /ritmo/.test(Object.keys(cabe.fato).join()), JSON.stringify(cabe.fato));
confere('passou: quanto, e o ritmo', passou.fato['Passou da meta'] === '400' && !('Ainda cabe' in passou.fato), JSON.stringify(passou.fato));
confere('sem meta: sem "cabe" nem linha da meta', !/Ainda cabe|Passou|meta/i.test(Object.keys(semMeta.fato).join()) && !/class="rg-meta/.test(semMeta.grafico), JSON.stringify(semMeta.fato));
confere('sem fatura: não quebra', !/NaN|undefined|Infinity/.test(nada.txt + cabe.txt + passou.txt + semMeta.txt) && nada.valor === 0, nada.txt.slice(0, 300));

// 7. mora no Mês: a chave do topo; o Resumo ficou sem os filtros repetidos
const op = { github: true, hoje, agora, abertos: new Set() }, resumo = htmlAba('mes', m, cf, op), noCartao = htmlAba('mes', m, cf, { ...op, abertos: new Set(['cartao-mes']) });
confere('as vistas Conta e Cartão no lugar do título', cabecaDaTela('mes', m, cf, null, agora, { vista: 'cartao' }).vistas.map(v => v.join()).join() === 'resumo,Conta,cartao,Cartão');
confere('a fatura item a item mora num lugar só', !/ct14/.test(resumo) && !/name="mes-filtro" value="(cartao|cat)"/.test(resumo) && /class="ct14"/.test(noCartao));

// 8. o navegador que desiste da animação da troca de aba (aparelho ocupado) não vira erro; erro no desenho continua sendo
const { comTransicao } = await import(R + 'movimento.js');
const soltos = []; process.on('unhandledRejection', e => soltos.push(e.message));
globalThis.document = { startViewTransition: f => { f(); return { ready: Promise.reject(new Error('desistiu')), updateCallbackDone: Promise.reject(new Error('desenho')) }; } };
let desenhou = false; comTransicao(() => { desenhou = true; }); await new Promise(r => setTimeout(r, 20));
confere('animação abortada: a tela troca e só o erro de desenho aparece', desenhou && soltos.join() === 'desenho', soltos.join());

console.log(`v14.4 Cartão: ${ok} ok, ${falhas} falhas`);
process.exit(falhas ? 1 : 0);
