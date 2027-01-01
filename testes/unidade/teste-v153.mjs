// v15.3 — ligar uma vez e valer em todos os aparelhos que lançam (ligacoes.js, mcp/ligacoes); a Binance só com leitura; e o
// lançamento parado que encontra o mês virado noutro aparelho (noMesmoMes). Dados de demonstração, sem rede.
process.env.TZ = 'America/Sao_Paulo';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const A = '../../app/';
const { juntarLigacoes } = await import(A + 'ligacoes.js');
const { soLeitura } = await import(A + 'binance.js');
const { b64, cifrar, decifrar, importarChave } = await import(A + 'cofre.js');
const { rotaConector } = await import('../../worker/mcp.js');
const { gerarDemo } = await import(A + 'demo/gerar.js');
const L = await import(A + 'lancamentos.js');
const { noMesmoMes, pendentesDaVirada, virarMes } = await import(A + 'virada.js');
const { errosNovos, juntarTres } = await import(A + 'parcial.js');
const { acertarCaixa } = await import(A + 'cartao.js');
const { faturaCartao } = await import(A + 'motor.js');

let falhas = 0;
const ok = (nome, cond, ver = '') => { console.log(`${cond ? 'PASSA' : 'FALHA'} ${nome}${cond ? '' : ` ${ver}`}`); if (!cond) falhas++; };
const erroDe = async f => { try { await f(); return ''; } catch (e) { return e.message; } };

// 1. a mais nova de cada uma vale
const x = (dado, em) => ({ dado, em });
let j = juntarLigacoes({ github: x('t', '') }, { pluggy: x('it', '2026-12-31'), binance: x('b', '') });
ok('aparelho com só o GitHub recebe o Itaú e a Binance, e manda o dele', j.trazer.join() === 'pluggy,binance' && j.mandar && j.tudo.github.dado === 't');
j = juntarLigacoes({ github: x('t', ''), pluggy: x('it', '2') }, { github: x('t', ''), pluggy: x('it', '2') });
ok('tudo igual: nem traz nem manda', !j.trazer.length && !j.mandar);
j = juntarLigacoes({ pluggy: x(null, '3') }, { pluggy: x('it', '2') });
ok('desligou aqui: desliga nos outros', !j.trazer.length && j.mandar && j.tudo.pluggy.dado === null);
j = juntarLigacoes({ pluggy: x('it', '2') }, { pluggy: x(null, '3') });
ok('desligou noutro: desliga aqui', j.trazer.join() === 'pluggy' && !j.mandar);
ok('primeiro aparelho: manda tudo', juntarLigacoes({ github: x('t', '') }, {}).mandar);

// 2. o servidor só entrega a quem escreve no repositório
const bruta = crypto.getRandomValues(new Uint8Array(32)), sal = crypto.getRandomValues(new Uint8Array(16)), chave = await importarChave(bruta);
globalThis.fetch = async (url, op) => { const t = op.headers.Authorization.slice(7), repo = new URL(url).pathname.slice(7);
  return t === 'errado' ? new Response('{}', { status: 401 }) : new Response(JSON.stringify({ full_name: repo, permissions: { push: t !== 'leitura' } })); };
let conector = { repo: 'fam/lastro', chave: b64.de(bruta) }, guardadas = null;
const armazem = { lerConector: async () => conector, lerLigacoes: async () => guardadas, gravarLigacoes: async e => { guardadas = e; } };
const pedir = async corpo => (await rotaConector('ligacoes', new Request('https://x/mcp/ligacoes', { method: 'POST', body: JSON.stringify({ repo: 'fam/lastro', token: 'bom', ...corpo }) }), {}, armazem)).json();
const env = await cifrar({ pluggy: x('segredo-do-itau', '1') }, chave, sal, 1000);
ok('nada guardado ainda', (await pedir({})).envelope === null);
ok('guarda e devolve cifrado', (await pedir({ envelope: env })).ok && (await decifrar((await pedir({})).envelope, chave)).pluggy.dado === 'segredo-do-itau' && !JSON.stringify(guardadas).includes('segredo'));
ok('token que só lê: recusa', /não pode publicar/.test(await erroDe(() => pedir({ token: 'leitura' }))));
ok('token errado ou sem token: recusa', /venceu ou está errado/.test(await erroDe(() => pedir({ token: 'errado' }))) && /faltam/.test(await erroDe(() => pedir({ token: undefined }))));
ok('token de outro repositório: recusa', /outro repositório/.test(await erroDe(() => pedir({ repo: 'intruso/repo' }))));
const alheia = await cifrar({}, await importarChave(crypto.getRandomValues(new Uint8Array(32))), sal, 1000);
ok('cifrado com outra chave: recusa e não troca', /chave da família/.test(await erroDe(() => pedir({ envelope: alheia }))) && guardadas !== alheia);
conector = null;
ok('conector desligado: recusa', /desligado/.test(await erroDe(() => pedir({}))));

