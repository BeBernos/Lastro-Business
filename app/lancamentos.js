// Lançamentos feitos no app (Fase 1): contas pagas/recebidas, compras no cartão e Pix/débito.
//
// Funções puras JSON -> JSON novo (o original não é alterado). Seguem as convenções do agente para o
// painel recalcular tudo sozinho:
// - uma conta só entra no saldo de hoje se `status: "confirmado"` e `dia` <= dia de `ultimaAtualizacao`
//   (o "HOJE" do painel) — por isso pagar grava o dia real e toda alteração avança `ultimaAtualizacao`;
// - a fatura do cartão é a soma de `var-itau.categorias`; o gasto livre é derivado por diferença
//   (total − parcelas − assinaturas) e guardado em `composicao.gastoLivre` para não gerar alerta;
// - cada ação deixa rastro: `atualizacoes` ("[app] …"), `origem: "app"` nos itens novos,
//   `confirmadoApp` nos itens pagos e `var-itau.lancamentosApp` nas compras (para o agente conferir
//   com a fatura real no fechamento do mês).

import { acharCategoria, categoriaDeConta, categoriasAtivas, ehProvisoriaDe, GRUPOS, ICONES, listaDoPainel, mesmaCategoria, nomeLoja, norm } from './categorias.js';

export const LISTAS_PAGAVEIS = ['receitas', 'despesasFixas', 'despesasVariaveis', 'obrigacoesCaixa'];

const centavos = v => Math.round(v * 100) / 100;
// v9.12.3: parcelado no cartão como o Itaú faz — as parcelas truncam os centavos e a 1ª leva a sobra
// (R$ 264,90 em 4x = 66,24 + 3 × 66,22). → { parcela (2ª em diante), primeira }
export function parcelasItau(valor, n) {
  const parcela = Math.floor((valor / n) * 100 + 1e-6) / 100;
  return { parcela, primeira: centavos(valor - parcela * (n - 1)) };
}
import { brlTexto as brl } from './formato.js';
import { fundoDoImovel, gastosDoImovel } from './imovel.js';
import { faturaCartao } from './motor.js';
import { espelharDeOutros } from './cartao.js';
import { cartaoDo, cobradaNoMes, compraDaParcela, compraDaRecorrente, refazerFatura, restoDaFatura, valorNoMes, valorParcela } from './fatura.js';
const ddmm = iso => iso.slice(8, 10) + '/' + iso.slice(5, 7);
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

// Data de hoje no Brasil, AAAA-MM-DD
export const diaReal = (agora = new Date()) => agora.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
// v15.5: com o mês fechado no último dia (virada.js), o app já trabalha no dia 1 do mês novo até o relógio chegar lá. Vale em
// todo lugar que pergunta "que dia é hoje"; quem precisa do dia do relógio usa diaReal. Mais de um dia de diferença é relógio errado.
let mesAberto = '';
export const avisarMes = periodo => { mesAberto = periodo || ''; };
export const fechadoAntes = (periodo, agora = new Date()) => { const h = diaReal(agora), dia1 = `${periodo}-01`; return h < dia1 && new Date(Date.parse(`${h}T12:00:00Z`) + 864e5).toISOString().slice(0, 10) === dia1; };
export const hojeBrasil = (agora = new Date()) => (mesAberto && fechadoAntes(mesAberto, agora) ? `${mesAberto}-01` : diaReal(agora));

// "1.234,56", "R$ 50", "50,9" ou "50.90" -> número (NaN se não der)
export function lerValor(texto) {
  let t = String(texto ?? '').replace(/[R$\s]/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  const v = Number(t);
  return Number.isFinite(v) ? centavos(v) : NaN;
}

// Confere se dá para lançar: formato que o app conhece e mês do painel = mês de hoje.
// Lança erro com mensagem para o usuário.
// proximoMes: compra no cartão já no mês seguinte (antes do fechamento com o agente) — vai para a próxima fatura.
export function validar(d, hoje, { cartao = false, proximoMes = false } = {}) {
  const ok = d && /^\d{4}-\d{2}$/.test(d.periodo || '') && LISTAS_PAGAVEIS.slice(0, 3).every(k => Array.isArray(d[k]));
  if (!ok) throw new Error('O painel está num formato que o app não conhece — lance pela conversa com o agente.');
  const mes = hoje.slice(0, 7);
  // v9.8.4 (controle total, pedido do Bruno): mês virado sem o fechamento com o Claude não trava mais — o que é do mês
  // aberto entra nele; o que é do mês novo vai para os próximos meses (Pix/conta) ou para a próxima fatura (cartão)
  void proximoMes;
  if (mes < d.periodo) throw new Error(`O painel já é de ${d.periodoLabel || d.periodo}: confira a data do celular.`);
  if (cartao) {
    const it = cartaoDo(d);
    if (!it || !Array.isArray(it.categorias)) throw new Error('O painel não tem a fatura do cartão por categorias — lance pela conversa com o agente.');
  }
}

const diasDo = ym => { const [a, m] = ym.split('-').map(Number); return new Date(a, m, 0).getDate(); };
const listaDe = d => listaDoPainel(d) || categoriasAtivas();
const diaDe = iso => Number(iso.slice(8, 10));

function conferirValor(valor) {
  if (!(valor > 0) || valor >= 1e6) throw new Error('Confira o valor.');
}

function conferirData(d, data, hoje) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data || '') || data.slice(0, 7) !== d.periodo) throw new Error(`A data precisa ser de ${d.periodoLabel || d.periodo}.`);
}

// v11.25 (o Bruno, 07/12/2026): a ordem arrastada (Atualizar valores, faixa do Hoje) vai junto com os dados, para ser a
// mesma em todos os aparelhos. qual: 'valores' (chaves dos ativos) ou 'hoje' (abas da faixa). Não entra no histórico do mês.
export function gravarOrdem(dados, qual, ids) {
  if (!['valores', 'hoje'].includes(qual) || !Array.isArray(ids) || !ids.every(x => typeof x === 'string')) throw new Error('Não deu para guardar a ordem.');
  const d = structuredClone(dados);
  d.ordemApp = { ...(d.ordemApp || {}), [qual]: ids };
  return d;
}

// Avança o "hoje" do painel e registra a ação no histórico do mês
// (nunca além do último dia do período: o painel usa o dia 1 se a data for de outro mês)
export function registrar(d, hoje, texto) {
  const limite = `${d.periodo}-${String(diasDo(d.periodo)).padStart(2, '0')}`;
  const ate = hoje > limite ? limite : hoje;
  if (!d.ultimaAtualizacao || ate > d.ultimaAtualizacao) d.ultimaAtualizacao = ate;
  return anotar(d, hoje, `[app] ${texto}`);
}
// v12.4.4: a mesma linha no mesmo dia entra uma vez só no histórico (em 30/11 "Internet de dezembro/2026 já conhecido"
// entrou duas vezes). Usada também pelo conector (worker/mcp.js).
export function anotar(d, data, acao) {
  const l = (d.atualizacoes ||= []);
  if (!l.some(a => a.data === data && a.acao === acao)) l.push({ data, acao });
  return d;
}

// Categorias que já existem: as da fatura (cartão) e as das despesas de conta (Pix/débito)
export function categoriasCartao(d) {
  return (cartaoDo(d)?.categorias || []).map(c => c.cat);
}
export function categoriasConta(d) {
  const todas = [...(d.despesasVariaveis || []), ...(d.despesasFixas || [])]
    .filter(x => x.id !== 'var-itau' && x.categoria).map(x => x.categoria);
  return [...new Set(todas)].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

// Item de conta pelo id, em uma das listas
export function acharItem(d, lista, id) {
  if (!LISTAS_PAGAVEIS.includes(lista)) return null;
  return (d[lista] || []).find(x => x.id === id) || null;
}

// "Paguei" / "Recebi": status confirmado, valor e dia reais
export function marcarPago(dados, { lista, id, valor, data }, hoje) {
  const d = structuredClone(dados);
  validar(d, hoje);
  const it = acharItem(d, lista, id);
  if (!it || it.id === 'var-itau') throw new Error('Essa conta não está mais no painel — busque a atualização.');
  if (it.status === 'confirmado') throw new Error(`${it.descricao} já está marcada como ${lista === 'receitas' ? 'recebida' : 'paga'}.`);
  conferirValor(valor);
  conferirData(d, data, hoje);
  const antes = it.valor;
  pagoNoDia(it, diaDe(data), LISTAS_CONHECIDAS.includes(lista));
  Object.assign(it, { status: 'confirmado', valor: centavos(valor), confirmadoApp: hoje });
  const verbo = lista === 'receitas' ? 'recebido' : 'pago';
  const dif = Math.abs(antes - valor) > 0.004 ? ` (previsto ${brl(antes)})` : '';
  return registrar(d, hoje, `${it.descricao}: ${verbo} ${brl(valor)} em ${ddmm(data)}${dif}.`);
}

// Compra no cartão: soma na categoria, refaz o total e o gasto livre, guarda em lancamentosApp.
// parcelas (n > 1): só a parcela (total / n) entra nesta fatura e o parcelamento vai para
//   `parcelamentos` no formato do agente ("Loja (compra dd/mm, Nx) — parcela R$115,80", atual "1/N"),
//   que o painel usa para projetar as próximas faturas.
// estorno: tira o valor da categoria da compra original (que precisa existir).
// recorrente: cobrança que se repete todo mês (assinatura) — entra também em `assinaturas`, então conta
//   como "agendado" (não infla o ritmo do gasto livre) e o painel a projeta nas próximas faturas.
// proximaFatura: compra depois do fechamento (último dia do mês, ~18h) — vai para `faturaProximoCiclo`
//   (que o painel já soma na fatura seguinte), sem mexer na fatura deste mês.
// A categoria casa pelo catálogo (categorias.js): "Supermarket" soma em "Mercado", se for a que existe.
// A data pode ser do mês anterior: o ciclo do cartão atravessa a virada do mês.
export function lancarCartao(dados, { valor, descricao, cat, data, pontual = false, parcelas = 1, estorno = false, recorrente = false, proximaFatura = false, nota = '', origem = 'app', quemPaga }, hoje) {
  const d = structuredClone(dados);
  validar(d, hoje, { cartao: true, proximoMes: true });
  conferirValor(valor);
  conferirDataCartao(data, hoje);
  // mês virou e o agente ainda não fechou: compra deste mês novo é da fatura seguinte
  if (data.slice(0, 7) > d.periodo) proximaFatura = true;
  const nome = String(cat || '').trim();
  if (!nome) throw new Error('Escolha a categoria.');
  const n = Math.max(1, Math.floor(Number(parcelas) || 1));
  if (n > 48) throw new Error('Confira o número de parcelas.');
  if (recorrente && (n > 1 || estorno)) throw new Error('Cobrança recorrente é sempre à vista.');
  const desc = String(descricao || '').trim() || nome;
  const obs = String(nota || '').trim();
  const deQuem = quemPaga === undefined || recorrente ? {} : { quemPaga: String(quemPaga).trim() }; // v14.1: outra pessoa paga (cartao.js); '' = sou eu
  const { parcela, primeira } = parcelasItau(valor, n);
  const it = cartaoDo(d);
  const fonte = origem === 'sms' ? ' (SMS)' : '';
  const comNota = t => (obs ? `${t} Obs.: ${obs}` : t);

  if (proximaFatura) {
    // fatura seguinte: parcelado vira só o parcelamento (o painel já soma a parcela daquele mês)
    const ciclo = somaMeses(d.periodo, 1);
    const fpc = d.faturaProximoCiclo;
    if (!fpc || !fpc.ciclo || fpc.ciclo < ciclo) d.faturaProximoCiclo = { ciclo, comprasNovas: [] };
    else if (fpc.ciclo > ciclo) throw new Error('O painel já tem compras de uma fatura mais à frente — lance pela conversa com o agente.');
    if (n > 1) {
      (it.parcelamentos ||= []).push({
        item: `${desc} (compra ${ddmm(data)}, ${n}x) — parcela ${brl(parcela).replace(' ', '')}`,
        atual: `1/${n}`,
        dataCompra: data,
        ultimaParcela: somaMeses(ciclo, n - 1),
        saiDaFaturaA_partir_de: somaMeses(ciclo, n),
        cat: nome,
        ...deQuem,
      });
    } else if (recorrente) {
      // v13.1: a recorrente que começa na fatura seguinte fica fora desta (antes virava compra avulsa ou era recusada)
      (it.assinaturas ||= []).push({ nome: desc, valor: centavos(valor), dia: diaDe(data), origem, cat: nome, foraDoMes: d.periodo, desde: ciclo, ...(obs ? { nota: obs } : {}) });
    } else {
      d.faturaProximoCiclo.comprasNovas ||= [];
      d.faturaProximoCiclo.comprasNovas.push({ data, descricao: desc, valor: estorno ? -valor : valor, cat: nome, origem, ...(obs ? { nota: obs } : {}) });
    }
    (it.lancamentosApp ||= []).push({ data, descricao: desc, valor: estorno ? -valor : primeira, cat: nome, origem, proximaFatura: ciclo, ...(recorrente ? { recorrente: true } : {}), ...(n > 1 ? { parcelas: `1/${n} de ${brl(valor)}` } : {}), ...(obs ? { nota: obs } : {}), ...deQuem });
    const [a, m] = ciclo.split('-').map(Number);
    return registrar(d, hoje, comNota(`Cartão${fonte} → fatura de ${MESES[m - 1]}/${a} (depois do fechamento): ${desc} ${estorno ? `−${brl(valor)}` : n > 1 ? `${n}x de ${brl(parcela)}` : brl(valor)} em ${nome}${recorrente ? ' (recorrente, todo mês)' : ''}, ${ddmm(data)}.`));
  }

  const igual = it.categorias.find(c => mesmaCategoria(c.cat, nome, listaDe(d)));
  if (estorno) {
    if (!igual) throw new Error('Escolha a categoria da compra original (o estorno sai dela).');
    if (igual.valor - valor < -0.004) throw new Error(`O estorno é maior que o total de ${igual.cat} nesta fatura (${brl(igual.valor)}) — escolha a categoria da compra original.`);
  }
  // dia 1 para compra fora do mês do painel (fim do mês passado, já neste ciclo), como o agente faz
  const dia = data.slice(0, 7) === d.periodo ? diaDe(data) : 1;
  // v9.6: a recorrente e o parcelamento levam a categoria (antes ficavam "sem categoria" nas próximas faturas)
  if (recorrente) (it.assinaturas ||= []).push({ nome: desc, valor: centavos(valor), dia, origem, cat: igual ? igual.cat : nome, desde: d.periodo, ...(obs ? { nota: obs } : {}) });
  it.atualizadoDia = Math.max(it.atualizadoDia || 0, hoje.slice(0, 7) > d.periodo ? diasDo(d.periodo) : diaDe(hoje));
  const categoria = igual ? igual.cat : nome;
  const registro = { data, descricao: desc, valor: estorno ? -valor : primeira, cat: categoria, origem, ...deQuem };
  if (n > 1) registro.parcelas = `1/${n} de ${brl(valor)}`;
  if (recorrente) registro.recorrente = true;
  if (obs) registro.nota = obs;
  (it.lancamentosApp ||= []).push(registro);
  if (n > 1) {
    (it.parcelamentos ||= []).push({
      item: `${desc} (compra ${ddmm(data)}, ${n}x) — parcela ${brl(parcela).replace(' ', '')}`,
      atual: `1/${n}`,
      dataCompra: data,
      ultimaParcela: somaMeses(d.periodo, n - 1),
      saiDaFaturaA_partir_de: somaMeses(d.periodo, n),
      cat: categoria,
      ...deQuem,
    });
  }
  if (pontual && !estorno && !recorrente) (it.pontuaisGrandes ||= []).push({ descricao: n > 1 ? `${desc} ${n}x — 1ª parcela (total ${brl(valor)})` : desc, valor: primeira, dia, nota: obs || 'Compra pontual lançada pelo app.' });
  refazerFatura(d, restoDaFatura(dados));
  const texto = estorno
    ? `Estorno no cartão${fonte}: ${desc} −${brl(valor)} em ${categoria}, ${ddmm(data)}.`
    : `Cartão${fonte}: ${desc} ${n > 1 ? `${n}x de ${brl(parcela)} (total ${brl(valor)})` : brl(valor)} em ${categoria}${recorrente ? ' (recorrente, todo mês)' : pontual ? ' (pontual)' : ''}, ${ddmm(data)}.`;
  return registrar(d, hoje, comNota(texto));
}

// AAAA-MM + n meses
export function somaMeses(ym, n) {
  const [a, m] = ym.split('-').map(Number);
  const t = a * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
}

// Cartão: até ~70 dias para trás (o ciclo atravessa a virada do mês; estornos chegam depois)
function conferirDataCartao(data, hoje) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data || '')) throw new Error('Confira a data.');
}

