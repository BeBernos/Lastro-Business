// v9.29 — o que o Bruno pediu depois de ver a 9.28: abertura só com a digital, barra alinhada com "Carteira",
// "Tudo do painel" sem repetir as telas novas e no desenho novo, e a folha "Levar para o Claude" no lugar. Roda sem dados reais.
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { htmlAberturaV10, htmlNavV10 } = await import('../../app/v10.js');

let ok = 0, falhas = 0;
const confere = (nome, cond, extra = '') => { if (cond) { ok++; console.log('PASSA', nome); } else { falhas++; console.log('FALHA', nome, extra); } };

const a = htmlAberturaV10({ agora: new Date('2026-11-15T21:00:00-03:00') });
confere('abertura: só a marca da digital, sem "Toque para abrir"', /class="abertura-dica"><svg/.test(a) && !/Toque para abrir/i.test(a), a.match(/abertura-dica[\s\S]{0,80}/)?.[0]);
const nav = htmlNavV10('inicio', { lancar: true });
confere('barra: "Patrimônio" (era Carteira, antes Investimentos)', /<span>Patrimônio<\/span>/.test(nav) && !/Investimentos|Carteira/.test(nav));

console.log(`v9.29 ajustes do Bruno: ${ok} ok, ${falhas} falhas`);
process.exitCode = falhas ? 1 : 0;