// 3. Binance: só leitura
const permissoes = async p => { globalThis.fetch = async () => new Response(JSON.stringify(p)); return soLeitura({ chave: 'c', segredo: 's' }); };
const LEITURA = { ipRestrict: false, createTime: 1, enableReading: true, enableWithdrawals: false, enableInternalTransfer: false, permitsUniversalTransfer: false, enableSpotAndMarginTrading: false, enableFixReadOnly: true };
ok('Binance: chave de leitura passa', await permissoes(LEITURA) === true);
ok('Binance: chave que negocia, saca ou transfere não passa', !(await permissoes({ ...LEITURA, enableSpotAndMarginTrading: true })) && !(await permissoes({ ...LEITURA, enableWithdrawals: true })) && !(await permissoes({ ...LEITURA, permitsUniversalTransfer: true })));
ok('Binance: resposta estranha não vale como leitura', !!(await erroDe(() => permissoes([]))));

// 4. a compra ficou parada em dezembro e outro aparelho virou o mês (com uma conta deixada em aberto e uma compra em janeiro)
const demo = gerarDemo('2026-12-30'), base = acertarCaixa(demo.cf), VELHO = base.periodo, NOVO = L.somaMeses(VELHO, 1), dia = d => `${NOVO}-${d}`;
base.despesasVariaveis.push({ id: 'var-aberta', descricao: 'Encanador', categoria: 'Others', valor: 200, dia: 30, status: 'pendente' });
const compra = (d, valor, data, hoje, extra = {}) => acertarCaixa(L.lancarCartao(d, { valor, descricao: 'COMPRA PARADA', cat: 'Others', data, parcelas: 1, origem: 'app', ...extra }, hoje));
const local = compra(compra(base, 50, `${VELHO}-29`, `${VELHO}-30`), 70, `${VELHO}-30`, `${VELHO}-30`);
const foram = pendentesDaVirada(base).filter(p => p.id !== 'var-aberta').map(p => `${p.lista}|${p.id}`);
const virou = virarMes(base, demo.cart, dia('01'), foram).cf, outra = compra(virou, 30, dia('02'), dia('02'));
const juntas = noMesmoMes([base, local, outra]);
ok('os três no mês novo', juntas?.every(v => v.periodo === NOVO));
const { dados } = juntarTres(...juntas, 'caixa'), fat = d => faturaCartao(d).valor, paga = d => d.obrigacoesCaixa.find(o => /fatura/i.test(o.descricao)).valor, perto = (a, b) => Math.abs(a - b) < 0.005;
ok('a fatura que fechou leva as compras paradas', perto(paga(dados) - paga(outra), 120) && perto(dados.mesesFechados.at(-1).itau - outra.mesesFechados.at(-1).itau, 120), `${paga(outra)} → ${paga(dados)}`);
ok('a fatura de janeiro continua a do outro aparelho', perto(fat(dados), fat(outra)), `${fat(outra)} → ${fat(dados)}`);
ok('a conta deixada em aberto continua uma só, em aberto', dados.despesasVariaveis.filter(v => /Encanador/.test(v.descricao)).length === 1);
ok('um mês fechado só, e nenhum dado quebrado', dados.mesesFechados.filter(m => m.periodo === VELHO).length === 1 && !errosNovos(outra, dados, 'caixa').length, JSON.stringify(errosNovos(outra, dados, 'caixa')));
ok('a conta corrente não muda com compra no cartão', perto(dados.caixaInicial, outra.caixaInicial), `${outra.caixaInicial} → ${dados.caixaInicial}`);
const mudaram = Object.keys({ ...outra, ...dados }).filter(k => JSON.stringify(outra[k]) !== JSON.stringify(dados[k]));
ok('o resto fica como o outro aparelho deixou', mudaram.every(k => ['mesesFechados', 'historicoItau', 'obrigacoesCaixa', 'atualizacoes', 'descricoesApp', 'antesDeFechar'].includes(k)), mudaram.join());
// o contrário: aqui o mês virou sozinho com a compra dentro, e o outro aparelho ainda publicou em dezembro
const aqui = virarMes(local, demo.cart, dia('01'), foram).cf, dezembro = compra(base, 15, `${VELHO}-30`, `${VELHO}-30`);
const j2 = noMesmoMes([base, aqui, dezembro]);
ok('o que o outro lançou em dezembro também vira', j2?.every(v => v.periodo === NOVO) && perto(paga(j2[2]) - paga(j2[0]), 15));
ok('mesmo mês: nada muda', noMesmoMes([base, local, base])[1] === local);
const doClaude = structuredClone(outra); for (const m of doClaude.mesesFechados) delete m.fechadoApp;
ok('mês fechado pelo Claude: não inventa (o app avisa)', noMesmoMes([base, local, doClaude]) === null);

// o erro do iPhone (31/12) aparecia em inglês
const { motivo } = await import(A + 'formato.js');
ok('erro do navegador em português; o do app como está', /não deu a permissão/.test(motivo(new DOMException('The request is not allowed', 'NotAllowedError'))) && motivo(new TypeError('Load failed')) === 'sem internet agora' && motivo(new Error('o token é inválido ou expirou')) === 'o token é inválido ou expirou');
process.exit(falhas ? 1 : 0);