// Parece já lançado? (mesma data e valor em lancamentosApp, ou parcela igual em parcelamentos)
export function pareceLancado(d, { valor, data, parcelas = 1, estorno = false, loja = '' }) {
  const it = cartaoDo(d);
  if (!it) return null;
  const n = Math.max(1, parcelas);
  const { parcela, primeira } = parcelasItau(valor, n);
  const alvo = estorno ? -valor : primeira;
  const app = (it.lancamentosApp || []).find(l => l.data === data && Math.abs(l.valor - alvo) < 0.005);
  if (app) return `${app.descricao}, ${ddmm(app.data)}`;
  const prox = (d.faturaProximoCiclo?.comprasNovas || []).find(l => l.data === data && Math.abs(l.valor - alvo) < 0.005);
  if (prox) return `${prox.descricao}, ${ddmm(prox.data)} (próxima fatura)`;
  if (n === 1 && !estorno) {
    const assin = (it.assinaturas || []).find(a => Math.abs(a.valor - valor) < 0.005);
    if (assin) return `a assinatura ${assin.nome}, que já entra na fatura todo mês`;
    const prov = (it.lancamentosApp || []).filter(l => ehProvisoriaDe({ ...l, loja: l.descricao }, { loja, valor, data })).sort((a, b) => Math.abs(a.valor - valor) - Math.abs(b.valor - valor))[0];
    if (prov) return `${prov.descricao}, ${ddmm(prov.data)}, com o valor provisório de ${brl(prov.valor)} (se for a mesma cobrança, corrija o valor dela)`;
  }
  if (n > 1) {
    const txt = brl(parcela).replace(' ', '');
    const p = (it.parcelamentos || []).find(x => String(x.item).replace(/\s/g, '').includes(txt.replace(/\s/g, '')));
    if (p) return p.item.split(' — ')[0];
  }
  return null;
}

// Pix ou débito: despesa variável nova, já confirmada
// v9.6.1: Pix/débito também recorrente (vira conta fixa: o agente repete todo mês) ou parcelado (a 1ª parcela sai
// agora; as outras ficam em `parcelamentosExternos`, o array que o painel já soma na projeção, com `idCaixa`).
// v9.8.3: data no futuro é planejamento (pedido do Bruno: "Pix parcelado que só começo a pagar dia 30") —
// depois de hoje neste mês = a pagar (pendente) no dia; num mês que vem (até 11) = vai inteiro para os próximos meses.
const MAX_MESES_FUTURO = 60; // 5 anos (a projeção do painel mostra 12 meses; o resto fica guardado)
function conferirDataPlano(d, data, hoje) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data || '')) throw new Error('Confira a data.');
  const mes = data.slice(0, 7);
  if (mes < d.periodo) throw new Error(`A data precisa ser de ${d.periodoLabel || d.periodo} em diante.`);
  if (mes > somaMeses(d.periodo, MAX_MESES_FUTURO)) throw new Error('Dá para agendar até 5 anos para a frente.');
  return { mes, futuroMes: mes > d.periodo, agendado: data > hoje };
}
// Saída combinada para os próximos meses (vale para Pix/débito e conta a pagar): o painel soma na projeção
// v13.1: feitoEm = já saiu da conta, mas o mês dela ainda não foi aberto pelo fechamento (conta no saldo de hoje; caixaHoje)
function agendarExterno(d, { desc, valor, mes, dia, n = 1, forma = '', cat, idCaixa = null, primeira = 1, feitoEm = null }) {
  (d.parcelamentosExternos ||= []).push({
    item: `${desc}${forma ? ` (${forma === 'pix' ? 'Pix' : forma === 'debito' ? 'Débito' : forma})` : ''}${n > 1 ? `, ${n}x` : ''} — parcela ${brl(valor).replace(' ', '')}`,
    descricao: desc, valor, dia, ...(forma ? { metodo: forma } : {}), categoria: cat,
    atual: `${primeira}/${n}`,
    primeiraParcela: mes,
    ultimaParcela: somaMeses(mes, n - primeira),
    saiA_partir: somaMeses(mes, n - primeira + 1),
    ...(idCaixa ? { idCaixa } : {}), ...(feitoEm ? { feitoEm } : {}), origem: 'app',
  });
}
export function lancarPix(dados, { valor, descricao, categoria, data, metodo = 'pix', nota = '', parcelas = 1, recorrente = false }, hoje, agora = Date.now()) {
  const d = structuredClone(dados);
  validar(d, hoje);
  conferirValor(valor);
  const { mes, futuroMes, agendado } = conferirDataPlano(d, data, hoje);
  const cat = categoriaDeConta(String(categoria || '').trim(), listaDe(d)); // "Transportation" → "transporte", como o agente usa
  if (!cat) throw new Error('Escolha a categoria.');
  const obs = String(nota || '').trim();
  const forma = metodo === 'debito' ? 'debito' : 'pix';
  const nomeForma = forma === 'pix' ? 'Pix' : 'Débito';
  const desc = String(descricao || '').trim() || cat;
  const n = Math.round(Number(parcelas) || 1);
  if (!(n >= 1 && n <= 48)) throw new Error('Parcelas: de 1 a 48.');
  if (n > 1 && recorrente) throw new Error('Escolha parcelado ou recorrente, não os dois.');
  const parcela = centavos(valor / n);
  const dia = diaDe(data);
  const quando = futuroMes ? `a partir de ${MESES[Number(mes.slice(5)) - 1]}/${mes.slice(0, 4)}` : agendado ? `agendado para ${ddmm(data)}` : ddmm(data);
  const como = recorrente ? ' — todo mês' : n > 1 ? ` — ${n}x de ${brl(parcela)} (total ${brl(valor)})` : '';
  const texto = `${nomeForma}: ${desc} ${brl(n > 1 ? parcela : valor)}${como} (${cat}), ${quando}.${obs ? ` Obs.: ${obs}` : ''}`;
  // num mês que vem: nada neste mês
  if (futuroMes && !recorrente) {
    agendarExterno(d, { desc, valor: parcela, mes, dia, n, forma, cat, feitoEm: agendado ? null : data });
    return registrar(d, hoje, texto);
  }
  const id = `${recorrente ? 'fix' : 'var'}-app-${agora}`;
  const item = {
    id,
    descricao: `${nomeForma} — ${desc}${n > 1 ? ` (1/${n})` : ''}`,
    categoria: cat,
    valor: futuroMes ? 0 : parcela,
    dia,
    status: agendado ? 'pendente' : 'confirmado',
    metodo: forma,
    origem: 'app',
    ...(recorrente ? { recorrenteApp: true } : {}),
    // recorrente que só começa num mês que vem: fica com 0 até lá (o Claude lê `comecaEm` e o histórico)
    ...(futuroMes ? { valorProximos: parcela, comecaEm: mes, puladoApp: d.periodo } : {}),
    ...(agendado && !futuroMes ? { agendadoApp: true } : {}),
    ...(n > 1 ? { parcelas: `1/${n} de ${brl(valor)}` } : {}),
    ...(obs ? { nota: obs } : {}),
  };
  (recorrente ? d.despesasFixas : d.despesasVariaveis).push(item);
  if (n > 1) agendarExterno(d, { desc, valor: parcela, mes: somaMeses(d.periodo, 1), dia, n, forma, cat, idCaixa: id, primeira: 2 }); // a 1ª está nas despesas deste mês
  const y = registrar(d, hoje, texto);
  return futuroMes && mes <= somaMeses(d.periodo, 11) ? valorConhecido(y, { lista: 'despesasFixas', id, mes, valor: parcela }, hoje) : y;
}

// Tirar uma saída agendada para os próximos meses (parcelamentosExternos) — a lista "Agendado nos próximos meses"
export function excluirExterno(dados, { indice, itemAntes }, hoje) {
  const d = structuredClone(dados);
  validar(d, hoje);
  const p = d.parcelamentosExternos?.[indice];
  if (!p || p.item !== itemAntes) throw new Error('Esse agendamento não está mais no painel — busque a atualização.');
  d.parcelamentosExternos.splice(indice, 1);
  return registrar(d, hoje, `Agendamento tirado dos próximos meses: ${p.item} (${p.atual || ''}, a partir de ${p.primeiraParcela}).`);
}

// O que já foi lançado pelo app neste mês (mais recente primeiro), para o histórico
export function historicoApp(d) {
  // v11.32.1: só o mês do painel (a tela diz "neste mês"; atualizacoes passou a guardar os meses anteriores também)
  return (d.atualizacoes || []).filter(a => String(a.acao).startsWith('[app] ') && String(a.data).startsWith(d.periodo))
    .map(a => ({ data: a.data, texto: a.acao.slice(6) })).reverse();
}

// ---------- recorrentes do cartão (v6.3): editar e remover assinaturas ----------
// As assinaturas são itens da fatura do mês e formam o "agendado". Aqui só muda a lista; os totais saem dela (fatura.js):
// - valor diferente só nesta fatura fica em `valorNoMes` { mes, valor }, e `valor` é o das próximas;
// - cancelar uma já cobrada: sai da lista (não se repete) e a cobrança deste mês fica como compra;
// - cancelar antes de cobrar: sai da lista e a fatura diminui.
// `cat` (categoria da assinatura) é um campo do app; as que vieram do agente sem ela ganham na primeira edição.
function achaAssinatura(d, indice, nomeAntes) {
  const it = cartaoDo(d);
  const a = it?.assinaturas?.[indice];
  if (!a || norm(a.nome) !== norm(nomeAntes)) throw new Error('A lista de recorrentes mudou — busque a atualização e tente de novo.');
  return { it, a };
}

export { cobradaNoMes };
// valor deste mês diferente do de sempre (parcela e recorrente); igual = não precisa guardar
function guardarValorNoMes(x, mes, valor) {
  if (Math.abs(valor - valorParcela(x)) < 0.005) delete x.valorNoMes;
  else x.valorNoMes = { mes, valor: centavos(valor) };
}

