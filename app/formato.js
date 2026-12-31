// Dinheiro em texto, um lugar só (v12.3.1; antes havia uma cópia em cada arquivo).
// brl/brl0: para a tela — "−R$ 1.234,56", sinal de menos tipográfico e espaço fixo (nunca quebra no meio).
// brlTexto: para avisos, descrições gravadas e mensagens — "-R$ 1.234,56" com espaço comum; "?" se não for número.
// formatador pronto: toLocaleString montava um a cada número (v14.3)
const centavos = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }), inteiro = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
export const brl = v => centavos.format(Number(v) || 0).replace('-', '−').replace(/\s/g, '\u00a0');
export const brl0 = v => inteiro.format(Number(v) || 0).replace('-', '−').replace(/\s/g, '\u00a0');
export const brlTexto = v => (Number.isFinite(v) ? centavos.format(v).replace(/\s/g, ' ') : '?');
