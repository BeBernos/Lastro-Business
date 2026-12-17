// Dinheiro em texto, um lugar só (v12.3.1; antes havia uma cópia em cada arquivo).
// brl/brl0: para a tela — "−R$ 1.234,56", sinal de menos tipográfico e espaço fixo (nunca quebra no meio).
// brlTexto: para avisos, descrições gravadas e mensagens — "-R$ 1.234,56" com espaço comum; "?" se não for número.
export const brl = v => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace('-', '−').replace(/\s/g, ' ');
export const brl0 = v => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).replace('-', '−').replace(/\s/g, ' ');
export const brlTexto = v => (Number.isFinite(v) ? v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\s/g, ' ') : '?');
