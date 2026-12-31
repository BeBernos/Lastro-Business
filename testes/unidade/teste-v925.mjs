// v9.25 — o sistema de componentes para todo o conteúdo + o topo do Mês (era o Caixa). Roda sem dados reais.
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { numerosDoTopo } = await import('../../app/v10.js');
const { cabecaDaTela } = await import('../../app/cabeca.js');

let ok = 0, falhas = 0;
const confere = (nome, cond, extra = '') => { if (cond) { ok++; console.log('PASSA', nome); } else { falhas++; console.log('FALHA', nome, extra); } };
const nb = o => JSON.parse(JSON.stringify(o).replace(/ /g, ' '));
const agora = new Date('2026-11-14T21:00:00-03:00');
const dados = { periodo: '2026-11', calendario: {}, regras: {}, caixaInicial: 4247.97 };
// um ponto por dia, como no motor: até o dia 13 R$ 900, hoje (14) R$ 4.247,97, dia 20 o mínimo, dia 30 o salário
const tl = { porDia: Array.from({ length: 30 }, (_, i) => ({ dia: i + 1, saldo: i < 13 ? 900 : i === 19 ? 3100 : i === 29 ? 14968 : 4247.97 })) };
const t = nb(numerosDoTopo('mes', { c: { caixa: 4000, diasRest: 16 }, tl }, dados, null, agora));
confere('Mês: na conta hoje = o confirmado até hoje (v11.6.3)', t.eyebrow === 'Na conta hoje' && t.valor === 4247.97, JSON.stringify(t));
const alto = cabecaDaTela('mes', { c: { caixa: 4000, diasRest: 16 }, tl }, dados, null, agora);
confere('Mês: o menor saldo daqui em diante escrito no gráfico e como fecha', /3,1 mil/.test(alto.grafico) && alto.fatos.at(-1).rotulo === 'Fecha com' && /14\.968/.test(alto.fatos.at(-1).valor), JSON.stringify(alto.fatos));
const neg = cabecaDaTela('mes', { c: { caixa: 100 }, tl: { porDia: Array.from({ length: 30 }, (_, i) => ({ dia: i + 1, saldo: i === 21 ? -350 : 200 })) } }, dados, null, agora);
confere('Mês: dia no vermelho em destaque no gráfico', /class="rg-v cai">−350</.test(neg.grafico), neg.grafico.match(/rg-v[^<]*</g)?.join());
const sem = numerosDoTopo('mes', { c: {} }, dados, null, agora);
confere('Caixa sem motor: só o título, sem NaN', sem.valor === null && !/NaN|undefined/.test(JSON.stringify(sem)), JSON.stringify(sem));

console.log(`v9.25 sistema Carvão: ${ok} ok, ${falhas} falhas`);
process.exitCode = falhas ? 1 : 0;