// alcance: 'todos' = esta fatura e as próximas; 'mes' = só esta fatura (nas próximas, o valor de antes); 'proximos' = esta
// fatura fica como está e o valor novo vale nas próximas; 'nome' = o valor não mudou (só nome, dia, categoria ou observação)
export function editarAssinatura(dados, { indice, nomeAntes, nome, valor, dia, cat, nota = '', alcance = 'todos' }, hoje) {
  const d = structuredClone(dados);
  validar(d, hoje, { cartao: true });
  const { it, a } = achaAssinatura(d, indice, nomeAntes);
  const novoNome = String(nome || '').trim();
  if (!novoNome) throw new Error('Dê um nome para a assinatura.');
  conferirValor(valor);
  const novoDia = Math.round(Number(dia));
  if (!(novoDia >= 1 && novoDia <= 31)) throw new Error('O dia da cobrança vai de 1 a 31.');
  const compra = compraDaRecorrente(it, a), nesta = compra ? compra.valor : valorNoMes(a, d.periodo);
  const antes = { ...a, valor: alcance === 'proximos' ? a.valor : nesta }, mudaValor = alcance !== 'nome' && Math.abs(valor - antes.valor) >= 0.005;
  const agora = ['nome', 'proximos'].includes(alcance) ? nesta : centavos(valor);
  Object.assign(a, { nome: novoNome, valor: ['nome', 'mes'].includes(alcance) ? a.valor : centavos(valor), dia: novoDia, ...(cat ? { cat } : {}) });
  if (compra) Object.assign(compra, { descricao: novoNome, valor: agora, ...(cat ? { cat } : {}), ...(antes.dia !== novoDia && compra.data.startsWith(d.periodo) ? { data: `${d.periodo}-${String(Math.min(novoDia, diasDo(d.periodo))).padStart(2, '0')}` } : {}) }); // a compra é a cobrança deste mês
  else guardarValorNoMes(a, d.periodo, agora);
  if (String(nota).trim()) a.nota = String(nota).trim();
  else delete a.nota;
  refazerFatura(d, restoDaFatura(dados));
  const mudou = [
    antes.nome !== novoNome ? `nome ${antes.nome} → ${novoNome}` : '',
    mudaValor ? `valor ${brl(antes.valor)} → ${brl(valor)} (${{ mes: 'só nesta fatura', proximos: 'a partir da próxima fatura' }[alcance] || 'desta fatura em diante'})` : '',
    antes.dia !== novoDia ? `dia ${antes.dia} → ${novoDia}` : '',
    cat && antes.cat !== cat ? `categoria ${cat}` : '',
  ].filter(Boolean).join('; ');
  return registrar(d, hoje, `Recorrente no cartão editada: ${novoNome}${mudou ? ` (${mudou})` : ''}.`);
}

// Tirar uma recorrente do cartão (v9.8.2, pedido do Bruno: "perguntar só desse mês ou desse e dos próximos"):
// - 'mes': não é cobrada nesta fatura e continua nas próximas (`foraDoMes`);
// - 'todos': cancelada antes de cobrar — sai desta fatura e das próximas;
// - 'proximos': já foi cobrada nesta fatura — sai só das próximas (a cobrança do mês fica como compra, `ultima`: não conta no ritmo).
// `cobrada` (antigo): true = 'proximos', false = 'todos'.
export function removerAssinatura(dados, { indice, nomeAntes, cobrada, cat, alcance }, hoje) {
  const d = structuredClone(dados);
  validar(d, hoje, { cartao: true });
  const { it, a } = achaAssinatura(d, indice, nomeAntes);
  alcance ??= cobrada ? 'proximos' : 'todos';
  const jaFora = !cobradaNoMes(a, d.periodo), compra = compraDaRecorrente(it, a), resto = restoDaFatura(dados), nesta = valorNoMes(a, d.periodo);
  if (alcance !== 'proximos' && compra) it.lancamentosApp = it.lancamentosApp.filter(r => r !== compra);
  if (alcance === 'mes') {
    if (jaFora) throw new Error(`${a.nome} já está fora desta fatura.`);
    a.foraDoMes = d.periodo;
    refazerFatura(d, resto);
    return registrar(d, hoje, `Recorrente fora só deste mês: ${a.nome} (${brl(a.valor)}) — não cobrada nesta fatura (${cat || a.cat}); continua nas próximas.`);
  }
  it.assinaturas.splice(indice, 1);
  if (alcance === 'proximos' && !jaFora) {
    if (compra) compra.ultima = true;
    else (it.lancamentosApp ||= []).push({ data: `${d.periodo}-${String(Math.min(a.dia || 1, diasDo(d.periodo))).padStart(2, '0')}`, descricao: a.nome, valor: nesta, cat: a.cat || cat || 'Others', origem: 'app', recorrente: true, ultima: true });
  }
  refazerFatura(d, resto);
  return registrar(d, hoje, alcance === 'proximos'
    ? `Recorrente cancelada: ${a.nome} (${brl(a.valor)}) — já cobrada nesta fatura, sai das próximas.`
    : `Recorrente cancelada antes de cobrar: ${a.nome} (${brl(a.valor)}) — saiu desta fatura (${cat || a.cat}) e das próximas.`);
}

// ---------- categorias editáveis (v6.3) ----------
// A lista editada vai para `categoriasApp.lista` no painel. Renomear guarda o nome antigo nos aliases e renomeia
// a categoria da fatura (o que o agente escreveu, ex.: "Mercado"), das assinaturas e das compras da próxima fatura.
// Excluir uma categoria com valor nesta fatura exige um destino: o valor passa para ela (o total não muda).
function comLista(d, hoje) {
  const lista = structuredClone(listaDe(d));
  d.categoriasApp = { ...(d.categoriasApp || {}), lista, atualizadoEm: hoje };
  return lista;
}

