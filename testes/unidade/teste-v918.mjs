// v9.18 — a casca (topo e barra) e as regras do CSS; desde a v11.5 a da Meia-noite, a única interface. Roda sem dados
// reais (família da demonstração).
import { readFileSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { gerarDemo } = await import('../../app/demo/gerar.js');
const { DESTINOS, htmlNavV10, htmlTopoCarvao, numerosDoTopo } = await import('../../app/v10.js');

let ok = 0, falhas = 0;
const confere = (nome, cond, extra = '') => { if (cond) { ok++; console.log('PASSA', nome); } else { falhas++; console.log('FALHA', nome, extra); } };
const agora = new Date('2026-11-14T19:00:00-03:00');
const { cf, cart } = gerarDemo('2026-11-14');
const norm = o => JSON.parse(JSON.stringify(o).replace(/ /g, ' ')); // o formatador usa espaço que não quebra
const m = { c: { saldo: 2282.56, diasRest: 16, itau: 2812, caixa: 2127 } };

confere('cinco destinos: Hoje, Mês, Patrimônio, Plano, Mais (v12.0)', DESTINOS.map(d => d.id).join() === 'hoje,mes,patrimonio,plano,mais', DESTINOS.map(d => d.id).join());
const h = norm(numerosDoTopo('inicio', m, cf, cart, agora));
confere('Hoje: livre até a fatura fechar (o que cabe no cartão) e a gaveta', h.eyebrow === 'Livre até a fatura fechar' && h.valor === 2788 && h.detalhe === 'det-livre', JSON.stringify(h));
confere('Hoje: o dia de hoje por extenso', h.titulo === 'Hoje' && h.sub === 'sábado, 14 de novembro', JSON.stringify(h));
const virado = numerosDoTopo('inicio', m, cf, cart, new Date('2026-12-02T10:00:00-03:00'));
confere('mês virado: "Falta fechar" e sem valor', /^Falta fechar/.test(virado.eyebrow) && virado.valor === null, JSON.stringify(virado));
const semCart = numerosDoTopo('carteira', m, cf, null, agora);
confere('carteira não carregada: aviso e nada de NaN/undefined', semCart.eyebrow === 'Carteira ainda não carregada' && semCart.valor === null && !/NaN|undefined/.test(JSON.stringify(semCart)));
const ct = norm(numerosDoTopo('carteira', m, cf, cart, agora));
confere('Patrimônio: valor e título', ct.valor > 100000 && ct.titulo === 'Patrimônio' && ct.eyebrow === 'Investido', JSON.stringify(ct));
const cc = norm(numerosDoTopo('cartao', m, cf, cart, agora));
confere('Cartão: a fatura é o número do alto', cc.titulo === 'Mês' && cc.valor === 2812 && cc.eyebrow === 'Fatura de novembro', JSON.stringify(cc));
confere('Plano: sem R$ no topo', numerosDoTopo('analises', m, cf, cart, agora).valor === null);

confere('barra do Rafael sem ＋; o Mais (⋯) está no topo', !/appLancar/.test(htmlNavV10('inicio', { lancar: false })) && /id="appMenu"/.test(htmlTopoCarvao({ titulo: 'x' })) && !/id="appMenu"/.test(htmlNavV10('inicio', { lancar: false })));
confere('barra de quem publica com ＋', /id="appLancar"/.test(htmlNavV10('inicio', { lancar: true })));
confere('barra marca o destino atual', /data-aba="carteira"[^>]*aria-current="page"|aria-current="page"[^>]*data-aba="carteira"/.test(htmlNavV10('carteira', { lancar: true })));
const topo = htmlTopoCarvao(h);
confere('topo: número com centavos menores', /class="cent"/.test(topo) && /topo-num/.test(topo) && /appBusca/.test(topo) && /data-olho/.test(topo));
confere('olho ligado: o número sai sem centavos', !/class="cent"/.test(htmlTopoCarvao(h, { esconder: true })));
confere('topo sem valor não mostra R$', !/R\$/.test(htmlTopoCarvao(semCart).replace(/<[^>]+>/g, '')));

// o CSS (cores, tamanhos, pesos, cantos, movimento) é conferido no teste-v150

console.log(`v9.18 casca: ${ok} ok, ${falhas} falhas`);
process.exitCode = falhas ? 1 : 0;
