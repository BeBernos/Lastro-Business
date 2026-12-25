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
  return { ano, mes, dias, diaDados, diaHoje: mesmoMes ? Math.max(diaDados, agora.getDate()) : diaDados, mesPassou, agora: { ano: agora.getFullYear(), mes: agora.getMonth() + 1, dia: agora.getDate() } };
}

// v13.1: o mês virou e o fechamento ainda não veio — o mês de hoje de verdade, tirado da projeção, com o saldo de cada dia.
// → { ano, mes, dia (hoje), porDia: [{ dia, saldo, eventos }], depois (o mês seguinte da projeção) } ou null (mês dos dados aberto).
export function mesDeHoje(m, ctx) {
  const { ano, mes, dia } = ctx?.agora || {}, meses = m?.p12?.meses || [];
  const i = ctx?.mesPassou ? meses.findIndex(x => x.ano === ano && x.mes === mes) : -1;
  if (i < 0) return null;
  let saldo = meses[i].abertura;
  const porDia = Array.from({ length: new Date(ano, mes, 0).getDate() }, (_, k) => {
    const p = meses[i].porDia.find(x => x.dia === k + 1);
    if (p) saldo = p.saldo;
    return { dia: k + 1, saldo, eventos: p?.eventos || [] };
  });
  return { ano, mes, dia, porDia, depois: meses[i + 1] || null };
}

// Próximos lançamentos ainda não confirmados: contas a pagar e salário a entrar.
// Usa os dias já ajustados pelo motor (fim de semana e feriado). Também é a agenda dos lembretes.
// v12.9: com `vencidas`, traz antes o que já passou do dia e ninguém marcou como pago ou recebido (vencida: true)
// v13.1: com o mês virado, o que ficou aberto do mês dos dados é vencida, e as próximas vêm da projeção do mês de hoje (ainda
// sem Paguei: a conta do mês novo nasce no fechamento)
export function proximasContas({ tl, p12 }, dados, agora = new Date(), { vencidas = false } = {}) {
  const ctx = contexto(dados, agora);
  const itens = [];
  for (const p of tl.porDia) {
    const vencida = ctx.mesPassou || p.dia < ctx.diaHoje;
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
  const novo = mesDeHoje({ p12 }, ctx), salarios = new Set((dados.receitas || []).filter(r => r.categoria === 'salario').map(r => r.descricao));
  for (const p of (novo?.porDia || []).filter(x => x.dia >= novo.dia)) for (const e of p.eventos) {
    if (e.status === 'confirmado' || !e.valor || (e.valor > 0 && !salarios.has(e.desc))) continue;
    const data = `${novo.ano}-${pad(novo.mes)}-${pad(p.dia)}`;
    itens.push({ id: `${data}|${e.desc}`, data, dia: p.dia, desc: e.desc, valor: e.valor });
  }
  return itens;
}

// v14.1: os dias que merecem aviso na véspera, até o fim do mês que vem: [{ data, tipo: 'conta' }] e, com `virada`, o dia 1º. Sem nome nem valor: fica
// guardado no aparelho e só as datas vão para o servidor de avisos.
export function agendaDeContas(motor, dados, agora = new Date(), { virada = false } = {}) {
  const datas = proximasContas(motor, dados, agora).filter(i => i.valor < 0).map(i => i.data);
  const ctx = contexto(dados, agora), base = ctx.mesPassou ? ctx.agora : ctx, d = new Date(base.ano, base.mes, 1); // o mês seguinte
  const depois = (motor.p12?.meses || []).find(m => m.ano === d.getFullYear() && m.mes === d.getMonth() + 1);
  for (const p of depois?.porDia || []) for (const e of p.eventos) if (e.valor < 0 && e.status !== 'confirmado') datas.push(`${depois.ano}-${pad(depois.mes)}-${pad(p.dia)}`);
  const agenda = datas.sort().map(data => ({ data, tipo: 'conta' }));
  if (virada && !ctx.mesPassou) agenda.push({ data: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`, tipo: 'virada' });
  return agenda;
}

// o que vai para o servidor: dias depois de hoje, sem repetir (no máximo 60)
export const datasDaAgenda = (agenda, hoje) => [...new Set((Array.isArray(agenda) ? agenda : []).map(i => i?.data).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d) && d > hoje))].sort().slice(0, 60);
