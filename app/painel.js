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
const REMENDOS = [
  [[
    "salarios.forEach(r=> add(r.descricao, r.valor, r.dia, 'receita'));",
    "salarios.forEach(r=>{ const v=valorFixaNoMes(r,ym); if(v) add(r.descricao, v, r.dia, 'receita'); }); (state.entradasFuturasApp||[]).filter(e=>e.mes===ym).forEach(e=> add(e.descricao, e.valor, e.dia, 'receita'));",
  ]],
  [[
    "state.receitas.filter(r=>r.categoria==='salario').reduce((s,r)=>s+r.valor,0)",
    "state.receitas.filter(r=>r.categoria==='salario').reduce((s,r)=>s+(r.valorBaseFuturo!==undefined?r.valorBaseFuturo:r.valor),0)",
  ]],
  [[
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
  for (const grupo of REMENDOS) {
    if (!grupo.every(([de]) => h.split(de).length === 2)) continue; // exatamente uma vez cada, senão o grupo fica de fora
    for (const [de, para] of grupo) h = h.split(de).join(para);
  }
  return h;
}
