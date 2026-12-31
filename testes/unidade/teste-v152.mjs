// v15.2 — a janela inteira no computador e o gráfico com o dedo: o que dá para conferir sem navegador (o resto é R42 e R42b).
import { readFileSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const R = new URL('../../app/', import.meta.url), ler = f => readFileSync(new URL(f, R), 'utf8');
const { gerarDemo } = await import(new URL('demo/gerar.js', R));
const { rodarMotor } = await import(new URL('motor.js', R));
const { conhecidosNaProjecao } = await import(new URL('lancamentos.js', R));
const { COMPUTADOR, htmlAba, LARGO } = await import(new URL('telas.js', R));
const { faturasDoCartao, itensDe, resumoDoCartaoCv } = await import(new URL('telaCartao.js', R));
const { linhaRegua } = await import(new URL('regua.js', R));
let ok = 0, falhas = 0;
const confere = (nome, cond, extra = '') => { if (cond) { ok++; console.log('PASSA', nome); } else { falhas++; console.log('FALHA', nome, extra); } };

const hoje = '2026-12-17', agora = new Date(`${hoje}T14:00:00-03:00`), { cf, cart } = gerarDemo(hoje), m = rodarMotor(conhecidosNaProjecao(cf));
const tela = (aba, largura) => htmlAba(aba, m, cf, { github: true, carteira: cart, agora, hoje, abertos: new Set(), largura });
const linhas = h => (h.match(/class="linha-cv/g) || []).length;
confere('Hoje: as compras só no computador', !/Últimas compras/.test(tela('inicio', 390)) && !/Últimas compras/.test(tela('inicio')) && /Últimas compras/.test(tela('inicio', COMPUTADOR)) && /Onde o cartão foi/.test(tela('inicio', COMPUTADOR)));
confere('Mês: com duas colunas as listas mostram mais', linhas(tela('mes', LARGO)) > linhas(tela('mes', 1280)) && linhas(tela('mes', 1280)) === linhas(tela('mes', 390)));
confere('as larguras do código são as do estilo.css', ler('estilo.css').includes(`@media (min-width:${COMPUTADOR}px)`));

// a mesma fatura do Cartão, sem conta nova: as 5 compras mais novas, com os valores de lá
const f = faturasDoCartao(m, cf).find(x => x.tipo === 'aberta'), compras = itensDe(f, m, cf).filter(i => i.tipo === 'compra' && i.data?.length === 10).sort((a, b) => b.data.localeCompare(a.data));
const h = resumoDoCartaoCv(m, cf, { github: true }), nomes = [...h.split('Onde o cartão foi')[0].matchAll(/<span class="li-txt"><b>([^<]+)/g)].map(x => x[1]);
confere('últimas compras: as 5 mais novas da fatura aberta', nomes.length === 5 && nomes[0] === compras[0].descricao, nomes.join());
confere('sem token, a compra não abre o editor', !/data-compra/.test(resumoDoCartaoCv(m, cf)));

const g = linhaRegua({ pontos: [{ v: 0, dica: 'a' }, { v: 50, dica: 'b' }, { v: 100, dica: 'c' }], de: 0, ate: 100 });
confere('o ponto do dedo fica na altura do valor', /--y:100"/.test(g) && /--y:50"/.test(g) && /--y:0"/.test(g));
const css = ler('estilo.css');
confere('gráfico: de lado é do gráfico, para cima e para baixo é da tela', /\.rg\{[^}]*touch-action:pan-y/.test(css) && /\.rg-rola\[data-rola\]\{[^}]*touch-action:pan-x pan-y/.test(css) && !/\.rg-toque\{[^}]*touch-action/.test(css));
confere('nenhum botão com menos de 44 px de altura mínima', !/(button|sugestao|principal|rev11-bt|cat-rapida)[^{}]*\{[^}]*min-height:([1-3]\d|4[0-3])px/.test(css));

console.log(`v15.2: ${ok} ok, ${falhas} falhas`);
process.exit(falhas ? 1 : 0);
