// v9.26 — redesenho "Carteira de cartões": componentes puros (app/carvao.js). Roda sem dados reais.
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const cv = await import('../../app/carvao.js');

let ok = 0, falhas = 0;
const confere = (nome, cond, extra = '') => { if (cond) { ok++; console.log('PASSA', nome); } else { falhas++; console.log('FALHA', nome, extra); } };

const b = cv.barrasAlvoCv([{ rotulo: 'Renda fixa', valor: '44%', atual: 44, alvo: 30 }, { rotulo: 'Dólar', valor: '13%', atual: 13, alvo: 20, tom: 'atencao' }]);
confere('barras: a maior vira 90% e o alvo é um risco', /width:90%/.test(b) && /left:61\.36%/.test(b), b.match(/(width|left):[\d.]+%/g)?.join());
confere('barras sem alvo não desenham traço', !cv.barrasAlvoCv([{ rotulo: 'Mercado', valor: 'R$ 300', atual: 300, alvo: null }]).includes('<em'));

const l = cv.linhaCv({ titulo: 'Luz', sub: 'dia 20', valor: 'R$ 200', attr: 'data-conta="despesasFixas|luz"', acao: { rotulo: 'Paguei', attr: 'data-pagar="despesasFixas|luz"' } });
confere('linha com toque e ação separados', /class="li-corpo" data-conta="despesasFixas\|luz"/.test(l) && /class="li-acao" data-pagar="despesasFixas\|luz">Paguei/.test(l));
confere('linha só leitura sem botão', !cv.linhaCv({ titulo: 'Luz', valor: 'R$ 200' }).includes('<button'));
confere('na lista o dinheiro sai sem o R$, e o olho ainda sabe o que esconder', cv.semRS('+R$\u00a01.200,50') === '+<span class="rg-v">1.200,50</span>' && !/R\$/.test(l));
confere('seção com âncora e contagem', cv.secaoCv('Seus ativos', { id: 'v10-carteira-ativos', contagem: 8 }) === '<div class="secao-cv" id="v10-carteira-ativos"><h2>Seus ativos<small>8</small></h2></div>');
confere('textos escapados', !cv.linhaCv({ titulo: '<script>' }).includes('<script>'));

confere('ação redonda tem nome acessível', /aria-label="Paguei: Luz"/.test(cv.linhaCv({ titulo: 'Luz', acao: { rotulo: 'Paguei', attr: 'data-pagar="x"', icone: cv.CHECK } })));

const { numerosDoTopo, htmlTopoCarvao } = await import('../../app/v10.js');
// v11.3: a nota de saúde saiu; o Plano mostra os passos feitos — um número que não é dinheiro
const plano = numerosDoTopo('analises', { c: {} }, { periodo: '2026-11' }, { plano_acao: { passos: [{ status: 'CONCLUIDO', quando: '2026-11-10' }, { status: 'PENDENTE', quando: '2026-11-30' }] } }, new Date('2026-11-14T21:00:00-03:00'));
confere('Plano: os passos feitos no topo (não é dinheiro)', plano.valor === null && plano.numeroTexto === '1' && plano.numeroSufixo === ' de 2', JSON.stringify(plano));
const th = htmlTopoCarvao(plano);
confere('topo desenha o número sem R$', /class="topo-num num"[^>]*>1<small class="sufixo"> de 2/.test(th) && !th.includes('R$'), th.slice(0, 400));
confere('sem plano: só o título', numerosDoTopo('analises', { c: {} }, { periodo: '2026-11' }, null, new Date()).numeroTexto === '');

console.log(`v9.26 componentes Carteira de cartões: ${ok} ok, ${falhas} falhas`);
process.exitCode = falhas ? 1 : 0;
