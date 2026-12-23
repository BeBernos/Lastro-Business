// Leitura do arquivo gerado pelo Agente Financeiro.
//
// O painel é um HTML único que carrega os dados num
// <script type="application/json" id="cashflow-data">…</script>.
// Daqui o app tira o resumo (período, data) e, quando chega só o JSON,
// encaixa os dados novos no último HTML conhecido.

const RE_DADOS = /(<script[^>]*id=["']cashflow-data["'][^>]*>)([\s\S]*?)(<\/script>)/i;

export const ehPainel = html => RE_DADOS.test(html);

export function extrairDados(html) {
  const m = html.match(RE_DADOS);
  if (!m) throw new Error('Este HTML não é um painel do Agente Financeiro (falta o bloco cashflow-data).');
  return JSON.parse(m[2]);
}

export function aplicarDados(htmlBase, dados) {
  if (!ehPainel(htmlBase)) throw new Error('Não há um painel base para encaixar os dados.');
  // "<\/" é um escape válido em JSON e impede que o texto feche a tag <script> antes da hora
  const json = JSON.stringify(dados).replace(/<\//g, '<\\/');
  return htmlBase.replace(RE_DADOS, (_, abre, _velho, fecha) => abre + json + fecha);
}

export function resumo(html) {
  const d = extrairDados(html);
  return { periodo: d.periodo, periodoLabel: mesBonito(d.periodoLabel), ultimaAtualizacao: d.ultimaAtualizacao };
}

// Aceita o .html completo do painel ou só o .json de dados (usando htmlBase como molde).
export function lerArquivo(texto, htmlBase) {
  if (ehPainel(texto)) {
    extrairDados(texto); // valida o JSON embutido
    return texto;
  }
  let dados;
  try {
    dados = JSON.parse(texto);
  } catch {
    throw new Error('Arquivo não reconhecido. Use o painel (.html) ou os dados (.json) gerados pelo agente.');
  }
  if (!dados || !dados.periodo) throw new Error('Esse JSON não parece ser o cashflow (falta "periodo").');
  if (!htmlBase) throw new Error('Para importar só o JSON, importe antes um painel .html completo (ele serve de molde).');
  return aplicarDados(htmlBase, dados);
}

// "OUTUBRO/2026" (como o agente escreve) → "Outubro/2026" para as telas
export const mesBonito = s => (typeof s === 'string' && s === s.toUpperCase() ? s.toLowerCase().replace(/^\p{L}/u, c => c.toUpperCase()) : s);

// v11.22 (pedidos do Bruno, itens 1 e 2): o código do painel do agente é o motor, mas tem dois furos que os dados sozinhos
// não fecham. Só no iframe; cada grupo entra inteiro ou não entra (painel com outro código fica como veio).
// 1. entradas de um mês futuro: a projeção usava sempre o salário de hoje e ignorava as entradas agendadas no app.
//    Agora o salário de cada mês passa por valorFixaNoMes (valoresPorMes → valorBaseFuturo → valor, como as contas fixas;
//    conhecidosNaProjecao preenche) e entradasFuturasApp entra no mês dela.
// 2. recorrente do cartão fora só deste mês (foraDoMes): o painel somava no agendado da fatura aberta e o gasto livre
//    caía o mesmo tanto. Agora a fatura aberta deixa a recorrente de fora e as próximas (agendadoTodas) continuam com ela.
// 3. 13º e PPR todo ano (v11.24, o Bruno: "é um direito, tem que ter"): a data de projecaoDecimoTerceiroEPPR só valia no
//    ano dela; agora repete no mesmo mês dos anos seguintes, com os valores de hoje (sem chutar dissídio), na projeção de
//    12 meses e na de 5 anos (que antes não tinha nenhum dos dois).
// 4. o cartão fecha antes do fim do mês (v12.8): o ritmo da fatura contava até o dia 31 mesmo fechando no dia 29.
const REMENDOS = [ // cada um: [nome, ...pares [de, para]]
  ['salário e entradas futuras', [
    "salarios.forEach(r=> add(r.descricao, r.valor, r.dia, 'receita'));",
    "salarios.forEach(r=>{ const v=valorFixaNoMes(r,ym); if(v) add(r.descricao, v, r.dia, 'receita'); }); (state.entradasFuturasApp||[]).filter(e=>e.mes===ym).forEach(e=> add(e.descricao, e.valor, e.dia, 'receita'));",
  ]],
  ['salário que muda nos próximos meses', [
    "state.receitas.filter(r=>r.categoria==='salario').reduce((s,r)=>s+r.valor,0)",
    "state.receitas.filter(r=>r.categoria==='salario').reduce((s,r)=>s+(r.valorBaseFuturo!==undefined?r.valorBaseFuturo:r.valor),0)",
  ]],
  ['13º e PPR todo ano', [
    'if(p && p.dia && p.dia.slice(0,7)===ym)',
    'if(p && p.dia && ym>=p.dia.slice(0,7) && p.dia.slice(5,7)===ym.slice(5,7))',
  ], [
    'if(ppr.dia && ppr.dia.slice(0,7)===ym)',
    'if(ppr.dia && ym>=ppr.dia.slice(0,7) && ppr.dia.slice(5,7)===ym.slice(5,7))',
  ], [
    'const receita=receitaBase;',
    "const receita=receitaBase+(function(){ const x=state.projecaoDecimoTerceiroEPPR||{}, d=x.decimoTerceiro||{}; let t=0; [[d.parcela1,'valor'],[d.parcela2,'valor'],[x.ppr,'liquido']].forEach(([p,k])=>{ if(p&&p.dia&&chave>=p.dia.slice(0,7)&&p.dia.slice(5,7)===chave.slice(5,7)) t+=p[k]||0; }); return t; })();",
  ]],
  ['dia em que o cartão fecha', [
    'const diasRest = Math.max(0, DIAS - Math.max(itauDia, HOJE));',
    'const FIM_CICLO = state.cartaoFechaDia ? Math.min(DIAS, state.cartaoFechaDia - 1) : DIAS; const diasRest = Math.max(0, FIM_CICLO - Math.max(itauDia, HOJE));',
  ], [
    'diaEstouro = dd <= DIAS ? dd : null;',
    'diaEstouro = dd <= FIM_CICLO ? dd : null;',
  ]],
  ['recorrente do cartão fora de um mês', [
    'const somaAssin = (it.assinaturas||[]).reduce((s,a)=>s+a.valor,0);',
    'const somaAssin = (it.assinaturas||[]).filter(a=>a.foraDoMes!==state.periodo).reduce((s,a)=>s+a.valor,0);',
  ], [
    'return {valor, parcelas, agendado, gastoLivre, comprometido:parcelas+agendado, alertas};',
    'return {valor, parcelas, agendado, agendadoTodas:(it.assinaturas||[]).length?Math.round((it.assinaturas||[]).reduce((s,a)=>s+a.valor,0)*100)/100:agendado, gastoLivre, comprometido:parcelas+agendado, alertas};',
  ], [
    'const agendadoBase = fc.agendado;',
    'const agendadoBase = fc.agendadoTodas!==undefined?fc.agendadoTodas:fc.agendado;',
  ], [
    'const agendadoBase = fcLP.agendado;',
    'const agendadoBase = fcLP.agendadoTodas!==undefined?fcLP.agendadoTodas:fcLP.agendado;',
  ]],
];
export function remendarMotor(html) {
  let h = html;
  for (const [, ...grupo] of REMENDOS) {
    if (!grupo.every(([de]) => h.split(de).length === 2)) continue; // exatamente uma vez cada, senão o grupo fica de fora
    for (const [de, para] of grupo) h = h.split(de).join(para);
  }
  return h;
}

// v12.2.1: o remendo procura o texto exato do painel; se o Claude mudar esse código, o grupo é pulado e a projeção perde
// o que ele fazia sem ninguém saber. Devolve o nome dos que não entraram (o painel que já traz a correção não conta).
export function remendosFora(html) {
  return REMENDOS.filter(([, ...grupo]) => !grupo.every(([de]) => html.split(de).length === 2) && !grupo.every(([, para]) => html.includes(para))).map(([nome]) => nome);
}
