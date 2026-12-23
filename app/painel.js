// O arquivo do caixa: o JSON dos dados num <script type="application/json" id="cashflow-data">…</script>.
//
// Esse bloco é o contrato com o Agente Financeiro e com os envelopes já publicados. Até a v12.9 ele vinha dentro do painel
// inteiro (HTML com as contas e o desenho); desde a v13.0 as contas são do app (motor.js) e o que se guarda e publica é só
// o bloco, dentro de uma página mínima. Um painel antigo continua entrando: do HTML o app só lê os dados.

const RE_DADOS = /(<script[^>]*id=["']cashflow-data["'][^>]*>)([\s\S]*?)(<\/script>)/i;

export const ehPainel = html => RE_DADOS.test(html);

export function extrairDados(html) {
  const m = html.match(RE_DADOS);
  if (!m) throw new Error('Este HTML não é um painel do Agente Financeiro (falta o bloco cashflow-data).');
  return JSON.parse(m[2]);
}

export function aplicarDados(dados) {
  // "<\/" é um escape válido em JSON e impede que o texto feche a tag <script> antes da hora
  const json = JSON.stringify(dados).replace(/<\//g, '<\\/');
  return `<!doctype html><meta charset="utf-8"><title>Caixa do Lastro</title><script type="application/json" id="cashflow-data">${json}</script><p>Dados do caixa: abra no app Lastro.</p>`;
}

export function resumo(html) {
  const d = extrairDados(html);
  return { periodo: d.periodo, periodoLabel: mesBonito(d.periodoLabel), ultimaAtualizacao: d.ultimaAtualizacao };
}

// Aceita o .html do painel (fica só com os dados dele) ou o .json.
export function lerArquivo(texto) {
  if (ehPainel(texto)) return aplicarDados(extrairDados(texto));
  let dados;
  try {
    dados = JSON.parse(texto);
  } catch {
    throw new Error('Arquivo não reconhecido. Use o painel (.html) ou os dados (.json) gerados pelo agente.');
  }
  if (!dados || !dados.periodo) throw new Error('Esse JSON não parece ser o cashflow (falta "periodo").');
  return aplicarDados(dados);
}

// "OUTUBRO/2026" (como o agente escreve) → "Outubro/2026" para as telas
export const mesBonito = s => (typeof s === 'string' && s === s.toUpperCase() ? s.toLowerCase().replace(/^\p{L}/u, c => c.toUpperCase()) : s);
