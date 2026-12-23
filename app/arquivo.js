// O histórico dos meses fechados, guardado à parte (v13.0). Funções puras.
//
// Metade do arquivo do caixa era a lista de mudanças de cada mês fechado (mesesFechados[].changelog) e as linhas de
// `atualizacoes` dos meses que já passaram: nenhuma conta nem tela usa. Nada é apagado: vai para um arquivo cifrado
// próprio (arquivo/historico.enc, fora de app/) e só depois de guardado sai do caixa. O Claude lê pelo conector
// (ler_dados, arquivo "historico"). Quem envia é guardarHistorico (app.js).
// Formato: { itens: [{ mes: 'AAAA-MM', de: 'changelog' | 'atualizacoes', valor }] }

const mesDe = a => (/^\d{4}-\d{2}/.test(a?.data || '') ? a.data.slice(0, 7) : null);

export function itensDoHistorico(dados) {
  return [
    ...(dados.mesesFechados || []).filter(m => m?.changelog?.length).map(m => ({ mes: m.periodo, de: 'changelog', valor: m.changelog })),
    ...(dados.atualizacoes || []).filter(a => mesDe(a) && mesDe(a) < dados.periodo).map(a => ({ mes: mesDe(a), de: 'atualizacoes', valor: a })),
  ];
}

// soma ao que já está guardado, sem repetir; sem novidade, devolve o mesmo objeto
export function juntarHistorico(guardado, dados) {
  const tem = new Set((guardado?.itens || []).map(i => JSON.stringify(i))), novos = itensDoHistorico(dados).filter(i => !tem.has(JSON.stringify(i)));
  return novos.length ? { ...guardado, itens: [...(guardado?.itens || []), ...novos].sort((a, b) => a.mes.localeCompare(b.mes)) } : guardado;
}

// o caixa sem o que está guardado (e só isso: o que não chegou ao arquivo fica)
export function semOGuardado(dados, guardado) {
  const tem = new Set((guardado?.itens || []).map(i => JSON.stringify(i))), esta = (mes, de, valor) => tem.has(JSON.stringify({ mes, de, valor }));
  const d = structuredClone(dados);
  for (const m of d.mesesFechados || []) if (m?.changelog?.length && esta(m.periodo, 'changelog', m.changelog)) delete m.changelog;
  if (d.atualizacoes) d.atualizacoes = d.atualizacoes.filter(a => !(mesDe(a) < d.periodo && esta(mesDe(a), 'atualizacoes', a)));
  return d;
}
