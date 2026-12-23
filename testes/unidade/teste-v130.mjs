// v13.0 — o motor de cálculo dentro do app (motor.js), o histórico dos meses fechados à parte (arquivo.js) e o arquivo do
// caixa sem o painel (painel.js). Os números de referência saíram do motor antigo, o painel do agente rodando no Chromium,
// com a família de demonstração. Se o app/demo/gerar.js mudar de propósito, refaça-os com o motor já conferido.
import { readFileSync } from 'node:fs';
const R = new URL('../../app/', import.meta.url).href;
const { rodarMotor } = await import(R + 'motor.js');
const { conhecidosNaProjecao } = await import(R + 'lancamentos.js');
const { gerarDemo } = await import(R + 'demo/gerar.js');
const { itensDoHistorico, juntarHistorico, semOGuardado } = await import(R + 'arquivo.js');
const { aplicarDados, extrairDados, lerArquivo } = await import(R + 'painel.js');
const { errosDosDados } = await import(R + 'parcial.js');

let ok = 0, falhas = 0;
const confere = (nome, cond, extra = '') => { if (cond) { ok++; console.log('PASSA', nome); } else { falhas++; console.log('FALHA', nome, extra); } };
const c2 = v => Math.round(v * 100) / 100, igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const motor = d => rodarMotor(conhecidosNaProjecao(d));

// 1. os mesmos números do motor antigo
const REFERENCIA = {
  '2026-12-10': { mes: [2319.47, 2614.97, 5299.05, -203.63, 14967.77], doze: [14771.82, 14679.29, 14586.76, 14494.23, 14814.2, 15134.17, 15454.14, 16164.01, 16873.88, 17583.75, 18293.62, 19003.49], anos: [204770.97, 229979.09, 257203.86, 286606.61, 318361.58], alertas: ['Meta de poupança abaixo do alvo', 'Salário não cobre o mês projetado'] },
  '2027-07-05': { mes: [10497.67, 1946.93, 5270.07, -174.65, 14967.77], doze: [14800.8, 14708.27, 14615.74, 14523.21, 14843.18, 15163.15, 15483.12, 16192.99, 16902.86, 17612.73, 18322.6, 19032.47], anos: [213603.42, 239518.14, 267506.03, 297732.96, 330378.04], alertas: ['Meta de poupança abaixo do alvo', 'Salário não cobre o mês projetado'] },
};
for (const [dia, ref] of Object.entries(REFERENCIA)) {
  const m = motor(gerarDemo(dia).cf);
  const mes = [m.c.caixa, m.c.itau, m.c.itauProjetado, m.c.saldoProj, m.tl.final].map(c2);
  confere(`${dia}: o mês (caixa, fatura, projeção, sobra, fim do mês)`, igual(mes, ref.mes), JSON.stringify(mes));
  confere(`${dia}: os 12 meses`, igual(m.p12.meses.map(x => c2(x.final)), ref.doze));
  confere(`${dia}: os 5 anos`, igual([11, 23, 35, 47, 59].map(i => c2(m.plp.meses[i].patrimonio)), ref.anos));
  confere(`${dia}: os alertas`, igual(m.alertas.map(a => a.titulo), ref.alertas), JSON.stringify(m.alertas));
}

// 2. dado que o motor não calcula é recusado antes de gravar (senão a família ficaria sem tela)
const demo = gerarDemo('2026-12-10').cf;
confere('dados bons: sem erro', !errosDosDados(demo, 'caixa').length, errosDosDados(demo, 'caixa').join());
const semCaixa = { ...demo }; delete semCaixa.caixaInicial;
confere('sem o caixa inicial: recusa e diz por quê', /motor/.test(errosDosDados(semCaixa, 'caixa').join()), errosDosDados(semCaixa, 'caixa').join());

// 3. o arquivo do caixa: só os dados, e o painel antigo continua entrando
const html = aplicarDados(demo);
confere('grava e lê os mesmos dados', igual(extrairDados(html), JSON.parse(JSON.stringify(demo))));
confere('sem código nem desenho do painel', html.length < JSON.stringify(demo).length + 400 && html.split('<script').length === 2);
const antigo = `<html><body><script type="application/json" id="cashflow-data">${JSON.stringify(demo)}</script><script>var calc = () => 1;</script></body></html>`;
confere('painel antigo (.html) e dados (.json) viram o mesmo arquivo', lerArquivo(antigo) === html && lerArquivo(JSON.stringify(demo)) === html);
confere('texto com </script> não fecha o bloco antes da hora', extrairDados(aplicarDados({ periodo: '2026-12', x: '</script><b>' })).x === '</script><b>');

// 4. o histórico dos meses fechados vai para o arquivo à parte, sem perder nada
const cx = { periodo: '2026-12', mesesFechados: [{ periodo: '2026-10', resultado: 5, changelog: [{ data: '2026-10-03', acao: 'a' }] }, { periodo: '2026-11', resultado: 7 }],
  atualizacoes: [{ data: '2026-11-30', acao: 'b' }, { data: '2026-12-01', acao: 'c' }, { acao: 'sem data' }] };
const guardado = juntarHistorico(null, cx), leve = semOGuardado(cx, guardado);
confere('guarda o changelog e as linhas dos meses passados', igual(guardado.itens.map(i => `${i.mes} ${i.de}`), ['2026-10 changelog', '2026-11 atualizacoes']));
confere('o caixa fica com o mês aberto e os totais dos fechados', igual(leve.atualizacoes, [cx.atualizacoes[1], cx.atualizacoes[2]]) && igual(leve.mesesFechados, [{ periodo: '2026-10', resultado: 5 }, { periodo: '2026-11', resultado: 7 }]));
confere('tudo o que saiu está no arquivo', igual(guardado.itens.map(i => i.valor), [cx.mesesFechados[0].changelog, cx.atualizacoes[0]]));
confere('os dados de origem não mudam', !!cx.mesesFechados[0].changelog && cx.atualizacoes.length === 3);
confere('o que não chegou ao arquivo não sai do caixa', igual(semOGuardado(cx, { itens: [] }), cx) && igual(semOGuardado(cx, null), cx));
confere('de novo: nada a guardar, nada em dobro', !itensDoHistorico(leve).length && juntarHistorico(guardado, leve) === guardado && juntarHistorico(guardado, cx) === guardado);
const depois = juntarHistorico(guardado, { ...leve, periodo: '2027-01' });
confere('mês novo soma ao que já estava', depois.itens.length === 3 && depois.itens[2].mes === '2026-12');

// 5. o título do commit não é cifrado: nunca leva o que foi lançado (privacidade)
for (const f of ['app/app.js', 'worker/mcp.js']) {
  const s = readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
  confere(`${f}: título neutro`, /const TITULO_COMMIT = 'Lastro: dados atualizados pelo (app|conector)'/.test(s) && !/mensagem: `/.test(s));
}

console.log(`\n${ok} passaram, ${falhas} falharam`);
process.exit(falhas ? 1 : 0);
