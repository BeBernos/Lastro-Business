// O dia de hoje dentro do mês dos dados e as próximas contas (tela Hoje e agenda dos lembretes).

import { tickerDividendo } from './lancamentos.js';

const pad = n => String(n).padStart(2, '0');

// Dia "de hoje" dentro do período dos dados: o dia real, se ainda estamos no mesmo mês.
export function contexto(dados, agora = new Date()) {
  const [ano, mes] = dados.periodo.split('-').map(Number);
  const [uA, uM, uD] = (dados.ultimaAtualizacao || '').split('-').map(Number);
  const diaDados = uA === ano && uM === mes ? uD : 1;
  const mesmoMes = agora.getFullYear() === ano && agora.getMonth() + 1 === mes;
  const mesPassou = agora.getFullYear() * 12 + agora.getMonth() > ano * 12 + mes - 1;
  const dias = new Date(ano, mes, 0).getDate();
  return { ano, mes, dias, diaDados, diaHoje: mesmoMes ? Math.max(diaDados, agora.getDate()) : diaDados, mesPassou };
}

// Próximos lançamentos ainda não confirmados: contas a pagar e salário a entrar.
// Usa os dias já ajustados pelo motor (fim de semana e feriado). Também é a agenda dos lembretes.
// v12.9: com `vencidas`, traz antes o que já passou do dia e ninguém marcou como pago ou recebido (vencida: true)
export function proximasContas({ tl }, dados, agora = new Date(), { vencidas = false } = {}) {
  const ctx = contexto(dados, agora);
  if (ctx.mesPassou) return [];
  const itens = [];
  for (const p of tl.porDia) {
    const vencida = p.dia < ctx.diaHoje;
    if (vencida && !vencidas) continue;
    for (const e of p.eventos) {
      if (e.status === 'confirmado' || !e.valor) continue; // v9.8.2: conta fora só deste mês fica com valor 0
      const origem = e.key && e.idx !== undefined ? dados[e.key]?.[e.idx] : null;
      if (vencida && !origem?.id) continue;
      if (e.valor > 0 && (vencida ? tickerDividendo(e.desc) : origem?.categoria !== 'salario')) continue; // dividendos e afins poluem a lista
      itens.push({
        id: `${ctx.ano}-${pad(ctx.mes)}-${pad(p.dia)}|${e.desc}`,
        data: `${ctx.ano}-${pad(ctx.mes)}-${pad(p.dia)}`,
        dia: p.dia,
        desc: e.desc,
        valor: e.valor,
        lista: e.key, // de onde veio no JSON — para "Paguei"/"Recebi" (lancamentos.js)
        item: origem?.id,
        ...(vencida ? { vencida } : {}),
      });
    }
  }
  return itens;
}