function conferirCategoria(c) {
  if (!String(c.nome || '').trim()) throw new Error('Dê um nome para a categoria.');
  if (String(c.nome).length > 40) throw new Error('Nome muito longo (até 40 letras).');
  if (!c.emoji && !ICONES[c.icone]) throw new Error('Escolha um ícone ou um emoji.');
  if (!/^#[0-9a-f]{6}$/i.test(c.cor || '')) throw new Error('Escolha uma cor.');
  if (c.grupo && !GRUPOS.includes(c.grupo)) throw new Error('Escolha um grupo.');
}

// original: nome da categoria que está sendo editada (null = categoria nova)
export function salvarCategoria(dados, { original = null, categoria }, hoje) {
  const d = structuredClone(dados);
  const lista = comLista(d, hoje);
  const nova = {
    nome: String(categoria.nome || '').trim(),
    grupo: categoria.grupo || 'Outros',
    cor: categoria.cor,
    ...(categoria.emoji ? { emoji: String(categoria.emoji).trim().slice(0, 8) } : { icone: categoria.icone }),
    ...(String(categoria.descricao || '').trim() ? { descricao: String(categoria.descricao).trim().slice(0, 80) } : {}),
  };
  conferirCategoria(nova);
  const i = original === null ? -1 : lista.findIndex(c => norm(c.nome) === norm(original));
  if (original !== null && i < 0) throw new Error('Essa categoria não existe mais — busque a atualização.');
  const conflito = acharCategoria(nova.nome, lista);
  if (conflito && (i < 0 || conflito !== lista[i])) throw new Error(`Já existe a categoria ${conflito.nome}${norm(conflito.nome) !== norm(nova.nome) ? ` (que também atende por "${nova.nome}")` : ''}.`);
  if (i < 0) {
    lista.push({ ...nova, aliases: [] });
    return registrar(d, hoje, `Categoria criada: ${nova.nome} (${nova.grupo}).`);
  }
  const antiga = lista[i];
  const renomeou = norm(antiga.nome) !== norm(nova.nome);
  const aliases = [...(antiga.aliases || [])];
  if (renomeou && !aliases.some(a => norm(a) === norm(antiga.nome))) aliases.push(antiga.nome);
  lista[i] = { ...antiga, ...nova, aliases, ...(nova.emoji ? { icone: undefined } : { emoji: undefined }), ...(nova.descricao ? {} : { descricao: undefined }) };
  for (const k of ['icone', 'emoji', 'descricao']) if (lista[i][k] === undefined) delete lista[i][k];
  if (renomeou) {
    for (const c of lista) if (c.pai && norm(c.pai) === norm(antiga.nome)) c.pai = nova.nome;
    renomearUsos(d, antiga, nova.nome, lista);
  }
  return registrar(d, hoje, renomeou ? `Categoria renomeada: ${antiga.nome} → ${nova.nome}.` : `Categoria editada: ${nova.nome}.`);
}

// Troca a categoria `de` por `para` onde ela aparece no painel; somar: junta valores na fatura (excluir)
function renomearUsos(d, de, para, lista, somar = false) {
  const casa = nome => norm(nome) === norm(de.nome) || (de.aliases || []).some(a => norm(a) === norm(nome));
  const it = cartaoDo(d);
  if (it?.categorias) {
    const destino = somar ? it.categorias.find(c => !casa(c.cat) && mesmaCategoria(c.cat, para, lista)) : null;
    for (const c of [...it.categorias]) {
      if (!casa(c.cat)) continue;
      if (destino) {
        destino.valor = centavos(destino.valor + c.valor);
        it.categorias.splice(it.categorias.indexOf(c), 1);
      } else c.cat = para;
    }
  }
  // v9.12.4: compras, parcelas e compras da fatura também (senão refazerFatura recriava a categoria excluída)
  for (const k of ['assinaturas', 'lancamentosApp', 'parcelamentos', 'compras']) for (const a of it?.[k] || []) if (a.cat && casa(a.cat)) a.cat = para;
  for (const c of d.faturaProximoCiclo?.comprasNovas || []) if (c.cat && casa(c.cat)) c.cat = para;
  // v9.9.4: no histórico também (o painel compara o mês anterior pelo nome exato); nome repetido no mês vira uma linha
  for (const h of d.historicoItau || []) {
    if (!h.categorias?.some(c => casa(c.cat))) continue;
    const por = new Map();
    h.categorias = h.categorias.filter(c => { if (casa(c.cat)) c.cat = para; const j = por.get(c.cat); if (!j) { por.set(c.cat, c); return true; } j.valor = centavos(j.valor + c.valor); return false; });
  }
}

export function excluirCategoria(dados, { nome, destino = null }, hoje) {
  const d = structuredClone(dados);
  const lista = comLista(d, hoje);
  const i = lista.findIndex(c => norm(c.nome) === norm(nome));
  if (i < 0) throw new Error('Essa categoria não existe mais — busque a atualização.');
  const alvo = lista[i];
  const casa = n => norm(n) === norm(alvo.nome) || (alvo.aliases || []).some(a => norm(a) === norm(n));
  const it = cartaoDo(d);
  const usada = (it?.categorias || []).filter(c => casa(c.cat)).reduce((s, c) => s + c.valor, 0);
  const emUso = usada > 0.004 || (it?.assinaturas || []).some(a => a.cat && casa(a.cat)) || (d.faturaProximoCiclo?.comprasNovas || []).some(c => c.cat && casa(c.cat));
  if (emUso && !destino) throw new Error(`${alvo.nome} tem ${brl(usada)} nesta fatura — escolha para qual categoria esse valor vai.`);
  if (destino) {
    const dest = acharCategoria(destino, lista);
    if (!dest || dest === alvo) throw new Error('Escolha outra categoria como destino.');
    renomearUsos(d, alvo, dest.nome, lista, true);
  }
  lista.splice(i, 1);
  for (const c of lista) if (c.pai && norm(c.pai) === norm(alvo.nome)) delete c.pai;
  refazerFatura(d);
  return registrar(d, hoje, `Categoria excluída: ${alvo.nome}${destino ? ` (valores passaram para ${destino})` : ''}.`);
}

// ---------- v7: qualquer conta do caixa — editar, excluir, criar ----------
// Listas que entram no saldo do painel. A fatura do cartão (var-itau) fica de fora: ela é a soma das
// categorias e muda pelos lançamentos do cartão. Aportes (ajustesCaixa) e resgates criados pelo app levam
// `ativo` e mexem também na carteira (investimentos.js → sincronizar).
export const LISTAS_CAIXA = ['receitas', 'despesasFixas', 'despesasVariaveis', 'obrigacoesCaixa', 'resgates', 'ajustesCaixa'];
export const CATEGORIAS_RECEITA = [['salario', 'Salário'], ['bonus', 'Bônus, 13º ou PLR'], ['extraordinaria', 'Outra entrada']];
const RE_DIVIDENDO = /^dividendo\s+([a-z]{4}\d{2})\b/i;
export const tickerDividendo = desc => RE_DIVIDENDO.exec(String(desc || ''))?.[1].toLowerCase() || null;

// Entrada (+) ou saída (−) do caixa
export const sinalDe = (lista, it) => (lista === 'receitas' || lista === 'resgates' ? 1 : lista === 'ajustesCaixa' ? Math.sign(it.valor) || 1 : -1);

function achar(d, lista, id) {
  if (!LISTAS_CAIXA.includes(lista)) return null;
  return (d[lista] || []).find(x => x.id === id) || null;
}

// v11.25 (o Bruno, 07/12/2026): pago fica no dia em que foi pago. O painel mostra o confirmado na data real (só o que
// está a pagar desloca do fim de semana para o dia útil), então manter o vencimento punha o pagamento de segunda no sábado.
// O vencimento de sempre fica em diaBase (o Claude volta a ele no mês seguinte: o futuro não muda) e diaAntesApp desfaz.
function pagoNoDia(it, dia, repete) {
  if (dia === it.dia) return;
  it.diaAntesApp = it.dia ?? null;
  if (repete && it.diaAntesApp !== null) it.diaBase ??= it.diaAntesApp;
  it.dia = dia;
}
function voltarAoVencimento(it) {
  if (it.diaAntesApp === undefined) return;
  if (it.diaBase === it.diaAntesApp) delete it.diaBase;
  it.dia = it.diaAntesApp;
  delete it.diaAntesApp;
}

function conferirDia(d, dia) {
  if (!Number.isInteger(dia) || dia < 1 || dia > diasDo(d.periodo)) throw new Error(`O dia precisa estar entre 1 e ${diasDo(d.periodo)}.`);
}

// pago: true = pago/recebido (confirmado); false = a pagar/a receber (volta ao status previsto de antes ou "pendente")
// alcance (v9.5) quando o valor muda numa conta que se repete: 'todos' = este mês e os próximos (padrão); 'mes' = só
// este mês (guarda valorBase para o Claude voltar ao valor de sempre no mês seguinte); 'proximos' = este mês fica
// como está e o valor novo vale do mês que vem em diante (valorProximos). Mês já fechado não muda (é histórico).
export function editarItem(dados, { lista, id, descricao, valor, dia, pago, categoria, nota, alcance = 'todos' }, hoje) {
  const d = structuredClone(dados);
  validar(d, hoje);
  const it = achar(d, lista, id);
  if (!it || it.id === 'var-itau') throw new Error('Essa conta não está mais no painel — busque a atualização.');
  conferirValor(valor);
  conferirDia(d, dia);
  const desc = String(descricao || '').trim();
  if (!desc) throw new Error('Escreva a descrição.');
  const mud = [];
  if (desc !== it.descricao) { mud.push(`nome "${it.descricao}" → "${desc}"`); it.descricao = desc; }
  const novoValor = centavos(lista === 'ajustesCaixa' && it.valor < 0 ? -valor : valor);
  // v9.8.4: a mesma pergunta para valor E data. Pix/débito parcelado (parcelas futuras em parcelamentosExternos com
  // idCaixa): 'mes' = só esta parcela, 'todos' = esta e as próximas, 'proximos' = só as próximas.
  const futuras = (d.parcelamentosExternos || []).filter(p => p.idCaixa === it.id);
  const repete = seRepete(lista, it);
  // pagar num dia diferente do vencimento é a data do pagamento, não um vencimento novo (só este mês, sem perguntar)
  const pagando = pago && it.status !== 'confirmado';
  if (futuras.length && alcance !== 'mes') {
    for (const p of futuras) {
      if (Math.abs(centavos(valor) - p.valor) > 0.004) {
        p.valor = centavos(valor);
        p.item = String(p.item || '').replace(/parcela R\$\s?[\d.,]+/, `parcela ${brl(valor).replace(' ', '')}`);
      }
      if (!pagando) p.dia = dia;
    }
    mud.push(alcance === 'proximos' ? 'próximas parcelas' : 'esta e as próximas parcelas');
  }
  const mexeNoMes = !(futuras.length && alcance === 'proximos');
  if (mexeNoMes && Math.abs(novoValor - it.valor) > 0.004) {
    // v11.6.5: nas contas fixas a projeção do painel usa valorBaseFuturo antes do valor (valorFixaNoMes) — sem isto, mudar
    // "este e os próximos" ou "só os próximos" não mexia nos meses que vêm
    if (repete && alcance === 'proximos') {
      it.valorProximos = centavos(valor);
      if (lista === 'despesasFixas') it.valorBaseFuturo = centavos(valor);
      // "do mês que vem em diante" vale também sobre o que já se sabia do mês que vem; "só neste mês" nunca mexe nele (v14.3:
      // o salário de janeiro, menor pelas férias, tinha virado o de sempre porque o de dezembro foi corrigido)
      if (d.valoresConhecidos) d.valoresConhecidos = d.valoresConhecidos.filter(v => !(v.lista === lista && v.id === id && v.mes === somaMeses(d.periodo, 1)));
      mud.push(`do mês que vem em diante: ${brl(Math.abs(it.valor))} → ${brl(valor)}`);
    } else {
      if (repete && alcance === 'mes') { it.valorBase ??= centavos(Math.abs(it.valor)); mud.push(`só neste mês: ${brl(Math.abs(it.valor))} → ${brl(valor)} (depois volta a ${brl(it.valorBase)})`); }
      else { delete it.valorBase; delete it.valorProximos; delete it.valorBaseFuturo; mud.push(`${brl(Math.abs(it.valor))} → ${brl(valor)}`); }
      it.valor = novoValor;
    }
  }
  if (pagando && dia !== it.dia) { mud.push(`dia ${it.dia ?? '—'} → ${dia} (data do pagamento)`); pagoNoDia(it, dia, repete); }
  else if (mexeNoMes && dia !== it.dia) {
    if (repete && alcance === 'proximos') { it.diaProximos = dia; mud.push(`do mês que vem em diante: dia ${it.dia ?? '—'} → ${dia}`); }
    else if (repete && alcance === 'mes') { it.diaBase ??= it.dia; mud.push(`só neste mês: dia ${it.dia ?? '—'} → ${dia} (depois volta ao dia ${it.diaBase})`); it.dia = dia; }
    else { delete it.diaBase; delete it.diaProximos; mud.push(`dia ${it.dia ?? '—'} → ${dia}`); it.dia = dia; }
  }
  const entrada = sinalDe(lista, it) > 0;
  if (pago && it.status !== 'confirmado') {
    it.statusAntesApp = it.status;
    it.status = 'confirmado';
    it.confirmadoApp = hoje;
    mud.push(entrada ? 'recebido' : 'pago');
  } else if (!pago && it.status === 'confirmado') {
    if (dia === it.dia) voltarAoVencimento(it); // sem dia novo escolhido, volta ao vencimento de antes do pagamento
    it.status = it.statusAntesApp || 'pendente';
    delete it.statusAntesApp;
    delete it.confirmadoApp;
    mud.push(entrada ? 'a receber' : 'a pagar');
  }
  if (categoria !== undefined && categoria !== null && String(categoria).trim() && categoria !== it.categoria) {
    const cat = lista === 'receitas' ? String(categoria).trim() : categoriaDeConta(String(categoria).trim(), listaDe(d)) || String(categoria).trim();
    if (norm(cat) !== norm(it.categoria || '')) { mud.push(`categoria ${it.categoria || '—'} → ${cat}`); it.categoria = cat; }
  }
  const obs = String(nota ?? '').trim();
  if (nota !== undefined && obs !== String(it.nota || '').trim()) {
    if (obs) it.nota = obs;
    else delete it.nota;
    mud.push('observação');
  }
  if (!mud.length) throw new Error('Nada mudou.');
  it.editadoApp = hoje;
  return registrar(d, hoje, `Editado: ${desc} — ${mud.join(', ')}.`);
}

// alcance (v9.8.2, contas que se repetem): 'mes' = fica fora só deste mês (valor 0 agora, `valorBase` guarda o de
// sempre); 'proximos' = este mês fica, não se repete (`valorProximos` 0, como a
// regra da v9.5 que o Claude já segue); 'todos' = sai de vez.
export function excluirItem(dados, { lista, id, alcance = 'todos' }, hoje) {
  const d = structuredClone(dados);
  validar(d, hoje);
  const it = achar(d, lista, id);
  if (!it || it.id === 'var-itau') throw new Error('Essa conta não está mais no painel — busque a atualização.');
  // v9.8.4: Pix/débito parcelado — 'mes' = só esta parcela, 'proximos' = só as próximas, 'todos' = esta e as próximas
  if (d.parcelamentosExternos?.some(p => p.idCaixa === it.id)) {
    if (alcance === 'proximos') {
      d.parcelamentosExternos = d.parcelamentosExternos.filter(p => p.idCaixa !== it.id);
      return registrar(d, hoje, `Próximas parcelas tiradas: ${it.descricao} — esta parcela fica.`);
    }
    if (alcance === 'mes') {
      d[lista] = d[lista].filter(x => x !== it);
      return registrar(d, hoje, `Só esta parcela tirada: ${it.descricao} (${brl(Math.abs(it.valor))}) — as próximas continuam.`);
    }
  } else if (alcance !== 'todos' && !seRepete(lista, it)) throw new Error('Essa conta não se repete: dá só para excluir.');
  if (alcance === 'mes') {
    if (it.puladoApp === d.periodo) throw new Error(`${it.descricao} já está fora deste mês.`);
    const base = it.valorBase ?? centavos(Math.abs(it.valor));
    Object.assign(it, { valorBase: base, valor: 0, puladoApp: d.periodo });
    // a projeção já usa o valorBase nos próximos meses; valor já conhecido do mês que vem fica como está (v14.3: era trocado)
    return registrar(d, hoje, `Fora só deste mês: ${it.descricao} (${brl(base)}) — volta no mês que vem.`);
  }
  if (alcance === 'proximos') {
    it.valorProximos = 0;
    it.encerradoApp = d.periodo;
    return registrar(d, hoje, `Não se repete mais: ${it.descricao} (${brl(Math.abs(it.valor))}) — fica neste mês e sai a partir do mês que vem.`);
  }
  d[lista] = d[lista].filter(x => x !== it);
  // Pix/débito parcelado: as próximas parcelas saem junto
  if (d.parcelamentosExternos?.some(p => p.idCaixa === it.id)) d.parcelamentosExternos = d.parcelamentosExternos.filter(p => p.idCaixa !== it.id);
  return registrar(d, hoje, `Excluído: ${it.descricao} (${brl(Math.abs(it.valor))}, dia ${it.dia ?? '—'}).`);
}

// Receita ou despesa nova (a receber/a pagar ou já paga). Despesa vai para as variáveis, como as do agente.
export function novoItem(dados, { tipo, descricao, valor, dia, data = null, pago, categoria, metodo = '', nota = '' }, hoje, agora = Date.now()) {
  const d = structuredClone(dados);
  validar(d, hoje);
  conferirValor(valor);
  const receita = tipo === 'receita';
  const desc = String(descricao || '').trim();
  if (!desc) throw new Error('Escreva a descrição.');
  // v9.8.3: conta a pagar num mês que vem = planejamento; vai para os próximos meses (o painel soma na projeção)
  if (data && data.slice(0, 7) > d.periodo) {
    const { mes, agendado } = conferirDataPlano(d, data, hoje), feitoEm = pago && !agendado ? data : null;
    if (receita) {
      if (tickerDividendo(desc)) throw new Error('Dividendo se lança em Investimentos (ele entra também na carteira).');
      const cat = String(categoria || '').trim() || 'extraordinaria';
      (d.entradasFuturasApp ||= []).push({ id: `rec-fut-app-${agora}`, mes, dia: diaDe(data), descricao: desc, valor: centavos(valor), categoria: cat, ...(feitoEm ? { feitoEm } : {}), origem: 'app' });
      return registrar(d, hoje, `Entrada ${feitoEm ? 'recebida, do mês de' : 'agendada para'} ${MESES[Number(mes.slice(5)) - 1]}/${mes.slice(0, 4)}: ${desc} ${brl(valor)}, dia ${diaDe(data)}: entra quando o mês abrir.`);
    }
    const cat = categoriaDeConta(String(categoria || '').trim(), listaDe(d));
    if (!cat) throw new Error('Escolha a categoria.');
    agendarExterno(d, { desc, valor: centavos(valor), mes, dia: diaDe(data), forma: metodo, cat, feitoEm });
    return registrar(d, hoje, `${feitoEm ? 'Conta paga, do mês que ainda vai abrir' : 'Conta a pagar agendada'}: ${desc} ${brl(valor)} (${cat}), ${ddmm(data)}/${data.slice(0, 4)}.`);
  }
  if (data) dia = diaDe(data);
  conferirDia(d, dia);
  if (receita && tickerDividendo(desc)) throw new Error('Dividendo se lança em Investimentos (ele entra também na carteira).');
  const cat = receita ? (String(categoria || '').trim() || 'extraordinaria') : categoriaDeConta(String(categoria || '').trim(), listaDe(d));
  if (!cat) throw new Error('Escolha a categoria.');
  const obs = String(nota || '').trim();
  const item = {
    id: `${receita ? 'rec' : 'var'}-app-${agora}`,
    descricao: desc,
    categoria: cat,
    valor: centavos(valor),
    dia,
    status: pago ? 'confirmado' : 'pendente',
    ...(metodo ? { metodo } : {}),
    origem: 'app',
    ...(pago ? { confirmadoApp: hoje } : {}),
    ...(obs ? { nota: obs } : {}),
  };
  (receita ? d.receitas : d.despesasVariaveis).push(item);
  const estado = pago ? (receita ? 'recebida' : 'paga') : receita ? 'a receber' : 'a pagar';
  return registrar(d, hoje, `${receita ? 'Receita' : 'Despesa'} nova (${estado}): ${desc} ${brl(valor)}, dia ${dia}.${obs ? ` Obs.: ${obs}` : ''}`);
}

// ---------- v7: movimentos entre o caixa e a carteira (o lado da carteira: investimentos.js) ----------
// Aporte: sai do caixa (ajustesCaixa, categoria "investimento", valor negativo — o painel conta como aporte do mês).
// cotas: quantas cotas foram compradas/vendidas (FIIs, ETFs, GLDI11 — o preço médio da carteira depende disso)
const conferirCotas = cotas => {
  if (cotas && (!Number.isInteger(cotas) || cotas < 0 || cotas > 1e6)) throw new Error('Confira o número de cotas.');
};
// classe (v9.9.13): só para investimento que ainda não está na carteira — a carteira cria o ativo nessa classe
export function novoAporte(dados, { ativo, nome, valor, dia, cotas = 0, classe = null }, hoje, agora = Date.now()) {
  const d = structuredClone(dados);
  validar(d, hoje);
  conferirValor(valor);
  conferirDia(d, dia);
  if (!ativo) throw new Error('Escolha o investimento.');
  conferirCotas(cotas);
  (d.ajustesCaixa ||= []).push({ id: `aju-aporte-app-${agora}`, descricao: `Aporte — ${nome}`, categoria: 'investimento', valor: -centavos(valor), dia, status: 'confirmado', ativo, ...(cotas ? { cotas } : {}), ...(classe ? { classe } : {}), origem: 'app' });
  return registrar(d, hoje, `Aporte: ${brl(valor)} do caixa para ${nome}${cotas ? ` (${cotas} cotas)` : ''}, dia ${dia}.`);
}

// Resgate: entra no caixa no dia do crédito (D+X). motivo: necessidade_caixa (cobrir o caixa) ou estrategico.
// jaSaiu (v9.9.12): o banco já tirou o valor do investimento antes de o resgate ser lançado (o Itaú automático
// zerou o fundo) — a carteira só registra o fluxo, sem descontar de novo.
export function novoResgate(dados, { ativo, nome, valor, dia, motivo = 'necessidade_caixa', cotas = 0, jaSaiu = false }, hoje, agora = Date.now()) {
  const d = structuredClone(dados);
  validar(d, hoje);
  conferirValor(valor);
  conferirDia(d, dia);
  if (!ativo) throw new Error('Escolha o investimento.');
  conferirCotas(cotas);
  (d.resgates ||= []).push({ id: `res-app-${agora}`, descricao: `Resgate — ${nome}`, valor: centavos(valor), dia, status: 'confirmado', motivo, ativo, ...(cotas ? { cotas } : {}), ...(jaSaiu ? { jaNaCarteira: true } : {}), origem: 'app' });
  return registrar(d, hoje, `Resgate: ${brl(valor)} de ${nome}${cotas ? ` (${cotas} cotas)` : ''} para o caixa, crédito dia ${dia}${motivo === 'necessidade_caixa' ? '' : ' (estratégico)'}.`);
}

// Dividendo recebido: confirma o previsto do mês (se houver) ou cria a receita "Dividendo TICKER".
export function novoDividendo(dados, { ativo, valor, data }, hoje, agora = Date.now()) {
  const d = structuredClone(dados);
  validar(d, hoje);
  conferirValor(valor);
  conferirData(d, data, hoje);
  const t = String(ativo || '').toLowerCase();
  if (!/^[a-z]{4}\d{2}$/.test(t)) throw new Error('Escolha o FII ou ETF que pagou.');
  const T = t.toUpperCase();
  const doAtivo = d.receitas.filter(r => tickerDividendo(r.descricao) === t);
  const recebido = doAtivo.find(r => r.status === 'confirmado');
  if (recebido) throw new Error(`O dividendo de ${T} deste mês já está como recebido (${brl(recebido.valor)}, dia ${recebido.dia}). Para mudar, edite em Caixa › Contas.`);
  const previsto = doAtivo[0];
  if (previsto) {
    const antes = previsto.valor;
    Object.assign(previsto, { valor: centavos(valor), dia: diaDe(data), status: 'confirmado', confirmadoApp: hoje });
    return registrar(d, hoje, `Dividendo ${T}: recebido ${brl(valor)} em ${ddmm(data)}${Math.abs(antes - valor) > 0.004 ? ` (previsto ${brl(antes)})` : ''}.`);
  }
  d.receitas.push({ id: `rec-dividendo-${t}-app-${agora}`, descricao: `Dividendo ${T}`, categoria: 'extraordinaria', valor: centavos(valor), dia: diaDe(data), status: 'confirmado', origem: 'app', confirmadoApp: hoje });
  return registrar(d, hoje, `Dividendo ${T}: recebido ${brl(valor)} em ${ddmm(data)}.`);
}

// ---------- v7.2: agenda de verdade e acerto com o banco ----------
// Toque em pago/a pagar na agenda: vira lançamento. Pagar algo com dia no futuro = pago hoje.
export function alternarPago(dados, { lista, id }, hoje) {
  const it = achar(dados, lista, id);
  if (!it || it.id === 'var-itau') throw new Error('Essa conta não está mais no painel — busque a atualização.');
  const pago = it.status !== 'confirmado';
  // pago hoje (no mês do caixa); mês já virado sem fechamento: fica no vencimento, que é o que cabe no mês
  const dia = pago && hoje.slice(0, 7) === dados.periodo ? diaDe(hoje) : it.dia ?? (hoje.slice(0, 7) > dados.periodo ? diasDo(dados.periodo) : diaDe(hoje));
  return editarItem(dados, { lista, id, descricao: it.descricao, valor: Math.abs(it.valor), dia, pago }, hoje);
}

// ---------- v12.9: o passo do plano e a conta do caixa são a mesma coisa ----------
// O passo diz qual é a conta (conta: "lista|id") ou, nos planos de antes, é o do caixa (valor_ref "caixa") com o mesmo valor
// (até R$ 1 de diferença) e o mesmo dia de uma conta deste mês; duas iguais = nenhuma. → { lista, id, item } ou null
export function contaDoPasso(p, dados) {
  if (!p || !dados) return null;
  const [lista, id] = String(p.conta || '').split('|');
  if (id) { const item = acharItem(dados, lista, id); return item ? { lista, id, item } : null; }
  if (p.valor_ref !== 'caixa' || !(Number(p.valor) > 0) || !String(p.quando || '').startsWith(dados.periodo)) return null;
  const dia = Number(String(p.quando).slice(8, 10));
  const iguais = LISTAS_PAGAVEIS.flatMap(k => (dados[k] || []).filter(x => x.id && x.id !== 'var-itau' && (x.diaBase ?? x.dia) === dia && Math.abs(x.valor - p.valor) <= 1).map(item => ({ lista: k, id: item.id, item })));
  return iguais.length === 1 ? iguais[0] : null;
}
// Conta que acabou de ser paga por qualquer caminho (Paguei, agenda, editor) conclui o passo dela. Devolve a carteira.
export function concluirPassosPagos(antes, depois, cart, hoje) {
  const quais = (cart?.plano_acao?.passos || []).filter(p => !/conclu|cancel/i.test(p.status || '') && (k => k && k.item.status !== 'confirmado' && acharItem(depois, k.lista, k.id)?.status === 'confirmado')(contaDoPasso(p, antes))).map(p => p.n);
  if (!quais.length) return cart;
  const c = structuredClone(cart), passos = c.plano_acao.passos;
  for (const p of passos) if (quais.includes(p.n)) Object.assign(p, { status: 'CONCLUIDO', concluido_em: hoje });
  c.plano_acao.concluidos = passos.filter(x => /conclu/i.test(x.status || '')).length;
  return c;
}

// v12.9: o que uma meta vai tirar da conta (o apê: ITBI e mudança no prazo, parcela dali em diante). A meta mora na carteira;
// a cópia no caixa (gastosGrandes) é o que a projeção lê. Devolve o mesmo caixa se nada mudou.
// v15.6: e o que a compra do imóvel muda na conta (imovel.js), pelo mesmo caminho
export function espelharGastos(dados, cart) {
  if (!cart) return dados;
  const g = (cart.metas || []).filter(m => m.prazo && (m.saiDaConta > 0 || m.mensal > 0)).map(m => ({ id: m.id, nome: m.nome, mes: m.prazo, ...(m.saiDaConta > 0 ? { valor: centavos(m.saiDaConta) } : {}), ...(m.mensal > 0 ? { mensal: centavos(m.mensal) } : {}) }));
  g.push(...gastosDoImovel(dados.imovel, { hoje: `${dados.periodo}-01`, fundo: fundoDoImovel(dados.imovel, cart) }));
  if (JSON.stringify(g) === JSON.stringify(dados.gastosGrandes || [])) return dados;
  const { gastosGrandes: _, ...resto } = dados;
  return g.length ? { ...resto, gastosGrandes: g } : resto;
}
// como parcelas de fora do cartão, que a projeção do painel já sabe somar (dia 1: o lado seguro)
const gastosNaProjecao = dados => (dados.gastosGrandes || []).flatMap(g => [
  g.valor > 0 && g.mes > dados.periodo && { descricao: g.nome, valor: g.valor, dia: 1, primeiraParcela: g.mes, ultimaParcela: g.mes },
  g.mensal > 0 && { descricao: `${g.nome} (por mês)`, valor: g.mensal, dia: 1, primeiraParcela: g.mes > dados.periodo ? g.mes : somaMeses(dados.periodo, 1), ultimaParcela: g.ate || '2099-12' },
].filter(Boolean));
// v15.6: a conta fixa que para num mês à frente (o aluguel depois da mudança) → o mês em que ela já não existe, ou ''
export const paraEm = (dados, id) => (dados.gastosGrandes || []).filter(g => g.deixa?.includes(id)).map(g => g.mes).sort()[0] || '';
const MESES_PROJETADOS = 61;

// Caixa de hoje como o painel calcula (calc().caixa): confirmados com dia até hoje
export function caixaHoje(d, hoje) {
  const H = hoje.slice(0, 7) === d.periodo ? diaDe(hoje) : diasDo(d.periodo);
  const conf = x => x.status === 'confirmado' && (x.dia === null || x.dia === undefined || x.dia <= H);
  const soma = l => (d[l] || []).filter(conf).reduce((s, x) => s + (Number(x.valor) || 0), 0);
  // v13.1: mês virado sem o fechamento: o que já entrou ou saiu no mês novo também está no banco
  const jaFeito = (l, mes) => (d[l] || []).filter(x => x.feitoEm && x.feitoEm <= hoje && x[mes] > d.periodo).reduce((s, x) => s + (Number(x.valor) || 0), 0);
  return centavos((d.caixaInicial || 0) + soma('receitas') - soma('despesasFixas') - soma('despesasVariaveis') - soma('obrigacoesCaixa') + soma('resgates') + soma('ajustesCaixa')
    + jaFeito('entradasFuturasApp', 'mes') - jaFeito('parcelamentosExternos', 'primeiraParcela'));
}

// Saldo do app do banco ≠ caixa do painel: lança a diferença (entrada ou saída de hoje) e registra a conferência
// aLiquidar (v11.8): aporte lançado que o banco ainda não tirou da conta — ainda está lá, não é diferença
export function acertarComBanco(dados, { saldo, aLiquidar = 0 }, hoje, agora = Date.now()) {
  const d0 = structuredClone(dados);
  validar(d0, hoje);
  if (!Number.isFinite(saldo) || Math.abs(saldo) >= 1e7) throw new Error('Confira o saldo.');
  const caixa = centavos(caixaHoje(d0, hoje) + (Number(aLiquidar) || 0));
  const dif = centavos(saldo - caixa);
  if (Math.abs(dif) < 0.05) throw new Error('O caixa já bate com o banco.');
  const d = novoItem(d0, { tipo: dif > 0 ? 'receita' : 'despesa', descricao: 'Ajuste com o saldo do banco', valor: Math.abs(dif), data: hoje, pago: true, categoria: dif > 0 ? 'extraordinaria' : 'Others', nota: `Banco ${brl(saldo)} × painel ${brl(caixa)}.` }, hoje, agora);
  (d.reconciliacoes ||= []).push({ data: hoje, saldoBanco: centavos(saldo), saldoPainel: caixa, diferenca: dif, tratamento: `Diferença lançada pelo app Lastro como ${dif > 0 ? 'entrada' : 'saída'} de hoje — o Claude deve achar a origem na revisão do mês.` });
  return d;
}

// ---------- v11.27: descrições já usadas, iguais em todos os aparelhos (ideia de 08/12/2026) ----------
// `descricoesApp` ({chave: {texto, cat, n, em}}) vai no JSON publicado: o que foi lançado no celular aparece no computador.
// As sugestões juntam isso, a memória antiga do aparelho (IDB 'descricoes', v8.11) e o que o painel já tem (compras,
// assinaturas, parcelas, contas) — assim nada some se o agente esquecer o campo num fechamento.
const MAX_DESCRICOES = 150;
const chaveDesc = t => norm(t).replace(/\s+/g, ' ');
const nomeDoItem = t => String(t || '').split(/ \(| — /)[0].trim();

export function lembrarDescricoes(dados, { texto, cat, locais = null }, hoje) {
  texto = String(texto || '').trim();
  if (!dados || !texto) return dados;
  const m = {};
  for (const x of Object.values(locais || {})) if (x?.texto) m[chaveDesc(x.texto)] = { ...x };
  Object.assign(m, dados.descricoesApp || {});
  const k = chaveDesc(texto);
  m[k] = { texto: m[k]?.texto || texto, cat: cat || m[k]?.cat || '', n: (m[k]?.n || 0) + 1, em: hoje };
  const fica = Object.entries(m).sort(([, a], [, b]) => (b.n || 0) - (a.n || 0) || String(b.em || '').localeCompare(String(a.em || ''))).slice(0, MAX_DESCRICOES);
  return { ...dados, descricoesApp: Object.fromEntries(fica) };
}

export function descricoesConhecidas(d, locais = null) {
  const m = {};
  const por = (texto, cat, n = 0, em = '') => {
    texto = nomeLoja(String(texto || '').trim()); // v12.9: "Uber PENDING" e "Uber Uber * Pending" são a mesma sugestão
    if (texto.length < 2) return;
    const k = chaveDesc(texto), a = m[k];
    m[k] = { texto: a?.texto || texto, cat: a?.cat || cat || '', n: (a?.n || 0) + n, em: a?.em > em ? a.em : em };
  };
  for (const x of Object.values(d?.descricoesApp || {})) por(x.texto, x.cat, x.n || 1, x.em);
  for (const x of Object.values(locais || {})) if (!m[chaveDesc(nomeLoja(x.texto || ''))]) por(x.texto, x.cat, x.n || 1, x.em);
  const it = cartaoDo(d || {});
  for (const c of it?.lancamentosApp || []) por(c.descricao, c.cat, 0, c.data);
  for (const c of it?.compras || []) por(c.loja || c.descricao, c.cat, 0, c.data);
  for (const a of it?.assinaturas || []) por(a.nome, a.cat);
  for (const p of it?.parcelamentos || []) por(nomeDoItem(p.item), p.cat);
  for (const c of d?.faturaProximoCiclo?.comprasNovas || []) por(c.descricao, c.cat, 0, c.data);
  for (const x of [...(d?.despesasVariaveis || []), ...(d?.despesasFixas || [])]) if (x.id !== 'var-itau') por(x.descricao, x.categoria);
  for (const p of d?.parcelamentosExternos || []) por(p.descricao || nomeDoItem(p.item), p.categoria);
  return Object.values(m).sort((a, b) => b.n - a.n || String(b.em).localeCompare(String(a.em)) || a.texto.localeCompare(b.texto, 'pt-BR'));
}

// O que mostrar enquanto digita: começa com o texto antes de só conter; sem texto, as mais usadas
export function sugerirDescricoes(lista, digitado, max = 5) {
  const q = chaveDesc(digitado);
  if (!q) return lista.filter(x => x.n > 0).slice(0, max);
  const comeca = [], contem = [];
  for (const x of lista) {
    const k = chaveDesc(x.texto);
    if (k === q) continue;
    if (k.startsWith(q) || k.includes(` ${q}`)) comeca.push(x);
    else if (k.includes(q)) contem.push(x);
  }
  return [...comeca, ...contem].slice(0, max);
}

// ---------- v7.5: compras do cartão lançadas pelo app — ver, editar e excluir ----------
// Cada compra fica em `var-itau.lancamentosApp`. Excluir desfaz tudo o que lancarCartao fez: tira da categoria
// (ou da próxima fatura), do parcelamento, das assinaturas (recorrente) e das pontuais, e refaz os totais.
// Editar = excluir + lançar de novo com os dados novos (numa publicação só).
// As compras que vieram do agente existem só como total por categoria — não há o que listar uma a uma.
const mesmoValor = (a, b) => Math.abs((a || 0) - (b || 0)) < 0.005;

export function comprasApp(d) {
  const it = cartaoDo(d);
  return (it?.lancamentosApp || []).map((r, indice) => ({ ...r, indice }));
}

export function excluirCompra(dados, { indice, descricao, valor }, hoje) {
  const d = structuredClone(dados);
  validar(d, hoje, { cartao: true, proximoMes: true });
  const it = cartaoDo(d);
  const r = it.lancamentosApp?.[indice];
  if (!r || r.descricao !== descricao || !mesmoValor(r.valor, valor)) throw new Error('Essa compra não está mais no painel — busque a atualização.');
  const n = Number(String(r.parcelas || '').match(/^1\/(\d+)/)?.[1]) || 1;
  const prefixoParc = `${r.descricao} (compra ${ddmm(r.data)}, ${n}x)`;
  const tirarParcelamento = () => {
    const i = (it.parcelamentos || []).findIndex(p => String(p.item).startsWith(prefixoParc) && p.atual === `1/${n}`);
    if (i >= 0) it.parcelamentos.splice(i, 1);
  };
  if (r.proximaFatura) {
    if (n > 1) tirarParcelamento();
    else if (r.recorrente) {
      const i = (it.assinaturas || []).findIndex(a => a.nome === r.descricao && mesmoValor(a.valor, r.valor));
      if (i >= 0) it.assinaturas.splice(i, 1);
    } else {
      const l = d.faturaProximoCiclo?.comprasNovas || [];
      const i = l.findIndex(c => c.data === r.data && c.descricao === r.descricao && mesmoValor(c.valor, r.valor));
      if (i >= 0) l.splice(i, 1);
    }
  } else {
    if (n > 1) tirarParcelamento();
    if (r.recorrente && !r.ultima) { // a dela, não outra de mesmo nome
      const i = (it.assinaturas || []).findIndex(a => compraDaRecorrente(it, a) === r);
      if (i >= 0) it.assinaturas.splice(i, 1);
    }
    const p = (it.pontuaisGrandes || []).findIndex(x => mesmoValor(x.valor, r.valor) && (x.descricao === r.descricao || String(x.descricao).startsWith(`${r.descricao} ${n}x`)));
    if (p >= 0) it.pontuaisGrandes.splice(p, 1);
  }
  it.lancamentosApp.splice(indice, 1);
  refazerFatura(d, restoDaFatura(dados));
  return registrar(d, hoje, `Compra no cartão excluída: ${r.descricao} ${r.valor < 0 ? `−${brl(-r.valor)}` : brl(r.valor)}${n > 1 ? ` (parcela 1/${n})` : ''} em ${r.cat}, ${ddmm(r.data)}.`);
}

// v14.1: quem paga uma compra (ou um parcelamento) do cartão. Vale para a compra inteira, com todas as parcelas, como a
// categoria. pessoa '' = sou eu. A entrada a receber é refeita sozinha (espelharDeOutros, cartao.js).
export function marcarQuemPaga(dados, { compras = [], parcelamento = null }, hoje) {
  const d = structuredClone(dados);
  validar(d, hoje, { cartao: true, proximoMes: true });
  const it = cartaoDo(d), feitas = [];
  for (const { indice, descricao, valor, pessoa } of compras) {
    const r = it.lancamentosApp?.[indice], quem = String(pessoa || '').trim();
    if (!r || r.descricao !== descricao || !mesmoValor(r.valor, valor)) throw new Error('Essa compra não está mais no painel — busque a atualização.');
    r.quemPaga = quem;
    const n = Number(String(r.parcelas || '').match(/^1\/(\d+)/)?.[1]) || 1;
    const p = n > 1 && (it.parcelamentos || []).find(x => String(x.item).startsWith(`${r.descricao} (compra ${ddmm(r.data)}, ${n}x)`));
    if (p) p.quemPaga = quem;
    feitas.push([r.descricao, quem]);
  }
  if (parcelamento) {
    const { p } = achaParcelamento(d, parcelamento.indice, parcelamento.itemAntes), quem = String(parcelamento.pessoa || '').trim();
    p.quemPaga = quem;
    const [, loja, dia, n] = String(p.item).match(/^(.*) \(compra (\d\d\/\d\d), (\d+)x\)/) || [];
    const r = loja && (it.lancamentosApp || []).find(x => x.descricao === loja && ddmm(x.data) === dia && String(x.parcelas || '').startsWith(`1/${n} `));
    if (r) r.quemPaga = quem;
    feitas.push([loja || String(p.item).split(' — ')[0], quem]);
  }
  return registrar(d, hoje, `Quem paga: ${feitas.map(([loja, quem]) => `${loja}, ${quem || 'eu'}`).join('; ')}.`);
}
// O que a outra pessoa pagou antes de a fatura vencer: entra na conta agora e sai do que falta receber
export function receberDeOutros(dados, { id, valor, data }, hoje, agora = Date.now()) {
  const d = structuredClone(espelharDeOutros(dados));
  validar(d, hoje);
  conferirValor(valor);
  const e = (d.entradasFuturasApp || []).find(x => x.id === id);
  if (!e?.faturaDe) throw new Error('Essa entrada não está mais no painel — busque a atualização.');
  if (data > hoje) throw new Error('A data não pode ser depois de hoje.');
  if (data.slice(0, 7) !== d.periodo) { // mês virado e ainda não aberto: a entrada já é do mês novo
    Object.assign(e, { feitoEm: hoje, dia: diaDe(data), valor: centavos(valor) });
  } else (d.receitas ||= []).push({ id: `rec-app-${agora}`, descricao: e.descricao, categoria: 'extraordinaria', valor: centavos(valor), dia: diaDe(data), status: 'confirmado', origem: 'app', confirmadoApp: hoje, quemPaga: e.quemPaga, faturaDe: e.faturaDe });
  return registrar(d, hoje, `Recebido: ${e.descricao} ${brl(valor)}, ${ddmm(data)}.`);
}

// v9.30 (pedido do Bruno): numa compra parcelada lançada pelo app, mudar o valor de UMA parcela sem mexer no total.
// alcance: 'mes' = só a parcela desta fatura; 'todos' = esta e as próximas; 'proximos' = só as próximas (o parcelamento).
// Compra que caiu na fatura seguinte só tem o parcelamento: lá a parcela muda para todas ('todos').
export function editarParcelaCompra(dados, { indice, descricao, valor, novo, alcance = 'todos' }, hoje) {
  const d = structuredClone(dados);
  validar(d, hoje, { cartao: true, proximoMes: true });
  const it = cartaoDo(d);
  const r = it.lancamentosApp?.[indice];
  if (!r || r.descricao !== descricao || !mesmoValor(r.valor, valor)) throw new Error('Essa compra não está mais no painel — busque a atualização.');
  const n = Number(String(r.parcelas || '').match(/^1\/(\d+)/)?.[1]) || 1;
  if (n < 2) throw new Error('Essa compra não é parcelada.');
  conferirValor(novo);
  const v = centavos(novo);
  if (r.proximaFatura && alcance !== 'todos') throw new Error('Essa compra cai na próxima fatura: lá a parcela muda para todas — escolha "Esta e as próximas parcelas".');
  const prefixo = `${r.descricao} (compra ${ddmm(r.data)}, ${n}x)`;
  const p = (it.parcelamentos || []).find(x => String(x.item).startsWith(prefixo) && x.atual === `1/${n}`);
  if (!p && (alcance !== 'mes' || r.proximaFatura)) throw new Error('As próximas parcelas dessa compra não estão mais no painel — busque a atualização.');
  const futura = () => (p && valorParcela(p)) || r.valor;
  const antes = r.valor, antesFut = futura();
  if (alcance !== 'proximos' && !r.proximaFatura) {
    const pg = (it.pontuaisGrandes || []).find(x => mesmoValor(x.valor, r.valor) && String(x.descricao).startsWith(`${r.descricao} ${n}x`));
    if (pg) pg.valor = v;
    r.valor = v;
  }
  if (alcance !== 'mes' && p) p.item = String(p.item).replace(/parcela R\$\s?[\d.,]+/, `parcela ${brl(v).replace(' ', '')}`);
  if (r.proximaFatura) r.valor = v;
  refazerFatura(d, restoDaFatura(dados));
  r.parcelas = `1/${n} de ${brl(centavos(r.valor + (n - 1) * futura()))}`;
  const quando = { mes: 'só esta parcela', todos: 'esta e as próximas', proximos: 'só as próximas' }[alcance] || alcance;
  return registrar(d, hoje, `Parcela de ${r.descricao} (${n}x, ${ddmm(r.data)}): ${brl(alcance === 'proximos' ? antesFut : antes)} → ${brl(v)} (${quando}).`);
}

// ---------- v7.9: valores já conhecidos dos próximos meses (contrato com o agente: `valoresConhecidos`) ----------
// Ex.: a conta de energia de novembro já chegou. O app só guarda; a projeção de 12 meses do painel usa o valor quando o
// agente gera o painel lendo este campo (`valoresConhecidosLidos: true`), e ao abrir o mês o agente o aplica e tira daqui.
export const LISTAS_CONHECIDAS = ['despesasFixas', 'receitas', 'obrigacoesCaixa'];
// v12.4.4 (o Bruno: o 13º editado "só neste mês" voltou em janeiro): entrada extraordinária (13º, férias, PPR, bônus,
// dividendo, ajuste com o banco, restituição) não se repete. Nela, mudar o valor só troca o valor: sem "de quando vale",
// sem valorBase e sem valoresConhecidos. Salário e contas fixas continuam como antes. Variáveis nunca se repetem.
export const NAO_REPETEM = ['extraordinaria', 'bonus'];
export const seRepete = (lista, it) => LISTAS_CONHECIDAS.includes(lista) && !(lista === 'receitas' && NAO_REPETEM.includes(it?.categoria));
// valoresConhecidos que valem: os de item que se repete (o de uma extraordinária, gravado antes da v12.4.4, fica de fora)
export const conhecidosQueValem = d => (d.valoresConhecidos || []).filter(v => seRepete(v.lista, (d[v.lista] || []).find(x => x.id === v.id)));
export function valorConhecido(dados, { lista, id, mes, valor }, hoje) {
  const d = structuredClone(dados);
  validar(d, hoje, { proximoMes: true });
  const it = LISTAS_CONHECIDAS.includes(lista) && (d[lista] || []).find(x => x.id === id);
  if (!it) throw new Error('Essa conta não está mais no painel — busque a atualização.');
  if (valor !== null && !seRepete(lista, it)) throw new Error(`${it.descricao} não se repete: mude o valor no mês dela.`);
  if (!/^\d{4}-\d{2}$/.test(mes || '') || mes <= d.periodo || mes > somaMeses(d.periodo, 60)) throw new Error('Escolha um mês dos próximos 5 anos.');
  const [a, m] = mes.split('-').map(Number);
  const rotulo = `${it.descricao} de ${MESES[m - 1]}/${a}`;
  const lista2 = (d.valoresConhecidos ||= []);
  const i = lista2.findIndex(v => v.lista === lista && v.id === id && v.mes === mes);
  if (valor === null) {
    if (i < 0) throw new Error('Esse valor já tinha saído.');
    lista2.splice(i, 1);
    return registrar(d, hoje, `${rotulo}: valor conhecido retirado (volta ao previsto).`);
  }
  conferirValor(valor);
  const novo = { mes, lista, id, descricao: it.descricao, valor: centavos(valor), data: hoje, origem: 'app' };
  if (i >= 0) lista2[i] = novo;
  else lista2.push(novo);
  lista2.sort((x, y) => x.mes.localeCompare(y.mes));
  return registrar(d, hoje, `${rotulo} já conhecido: ${brl(valor)} (previsto ${brl(Math.abs(it.valor))}).`);
}

// v11.6.5 (o Bruno: "editei IOF e internet de dezembro e a projeção não mudou"): o motor (motor.js)
// lê `valoresPorMes[AAAA-MM]`, não valoresConhecidos; aqui um vira o outro. Só para o cálculo: os dados guardados não
// mudam. v11.22: também as entradas (salário)
// e o que vale "depois deste mês": valorProximos (mudou ou saiu "só dos próximos") e valorBase (mudou ou saiu "só deste
// mês", editado neste período) viram valorBaseFuturo — antes os meses depois do seguinte usavam o valor deste mês.
const LISTAS_PROJECAO = ['despesasFixas', 'receitas'];
export function conhecidosNaProjecao(dados) {
  const l = conhecidosQueValem(dados).filter(v => LISTAS_PROJECAO.includes(v.lista) && v.mes > dados.periodo);
  // v12.8: o valorBase gravado pelo Claude (conector) vem sem editadoApp e valia nada: o salário de dezembro, menor por causa
  // das férias, virava o de todos os meses. Só não vale o que tem data de edição de um mês que já passou.
  const futuro = (it, k) => it.valorBaseFuturo === undefined && seRepete(k, it) && (it.valorProximos !== undefined
    || (it.valorBase !== undefined && (it.puladoApp === dados.periodo || !it.editadoApp || String(it.editadoApp) >= dados.periodo)));
  // v14.0: o dia que vale depois deste mês (o de um mês só fica em diaBase; o novo, em diaProximos) e a conta que só começa
  // num mês à frente (comecaEm): antes a projeção usava o dia em que foi paga e já cobrava a conta no mês seguinte
  const outroDia = (it, k) => seRepete(k, it) && (it.diaProximos ?? it.diaBase ?? it.dia) !== it.dia;
  const depois = it => it.comecaEm > somaMeses(dados.periodo, 1);
  const fecha = dados.cartaoFechaDia === undefined ? diaQueFecha(dados) : null; // o motor lê cartaoFechaDia
  const grandes = gastosNaProjecao(dados), para = (dados.despesasFixas || []).filter(x => paraEm(dados, x.id));
  if (!l.length && !fecha && !grandes.length && !para.length && !LISTAS_PROJECAO.some(k => (dados[k] || []).some(it => futuro(it, k) || outroDia(it, k) || depois(it)))) return dados;
  const d = structuredClone(dados);
  if (fecha) d.cartaoFechaDia = fecha;
  if (grandes.length) d.parcelamentosExternos = [...(d.parcelamentosExternos || []), ...grandes];
  for (const { id } of para) {
    const it = d.despesasFixas.find(x => x.id === id), de = paraEm(dados, id) > d.periodo ? paraEm(dados, id) : somaMeses(d.periodo, 1);
    it.pularMeses = [...(it.pularMeses || []), ...Array.from({ length: MESES_PROJETADOS }, (_, i) => somaMeses(de, i))];
  }
  for (const k of LISTAS_PROJECAO) for (const it of d[k] || []) {
    if (outroDia(it, k)) it.diaBaseFuturo = it.diaProximos ?? it.diaBase;
    if (depois(it)) for (let m = somaMeses(d.periodo, 1); m < it.comecaEm; m = somaMeses(m, 1)) (it.pularMeses ||= []).push(m);
  }
  for (const k of LISTAS_PROJECAO) for (const it of d[k] || []) if (futuro(it, k)) it.valorBaseFuturo = centavos(Math.abs(it.valorProximos ?? it.valorBase));
  for (const v of l) {
    const it = (d[v.lista] || []).find(x => x.id === v.id);
    if (it) (it.valoresPorMes ||= {})[v.mes] = v.valor;
  }
  return d;
}

// v12.8: quanto uma lista soma num mês, pelo mesmo caminho da projeção (valoresPorMes → valorBaseFuturo → valor); sem mês
// = o normal, o que vale depois dos meses já conhecidos. filtro: quais itens contam (ex.: só o salário).
export function somaPrevista(dados, lista, { mes = '', filtro = () => true } = {}) {
  return centavos((conhecidosNaProjecao(dados)[lista] || []).filter(it => seRepete(lista, it) && filtro(it))
    .reduce((s, it) => s + Math.abs(it.valoresPorMes?.[mes] ?? it.valorBaseFuturo ?? it.valor ?? 0), 0));
}
const EH_SALARIO = it => it.categoria === 'salario';
export const salarioNormal = dados => somaPrevista(dados, 'receitas', { filtro: EH_SALARIO });
export const salarioDoMes = (dados, mes) => somaPrevista(dados, 'receitas', { mes, filtro: EH_SALARIO });

// v12.8: o dia em que o cartão fecha = o 1º dia cujas compras já vão para a fatura seguinte. O Bruno grava em Orçamento
// (cartaoFechaDia); sem isso o app aprende da fatura aberta: a compra mais antiga dela feita no fim do mês passado.
// null = fecha no último dia do mês, como era.
export function diaQueFecha(dados) {
  const n = Number(dados?.cartaoFechaDia);
  if (Number.isInteger(n) && n >= 1 && n <= 31) return n;
  // só vale a compra a no máximo 10 dias do vencimento: uma de antes disso é compra velha lançada com atraso
  const vence = Number(dados?.calendario?.faturaCartao), antes = somaMeses(dados?.periodo || '2000-01', -1);
  if (!(vence >= 1 && vence <= 10)) return null;
  const [a, m] = dados.periodo.split('-').map(Number), desde = new Date(Date.UTC(a, m - 1, vence - 10)).toISOString().slice(0, 10);
  const dias = ((dados.despesasVariaveis || []).find(x => x.id === 'var-itau')?.lancamentosApp || [])
    .map(x => String(x.data || '')).filter(x => x.startsWith(antes) && x >= desde).map(x => Number(x.slice(8, 10)));
  return dias.length ? Math.min(...dias) : null;
}
// a data (AAAA-MM-DD) em que a fatura do mês fecha; sem dia conhecido, o último dia do mês
export function dataQueFecha(dados, mes = dados.periodo) {
  const [a, m] = mes.split('-').map(Number), ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return `${mes}-${String(Math.min(diaQueFecha(dados) ?? ultimo, ultimo)).padStart(2, '0')}`;
}
export function definirFechamento(dados, dia) {
  const d = structuredClone(dados);
  if (!dia) { delete d.cartaoFechaDia; return d; }
  if (!Number.isInteger(dia) || dia < 1 || dia > 31) throw new Error('O dia em que o cartão fecha vai de 1 a 31.');
  d.cartaoFechaDia = dia;
  return d;
}

// v12.8: férias pagam adiantado o salário do mês. O recibo entra como extraordinária, então o app dizia que faltava salário
// com o dinheiro já na conta. Aqui a parte das férias que completa o salário normal conta como salário (nunca mais que ele).
export function feriasNoSalario(m, dados) {
  const c = m?.c;
  if (!c || !Number.isFinite(c.salario) || !Number.isFinite(c.saldoSalProj)) return m;
  const ferias = (dados?.receitas || []).filter(r => r.categoria === 'extraordinaria' && /f[ée]rias/i.test(r.descricao || '')).reduce((s, r) => s + (Number(r.valor) || 0), 0);
  const parte = centavos(Math.min(ferias, Math.max(0, salarioNormal(dados) - c.salario)));
  if (!(parte > 0)) return m;
  // o alerta do painel ("Salário não cobre o mês projetado") não sabe das férias: a conta certa está em Mais e no Plano
  const alertas = Array.isArray(m.alertas) ? m.alertas.filter(a => !/^Sal[áa]rio não cobre/i.test(a.titulo || '')) : m.alertas;
  return { ...m, alertas, c: { ...c, salario: centavos(c.salario + parte), saldoSalProj: centavos(c.saldoSalProj + parte), salarioFerias: parte } };
}

// v11.6.5 (pedido do Bruno): nas contas fixas que variam (consumo: luz, gás, internet, água; e o IOF), os meses que vêm
// usam a média dos últimos 3 meses pagos. Roda quando chega o painel de um mês novo (importar/Aplicar o fechamento): o
// valor pago no mês que fechou entra em `valoresPagos` {AAAA-MM: valor} e a média vira `valorBaseFuturo`, que o painel
// usa nos meses futuros. O que o Bruno informa para um mês (valoresConhecidos) continua valendo por cima.
const VARIA = ['contas', 'financeiro'];
export function mediaDasContas(antigo, novo) {
  if (!antigo?.periodo || !(novo?.periodo > antigo.periodo)) return novo;
  const d = structuredClone(novo);
  let mudou = false;
  for (const it of d.despesasFixas || []) {
    const velho = (antigo.despesasFixas || []).find(x => x.id === it.id);
    if (!velho || !VARIA.includes(it.categoria) || velho.valorProximos !== undefined) continue; // "só os próximos": escolha do Bruno
    const hist = { ...(velho.valoresPagos || {}), ...(it.valoresPagos || {}) };
    if (velho.status === 'confirmado' && Math.abs(Number(velho.valor)) > 0) hist[antigo.periodo] = centavos(Math.abs(velho.valor));
    const meses = Object.keys(hist).sort().slice(-6);
    if (!meses.length) continue;
    it.valoresPagos = Object.fromEntries(meses.map(k => [k, hist[k]]));
    const ult = meses.slice(-3).map(k => hist[k]);
    it.valorBaseFuturo = centavos(ult.reduce((s, v) => s + v, 0) / ult.length);
    mudou = true;
  }
  return mudou ? d : novo;
}

// v13.1: a fatura do mês que fechou guarda quanto dela era parcela e assinatura. Sem isso a projeção tinha de adivinhar
// pelas parcelas de hoje (faturasFechadas, motor.js). antigo = o caixa do mês que fechou; novo = o do mês que abriu.
export function guardarComposicao(antigo, novo) {
  const it = antigo?.periodo && novo?.periodo > antigo.periodo && cartaoDo(antigo);
  if (!it) return novo;
  const nome = MESES[Number(antigo.periodo.slice(5)) - 1];
  const i = (novo.historicoItau || []).findLastIndex(h => String(h.mes || '').toLowerCase().startsWith(nome));
  if (i < 0 || novo.historicoItau[i].composicao || i < novo.historicoItau.length - 2) return novo;
  const { parcelas, agendado } = faturaCartao(antigo), d = structuredClone(novo);
  d.historicoItau[i].composicao = { parcelas: centavos(parcelas), agendado: centavos(agendado) };
  return d;
}

// v13.1: o que o Bruno pagou ou recebeu no mês novo antes do fechamento (`feitoEm`) entra no mês que abriu como confirmado e
// sai da lista de futuros. O Claude deve fazer isso no fechamento; se esquecer, o dinheiro sumiria do caixa sem ninguém ver.
export function levarFeitos(antigo, novo) {
  if (!antigo?.periodo || !(novo?.periodo > antigo.periodo)) return novo;
  const d = structuredClone(novo), mes = d.periodo, igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  let mudou = false;
  const levar = (futuros, campo, destino, item) => {
    for (const f of (antigo[futuros] || []).filter(x => x.feitoEm && x[campo] === mes)) {
      const ja = (d[destino] || []).find(x => Math.abs(Math.abs(x.valor) - f.valor) < 0.005 && (norm(x.descricao) === norm(f.descricao) || x.dia === f.dia));
      const novoId = ja?.id || `${destino === 'receitas' ? 'rec' : 'var'}-feito-${mes}-${(d[destino] || []).length}`;
      if (!ja) (d[destino] ||= []).push({ id: novoId, descricao: f.descricao, categoria: f.categoria, valor: f.valor, dia: f.dia, status: 'confirmado', ...item(f), origem: 'app' });
      else if (ja.status !== 'confirmado') ja.status = 'confirmado';
      const { feitoEm, ...resto } = f, falta = f.ultimaParcela > mes; // parcelado: a 1ª entrou no mês, as outras continuam
      const n = Number(String(f.atual || '').split('/')[1]) || 1;
      d[futuros] = (d[futuros] || []).filter(x => !igual(x, f));
      if (falta && !d[futuros].some(x => x.idCaixa === novoId || (x.descricao === f.descricao && x.valor === f.valor && x.ultimaParcela === f.ultimaParcela))) d[futuros].push({ ...resto, atual: `2/${n}`, primeiraParcela: somaMeses(mes, 1), idCaixa: novoId });
      mudou = true;
    }
  };
  levar('entradasFuturasApp', 'mes', 'receitas', () => ({}));
  levar('parcelamentosExternos', 'primeiraParcela', 'despesasVariaveis', f => (f.metodo ? { metodo: f.metodo } : {}));
  return mudou ? d : novo;
}

// ---------- v9.5: parcelamentos do agente e compras da fatura do Itaú, editáveis ----------
// Parcelamento: { item: "Loja — parcela R$169,90", atual: "18/21", ultimaParcela, saiDaFaturaA_partir_de }. A parcela deste
// mês é um item da fatura como os outros (v14.3; antes o app dizia que ela "já veio do Itaú" e a fatura não acompanhava).
const brlParcela = v => `R$${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
function achaParcelamento(d, indice, itemAntes) {
  const it = (d.despesasVariaveis || []).find(x => x.id === 'var-itau');
  const p = it?.parcelamentos?.[indice];
  if (!p || (itemAntes && p.item !== itemAntes)) throw new Error('Esse parcelamento não está mais no painel — busque a atualização.');
  return { it, p };
}
// alcance do valor: 'todos' = esta parcela e as próximas; 'mes' = só a desta fatura; 'proximos' = só as próximas; 'nome' = não mudou
export function editarParcelamento(dados, { indice, itemAntes, loja, valor, atual, total, cat, dataCompra, alcance = 'todos' }, hoje) {
  const d = structuredClone(dados);
  validar(d, hoje, { cartao: true });
  const { it, p } = achaParcelamento(d, indice, itemAntes);
  const compra = compraDaParcela(it, p), nesta = compra ? compra.valor : valorNoMes(p, d.periodo), sempre = valorParcela(p);
  const nome = String(loja || '').trim();
  if (!nome) throw new Error('Escreva o nome da compra.');
  conferirValor(valor);
  const n = Math.round(Number(atual)), t = Math.round(Number(total));
  if (!(t >= 1 && t <= 99 && n >= 1 && n <= t)) throw new Error('A parcela de agora vai de 1 até o total de parcelas.');
  const antes = `${p.item} (${p.atual})`;
  // v9.30 (pedido do Bruno): a data da compra — fica no campo (com o ano) e no texto, no jeito do agente "(compra dd/mm, Nx)"
  let nomeFinal = nome;
  if (dataCompra) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dataCompra) || Number.isNaN(Date.parse(dataCompra))) throw new Error('Confira a data da compra (dia/mês/ano).');
    if (dataCompra > hoje) throw new Error('A data da compra não pode ser depois de hoje.');
    p.dataCompra = dataCompra;
    nomeFinal = `${nome.replace(/\s*\(compra[^)]*\)/i, '').trim()} (compra ${ddmm(dataCompra)}, ${t}x)`;
  }
  if (compra) nomeFinal = `${nomeFinal.replace(/\s*\(compra[^)]*\)/i, '').trim()} (compra ${ddmm(dataCompra || compra.data)}, ${t}x)`; // o texto liga a parcela à compra
  p.item = `${nomeFinal} — parcela ${brlParcela(['nome', 'mes'].includes(alcance) ? sempre : centavos(valor))}`;
  p.atual = `${n}/${t}`;
  p.ultimaParcela = somaMeses(d.periodo, t - n);
  p.saiDaFaturaA_partir_de = somaMeses(d.periodo, t - n + 1);
  if (cat) p.cat = cat;
  p.editadoApp = hoje;
  const agora = ['nome', 'proximos'].includes(alcance) ? nesta : centavos(valor);
  if (compra && n === 1) Object.assign(compra, { descricao: nomeFinal.replace(/ \(compra.*$/, ''), valor: agora, parcelas: `1/${t} de ${brl(centavos(agora + (t - 1) * valorParcela(p)))}`, ...(cat ? { cat } : {}), ...(dataCompra ? { data: dataCompra } : {}) });
  else {
    if (compra) it.lancamentosApp = it.lancamentosApp.filter(r => r !== compra); // já não é a 1ª: quem conta agora é a parcela
    delete p.valor; // o valor mora no texto, que é o que a projeção lê
    guardarValorNoMes(p, d.periodo, agora);
  }
  refazerFatura(d, restoDaFatura(dados));
  return registrar(d, hoje, `Parcelamento editado: ${antes} → ${p.item} (${p.atual})${{ mes: `, só nesta fatura ${brl(valor)}`, proximos: ', a partir da próxima fatura' }[alcance] || ''}.`);
}
// v12.1 (ideia de 14/12): antecipei no app do Itaú — as parcelas depois desta fatura saem das próximas e o valor pago
// (já com o desconto do banco) entra de uma vez na fatura aberta, ou na seguinte se ela já fechou. Entra como parcela
// (composicao.parcelas), não como gasto do dia a dia: não muda o ritmo do cartão.
export function anteciparParcelamento(dados, { indice, itemAntes, valor, proximaFatura = false }, hoje) {
  const d = structuredClone(dados);
  validar(d, hoje, { cartao: true, proximoMes: true });
  conferirValor(valor);
  const { it, p } = achaParcelamento(d, indice, itemAntes);
  const [k, n] = String(p.atual || '').split('/').map(Number);
  if (!(n > k) || !p.ultimaParcela || p.ultimaParcela <= d.periodo) throw new Error('Esse parcelamento já termina nesta fatura: não há parcela para antecipar.');
  const restam = n - k;
  const loja = String(p.item || '').split(/ \(| — /)[0].trim();
  const cat = p.cat || 'Outros';
  p.atual = `${k}/${k}`;
  p.ultimaParcela = d.periodo;
  p.saiDaFaturaA_partir_de = somaMeses(d.periodo, 1);
  p.antecipadoApp = { em: hoje, parcelas: restam, de: n, valor: centavos(valor) };
  const texto = `${loja}: ${restam} parcela${restam > 1 ? 's' : ''} antecipada${restam > 1 ? 's' : ''} (${k + 1} a ${n} de ${n}) por ${brl(valor)}`;
  if (proximaFatura) {
    const ciclo = somaMeses(d.periodo, 1);
    const fpc = d.faturaProximoCiclo;
    if (!fpc || !fpc.ciclo || fpc.ciclo < ciclo) d.faturaProximoCiclo = { ciclo, comprasNovas: [] };
    (d.faturaProximoCiclo.comprasNovas ||= []).push({ data: hoje, descricao: `Antecipação ${loja}`, valor: centavos(valor), cat, origem: 'app' });
    const [a, m] = ciclo.split('-').map(Number);
    return registrar(d, hoje, `Cartão → fatura de ${MESES[m - 1]}/${a}: ${texto}.`);
  }
  (it.lancamentosApp ||= []).push({ data: hoje, descricao: `Antecipação ${loja}`, valor: centavos(valor), cat, origem: 'app', antecipacao: true });
  refazerFatura(d, restoDaFatura(dados));
  return registrar(d, hoje, `Cartão: ${texto}, nesta fatura.`);
}

// alcance: 'proximos' = quitei, a parcela desta fatura fica; 'todos' = não existe, sai desta fatura também
export function excluirParcelamento(dados, { indice, itemAntes, alcance = 'proximos' }, hoje) {
  const d = structuredClone(dados);
  validar(d, hoje, { cartao: true });
  const { it, p } = achaParcelamento(d, indice, itemAntes), compra = compraDaParcela(it, p), antes = `${p.item} (${p.atual})`;
  if (alcance === 'proximos' && !compra && !(p.saiDaFaturaA_partir_de <= d.periodo)) { // fica como a última parcela
    const k = Number(String(p.atual || '').split('/')[0]) || 1;
    Object.assign(p, { atual: `${k}/${k}`, ultimaParcela: d.periodo, saiDaFaturaA_partir_de: somaMeses(d.periodo, 1), editadoApp: hoje });
  } else it.parcelamentos.splice(indice, 1);
  if (alcance === 'todos' && compra) it.lancamentosApp = it.lancamentosApp.filter(r => r !== compra);
  refazerFatura(d, restoDaFatura(dados));
  return registrar(d, hoje, `Parcelamento ${alcance === 'todos' ? 'retirado desta fatura e das próximas (não existe)' : 'retirado das próximas faturas (quitado)'}: ${antes}.`);
}
// var-itau.compras = o detalhe que o Claude leu da fatura do Itaú; o total não muda, porque é o do banco (só o detalhe, e a
// categoria, se for outra)
function achaCompraFatura(d, indice, lojaAntes) {
  const it = (d.despesasVariaveis || []).find(x => x.id === 'var-itau');
  const c = it?.compras?.[indice];
  if (!c || (lojaAntes && (c.loja || c.descricao) !== lojaAntes)) throw new Error('Essa compra não está mais no painel — busque a atualização.');
  return { it, c };
}
export function editarCompraFatura(dados, { indice, lojaAntes, loja, valor, cat, data }, hoje) {
  const d = structuredClone(dados);
  validar(d, hoje, { cartao: true });
  const { c } = achaCompraFatura(d, indice, lojaAntes);
  const nome = String(loja || '').trim();
  if (!nome) throw new Error('Escreva o nome da compra.');
  conferirValor(valor);
  const antes = `${c.loja || c.descricao} ${brl(c.valor)}`;
  Object.assign(c, { loja: nome, valor: centavos(valor), ...(cat ? { cat } : {}), ...(data ? { data } : {}), editadoApp: hoje });
  refazerFatura(d);
  return registrar(d, hoje, `Compra da fatura corrigida: ${antes} → ${nome} ${brl(valor)}${cat ? ` (${cat})` : ''}.`);
}
export function excluirCompraFatura(dados, { indice, lojaAntes }, hoje) {
  const d = structuredClone(dados);
  validar(d, hoje, { cartao: true });
  const { it, c } = achaCompraFatura(d, indice, lojaAntes);
  it.compras.splice(indice, 1);
  refazerFatura(d);
  return registrar(d, hoje, `Compra tirada do detalhe da fatura: ${c.loja || c.descricao} ${brl(c.valor)} (o total da categoria não muda).`);
}

// v9.8.4 (controle total): tirar uma entrada agendada para um mês que vem
export function excluirEntradaFutura(dados, { id }, hoje) {
  const d = structuredClone(dados);
  validar(d, hoje);
  const e = (d.entradasFuturasApp || []).find(x => x.id === id);
  if (!e) throw new Error('Essa entrada não está mais no painel — busque a atualização.');
  if (e.faturaDe) throw new Error(`Ela vem das compras do cartão marcadas como ${e.quemPaga}: tire a marca na compra e a entrada some.`);
  d.entradasFuturasApp = d.entradasFuturasApp.filter(x => x !== e);
  return registrar(d, hoje, `Entrada agendada tirada: ${e.descricao} (${e.mes}).`);
}

// v9.8.4 (controle total): corrigir um mês já fechado (histórico). O saldo é refeito (receitas − fixas − variáveis) e o
// "saldo só do salário" anda junto; o motor do painel usa esses números nas médias e no histórico.
export function editarMesFechado(dados, { periodo, receitaTotal, fixasTotal, variaveisTotal, itau, notas }, hoje) {
  const d = structuredClone(dados);
  validar(d, hoje);
  const m = (d.mesesFechados || []).find(x => x.periodo === periodo);
  if (!m) throw new Error('Esse mês não está no histórico.');
  const r = (m.resultado ||= {});
  const mud = [];
  const num = (v, nome, atual, aplicar) => {
    if (v === undefined || v === null || v === '') return;
    if (!Number.isFinite(v) || v < 0) throw new Error(`Confira o valor de ${nome}.`);
    if (Math.abs(v - (atual || 0)) > 0.004) { mud.push(`${nome} ${brl(atual || 0)} → ${brl(v)}`); aplicar(centavos(v)); }
  };
  num(receitaTotal, 'receitas', r.receitaTotal, v => { r.receitaTotal = v; });
  num(fixasTotal, 'contas fixas', r.fixasTotal, v => { r.fixasTotal = v; });
  num(variaveisTotal, 'variáveis', r.variaveisTotal, v => { r.variaveisTotal = v; });
  num(itau, 'fatura do Itaú', m.itau, v => { m.itau = v; });
  if (notas !== undefined && String(notas).trim() !== String(m.notas || '').trim()) { m.notas = String(notas).trim(); mud.push('anotação'); }
  if (!mud.length) throw new Error('Nada mudou.');
  const saldo = centavos((r.receitaTotal || 0) - (r.fixasTotal || 0) - (r.variaveisTotal || 0));
  if (Number.isFinite(r.saldo) && Number.isFinite(r.saldoSalario)) r.saldoSalario = centavos(r.saldoSalario + (saldo - r.saldo));
  r.saldo = saldo;
  m.editadoApp = hoje;
  return registrar(d, hoje, `Mês fechado ${m.periodoLabel || periodo} corrigido: ${mud.join(', ')} (saldo ${brl(saldo)}).`);
}
