// v15.0 — "Régua": a regra do visual (DESIGN.md), cobrada. Tamanho de letra, peso, canto ou cor fora da lista, quadro numa lista,
// ou tela que não siga número → frase → gráfico → até 3 fatos: este teste recusa. Roda sem dados reais.
import { readdirSync, readFileSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const R = new URL('../../app/', import.meta.url), ler = f => readFileSync(new URL(f, R), 'utf8');

let ok = 0, falhas = 0;
const confere = (nome, cond, extra = '') => { if (cond) { ok++; console.log('PASSA', nome); } else { falhas++; console.log('FALHA', nome, extra); } };

// ---------- 1. o estilo só usa o que está na lista ----------
const css = ler('estilo.css').replace(/\/\*[\s\S]*?\*\//g, ''), regra = css.replace(/@font-face\{[^}]*\}/, '').replace(/:root\{[^}]*\}/, ''); // sem a definição dos valores
const valores = nome => [...regra.matchAll(new RegExp(`(?<![\\w-])${nome}:([^;}]+)`, 'g'))].map(x => x[1].replace('!important', '').trim());
const fora = (nome, pode) => [...new Set(valores(nome).filter(v => !pode.test(v)))];
const lista = (o, nome, pode) => confere(o, valores(nome).length > 0 && !fora(nome, pode).length, fora(nome, pode).join(' | '));
lista('letra: só os 6 tamanhos e o número', 'font-size', /^(var\(--(t[1-6]|num|letra)\)|inherit)$/);
lista('letra na forma curta: idem', 'font', /^(inherit|400 var\(--t[1-6]\)\/[\d.]+ var\(--(sans|mono)\))$/);
lista('peso: 300, 400, 500 e 600', 'font-weight', /^(300|400|500|600|inherit)$/);
lista('canto: 0, 12, 24 e redondo', 'border-radius', /^(0|50%|inherit|var\(--(canto|canto2|redondo)\)|var\(--canto2\) var\(--canto2\) 0 0)$/);
const cores = regra.match(/#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|oklch|color-mix)\(|(?<=[:\s])(white|black|red|green|blue|orange|yellow|gray|grey)(?=[;\s}])/gi) || [];
confere('cor: só as da lista, pelo nome', !cores.length, [...new Set(cores)].join(' | '));
confere('sem sombra solta (o que separa é espaço e fio)', valores('box-shadow').every(v => /^(none|inset |0 0 0 )/.test(v)), valores('box-shadow').join(' | '));
const raiz = css.match(/:root\{([^}]*)\}/)[1], token = n => raiz.match(new RegExp(`--${n}:([^;]+);`))?.[1].trim();
confere('os tamanhos são 12, 13, 15, 17, 20, 40 e o número 80', ['t1', 't2', 't3', 't4', 't5', 't6', 'num'].map(token).join() === '12px,13px,15px,17px,20px,40px,80px');

// a tabela de cores do DESIGN.md é a mesma do estilo
const design = readFileSync(new URL('../../DESIGN.md', import.meta.url), 'utf8');
for (const n of ['fundo', 'elevado', 'campo', 'texto', 'texto2', 'apagado', 'pessego', 'alerta', 'dado', 'dado-medio', 'dado-fraco']) confere(`DESIGN.md: --${n} é ${token(n)}`, design.toLowerCase().includes(`\`--${n}\` | \`${token(n)}\``.toLowerCase()));

// ---------- 2. sem quadros: lista, linha, seção e bloco não têm fundo, borda em volta nem canto ----------
const regras = [...regra.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(x => [x[1].trim(), x[2]]);
const QUADRO = /(^|[;\s])(background|background-color|border-radius|box-shadow|border):(?!\s*(none|0|transparent))/;
for (const c of ['.bloco-cv', '.secao-cv', '.lista-cv', '.linha-cv', '.barras-cv', '.fatos-cv', '.app-aba', '.topo-carvao']) {
  const ruins = regras.filter(([s, corpo]) => s.split(',').some(p => p.trim().endsWith(c)) && QUADRO.test(corpo));
  confere(`${c} não é um quadro`, !ruins.length, ruins.map(x => x.join('{')).join(' | '));
}
const comEstilo = readdirSync(R).filter(f => f.endsWith('.js') && f !== 'novidades.js').flatMap(f => (ler(f).match(/style="[^"]*(font|color|background|radius|shadow)[^"]*"/g) || []).map(x => `${f}: ${x}`));
confere('nenhum estilo escrito à mão no HTML das telas (cor, letra, canto)', !comEstilo.length, comEstilo.slice(0, 4).join(' | '));

// ---------- 3. toda tela tem o mesmo alto, na mesma ordem ----------
const { gerarDemo } = await import(new URL('demo/gerar.js', R));
const { rodarMotor } = await import(new URL('motor.js', R));
const { conhecidosNaProjecao } = await import(new URL('lancamentos.js', R));
const { cabecaDaTela, gastoDiaADia, sobraDosMeses, investidoMesAMes } = await import(new URL('cabeca.js', R));
const { htmlTopoCarvao } = await import(new URL('v10.js', R));
const { htmlAba } = await import(new URL('telas.js', R));
const { ritmoLivre } = await import(new URL('indicadores.js', R));
const { limiteDoCartao } = await import(new URL('cartao.js', R));
const { contexto } = await import(new URL('resumo.js', R));
const hoje = '2026-12-17', agora = new Date(`${hoje}T14:00:00-03:00`), { cf, cart } = gerarDemo(hoje), m = rodarMotor(conhecidosNaProjecao(cf));
for (const [aba, vista] of [['inicio'], ['mes'], ['mes', 'cartao'], ['carteira'], ['analises'], ['mais']]) {
  const x = cabecaDaTela(aba, m, cf, cart, agora, { vista, github: true }), h = htmlTopoCarvao(x), nome = vista || aba;
  const pos = ['class="topo-eyebrow"', 'class="topo-num', 'class="topo-frase"', 'class="rg', 'class="fatos-cv"'].map(t => h.indexOf(t));
  confere(`${nome}: rótulo, número, frase, gráfico e fatos, nesta ordem`, pos.every((p, i) => p > (i ? pos[i - 1] : 0)), pos.join());
  confere(`${nome}: 1 gráfico e de 2 a 3 fatos`, (h.match(/class="rg"/g) || h.match(/class="rg[ "]/g) || []).length === 1 && x.fatos.length >= 2 && x.fatos.length <= 3, `${(h.match(/class="rg[ "]/g) || []).length} · ${x.fatos.length}`);
  const tela = htmlAba(aba, m, cf, { github: true, carteira: cart, agora, hoje, abertos: new Set(vista ? ['cartao-mes'] : []) });
  const cifra = (tela.match(/<span class="li-val"><b class="num">[^]*?<\/b>/g) || []).filter(v => /R\$/.test(v));
  confere(`${nome}: valor de lista sem o "R$"`, !cifra.length, cifra.slice(0, 2).join(' | '));
}

// ---------- 4. os gráficos do alto contam o mesmo que o número ----------
const ctx = contexto(cf, agora), rt = ritmoLivre(m.c, limiteDoCartao(cf), ctx), dias = gastoDiaADia(m, cf, rt);
confere('Hoje: o último ponto do gasto é o gasto livre da tela, e nunca desce', dias[rt.dia - 1] === rt.gasto && dias.slice(0, rt.dia).every((v, i) => !i || v >= dias[i - 1] - 0.001) && dias.slice(rt.dia).every(v => v === null), `${dias[rt.dia - 1]} × ${rt.gasto}`);
const sobra = sobraDosMeses(m, cf), aberto = sobra.find(x => x.tipo === 'aberto');
confere('Mês e Plano: a sobra do mês aberto é a do motor, em ordem', aberto.v === (m.c.saldoProj ?? m.c.saldo) && sobra.every((x, i) => !i || x.ym > sobra[i - 1].ym), sobra.map(x => x.ym).join());
confere('Patrimônio: o último ponto é o número de cima', investidoMesAMes(cart, 123).at(-1).v === 123);
const semNada = cabecaDaTela('carteira', m, cf, null, agora);
confere('sem carteira: só o título, sem quebrar', semNada.valor === null && !/NaN|undefined/.test(htmlTopoCarvao(semNada)));

console.log(`v15.0 Régua: ${ok} ok, ${falhas} falhas`);
process.exit(falhas ? 1 : 0);
