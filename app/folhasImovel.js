// v15.6 — as folhas que gravam a compra do imóvel (as contas estão em imovel.js, a tela em telaImovel.js). O que precisa do app.js
// chega por configurarImovel, chamado uma vez por ele.
import { abrirFolha, aviso, brlTexto, confirmar, esc, fecharFolha, motivo } from './ui.js';
import { hojeBrasil, lerValor, novoItem } from './lancamentos.js';
import { acharCategoria } from './categorias.js';
import { listaAtivos } from './investimentos.js';
import { TIPOS_PAGAMENTO, contaDaCompra, fundoDoImovel, maisMeses, mudarItemImovel, registrarPagamento, salvarImovel } from './imovel.js';
import { estadoAmortizar, htmlAmortizar } from './telaImovel.js';

let podeLancar, estado, ligarFormLanc, aplicarLancamento;
export function configurarImovel(app) { ({ podeLancar, estado, ligarFormLanc, aplicarLancamento } = app); }

const reais = v => (v ? Number(v).toFixed(2).replace('.', ',') : ''), taxa = v => (v == null ? '' : String(v).replace('.', ','));
// campo: [id, rótulo, tipo, valor, nota]. tipo: valor | taxa | inteiro | mes | dia | texto | marca | [[v, rótulo]…]
const umCampo = ([id, rotulo, tipo, valor, nota = '']) => {
  if (tipo === 'marca') return `<label class="marcar"><input type="checkbox" id="${id}"${valor ? ' checked' : ''}><span>${esc(rotulo)}${nota ? `<small>${esc(nota)}</small>` : ''}</span></label>`;
  const rot = `<label for="${id}">${esc(rotulo)}${nota ? ` <span class="opcional">(${esc(nota)})</span>` : ''}</label>`;
  if (Array.isArray(tipo)) return `${rot}<select class="campo" id="${id}">${tipo.map(([v, t]) => `<option value="${esc(v)}"${v === valor ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  const t = { mes: 'type="month"', dia: `type="date" max="${hojeBrasil()}"`, texto: 'autocomplete="off"', inteiro: 'inputmode="numeric" autocomplete="off"' }[tipo] || 'inputmode="decimal" autocomplete="off"';
  return `${rot}<input class="campo" id="${id}" ${t} value="${esc(tipo === 'valor' ? reais(valor) : tipo === 'taxa' ? taxa(valor) : valor ?? '')}">`;
};
const ler = (folha, campos) => Object.fromEntries(campos.map(([id, rotulo, tipo]) => {
  const el = folha.querySelector(`#${id}`), v = el.value.trim();
  if (tipo === 'marca') return [id, el.checked];
  if (!v) return [id, null];
  if (['valor', 'taxa', 'inteiro'].includes(tipo)) {
    const n = tipo === 'valor' ? lerValor(v) : Number(v.replace('%', '').replace(',', '.'));
    if (!Number.isFinite(n) || n < 0 || (tipo === 'inteiro' && !Number.isInteger(n))) throw new Error(`Confira o campo "${rotulo}".`);
    return [id, n];
  }
  return [id, v];
}));
// titulo, blocos de campos [[rótulo do grupo, campos]], gravar(valores lidos, folha) → [alterar, rótulo]; tirar: o item que dá para excluir
// (do imóvel: { lista, item, nome }; de outro lugar: { nome, alterar }). O Imposto de Renda usa a mesma (folhasIR.js).
export function folhaDe(titulo, grupos, gravar, { extra = '', tirar = null, texto = '' } = {}) {
  const todos = grupos.flatMap(([, c]) => c);
  const folha = abrirFolha(`<h2>${esc(titulo)}</h2>${texto ? `<p class="meta">${esc(texto)}</p>` : ''}<form id="formLanc">
    ${grupos.map(([g, c]) => `${g ? `<p class="rotulo espaco">${esc(g)}</p>` : ''}${c.map(umCampo).join('')}`).join('')}${extra}
    <p class="erro" id="lErro"></p><button class="btn prim" id="lOk">Salvar</button>${tirar ? '<button type="button" class="btn perigo" id="iTirar">Excluir</button>' : ''}</form>`);
  ligarFormLanc(folha, () => { const r = gravar(ler(folha, todos), folha); return [...r, () => fecharFolha()]; }, { fechado: () => false });
  folha.querySelector('#iTirar')?.addEventListener('click', async () => {
    if (!(await confirmar({ titulo: `Excluir ${tirar.nome}?`, texto: 'Dá para desfazer.', sim: 'Excluir', perigo: true }))) return;
    lancar(tirar.alterar || (d => mudarItemImovel(d, tirar.lista, tirar.item, { tirar: true }, `${d.imovel?.nome || 'Imóvel'}: ${tirar.nome} saiu.`, hojeBrasil())), `Excluído: ${tirar.nome}`);
  });
  return folha;
}
export const lancar = (alterar, rotulo) => aplicarLancamento(alterar, rotulo).catch(e => aviso(motivo(e), { erro: true, fixo: true }));
const salvar = (campos, rotulo) => [d => salvarImovel(d, campos, `${campos.nome || d.imovel?.nome || 'Imóvel'}: ${rotulo}.`, hojeBrasil()), rotulo.replace(/^./, c => c.toUpperCase())];
const SISTEMAS = [['sac', 'SAC (a parcela cai)'], ['price', 'Price (parcela igual)']];
const marcas = (titulo, nome, itens, ligados) => (itens.length ? `<p class="rotulo espaco">${esc(titulo)}</p><div class="meta-ativos">${itens.map(([v, t, s]) => `<label class="marcar"><input type="checkbox" name="${nome}" value="${esc(v)}"${ligados?.includes(v) ? ' checked' : ''}><span>${esc(t)}<small>${esc(s)}</small></span></label>`).join('')}</div>` : '');
const marcados = (folha, nome) => [...folha.querySelectorAll(`input[name="${nome}"]:checked`)].map(i => i.value);

const FOLHAS = {
  compra(im) {
    folhaDe(im.preco ? 'A compra' : 'Comprar um imóvel', [
      ['', [['nome', 'Nome', 'texto', im.nome, 'como você chama'], ['tipo', 'Tipo', [['Apartamento', 'Apartamento'], ['Casa', 'Casa'], ['Terreno', 'Terreno'], ['Imóvel', 'Outro']], im.tipo || 'Apartamento'], ['preco', 'Preço no contrato (R$)', 'valor', im.preco], ['compradoEm', 'Data do contrato', 'dia', im.compradoEm]]],
      ['O que ainda deve à construtora ou ao vendedor', [['saldo', 'Saldo devedor (R$)', 'valor', im.saldo?.valor, 'do extrato dela'], ['saldoEm', 'Saldo de que dia', 'dia', im.saldo?.em || hojeBrasil()], ['certo', 'Este é o valor do extrato', 'marca', im.saldo ? !im.saldo.estimado : true, 'desmarque se for uma estimativa'],
        ['indice', 'Índice de correção', 'texto', im.indice?.nome, 'ex.: INCC'], ['aoAno', 'Quanto ele sobe por ano (%)', 'taxa', im.indice?.aoAno], ['mensal', 'Parcela por mês até as chaves (R$)', 'valor', im.parcelaObra?.valor], ['mensalAte', 'Última parcela', 'mes', im.parcelaObra?.ate], ['daConta', 'Sai da conta do Lastro', 'marca', im.parcelaObra?.daConta, 'desmarque se outra pessoa paga']]],
      ['Quando', [['chaves', 'Mês das chaves', 'mes', im.chaves], ['mudanca', 'Mês da mudança', 'mes', im.mudanca]]],
    ], v => salvar({ nome: v.nome, tipo: v.tipo, preco: v.preco, compradoEm: v.compradoEm, chaves: v.chaves, mudanca: v.mudanca,
      saldo: v.saldo == null ? null : { valor: v.saldo, em: v.saldoEm || hojeBrasil(), ...(v.certo ? {} : { estimado: true }) },
      indice: v.indice || v.aoAno ? { ...(v.indice ? { nome: v.indice } : {}), ...(v.aoAno ? { aoAno: v.aoAno } : {}) } : null,
      parcelaObra: v.mensal ? { valor: v.mensal, ...(v.mensalAte ? { ate: v.mensalAte } : {}), ...(v.daConta ? { daConta: true } : {}) } : null }, 'dados da compra salvos'));
  },
  dinheiro(im) {
    const ativos = estado.cart.dados ? listaAtivos(estado.cart.dados).filter(a => a.valor || im.fundo?.includes(a.chave)) : [];
    folhaDe('O dinheiro e o mês', [
      ['FGTS e renda', [['fgts', 'Saldo do FGTS (R$)', 'valor', im.fgts?.valor, 'some o do casal, se os dois usarem'], ['fgtsEm', 'Saldo de que dia', 'dia', im.fgts?.em || hojeBrasil()], ['renda', 'Renda bruta por mês (R$)', 'valor', im.renda, 'a do holerite'], ['comprometer', 'Até quanto da renda vai na parcela (%)', 'inteiro', im.comprometer || 30]]],
      ['Morando lá', [['condominio', 'Condomínio por mês (R$)', 'valor', im.condominio], ['iptu', 'IPTU por ano (R$)', 'valor', im.iptu]]],
    ], (v, folha) => salvar({ fgts: v.fgts == null ? null : { valor: v.fgts, em: v.fgtsEm || hojeBrasil() }, renda: v.renda, comprometer: v.comprometer, condominio: v.condominio, iptu: v.iptu, saem: marcados(folha, 'sai'), fundo: marcados(folha, 'fundo') }, 'dinheiro e contas do mês salvos'),
    { extra: marcas('As contas de hoje que param depois da mudança', 'sai', (estado.dados.despesasFixas || []).map(x => [x.id, x.descricao, brlTexto(x.valorBase ?? x.valor)]), im.saem) + marcas('Investimentos guardados para o imóvel', 'fundo', ativos.map(a => [a.chave, a.nome, `${a.rotulo} · ${brlTexto(a.valor)}`]), im.fundo) });
  },
  banco(im, id) {
    const b = (im.bancos || []).find(x => x.id === id) || {};
    folhaDe(b.id ? b.nome : 'Novo banco', [['', [['nome', 'Banco e linha', 'texto', b.nome, 'ex.: Caixa SBPE'], ['taxa', 'Taxa de juros ao ano (%)', 'taxa', b.taxa, 'sem a TR'], ['sistema', 'Sistema', SISTEMAS, b.sistema || 'sac'], ['prazo', 'Prazo em meses', 'inteiro', b.prazo || 420], ['cota', 'Financia até quanto do preço (%)', 'taxa', b.cota || 80], ['maximo', 'Valor máximo da linha (R$)', 'valor', b.maximo, 'se houver'], ['usar', 'Usar este na conta', 'marca', !im.bancos?.length || (!!b.id && (im.banco === b.id || im.bancos.length === 1))]]],
      ['Vale para todos', [['tr', 'TR dos últimos 12 meses (%)', 'taxa', im.tr], ['financiar', 'Financiar no máximo (R$)', 'valor', im.financiar, 'em branco, o que for preciso']]]],
    v => {
      if (!v.nome || v.taxa == null) throw new Error('Escreva o banco e a taxa.');
      const novo = { ...b, id: b.id || `bc-${Date.now()}`, nome: v.nome, taxa: v.taxa, sistema: v.sistema, prazo: v.prazo || 420, cota: v.cota || 80, maximo: v.maximo };
      if (!v.maximo) delete novo.maximo;
      return [d => { const l = d.imovel?.bancos || [], x = l.some(y => y.id === novo.id) ? l.map(y => (y.id === novo.id ? novo : y)) : [...l, novo]; return salvarImovel(d, { bancos: x, tr: v.tr, financiar: v.financiar, ...(v.usar ? { banco: novo.id } : d.imovel?.banco === novo.id ? { banco: null } : {}) }, `${d.imovel?.nome || 'Imóvel'}: ${novo.nome} a ${taxa(novo.taxa)}% ao ano.`, hojeBrasil()); }, `Banco salvo: ${v.nome}`];
    }, { tirar: b.id ? { lista: 'bancos', item: b, nome: b.nome } : null });
  },
  custos(im) {
    const reg = (im.custos || []).find(c => c.id === 'registro'), outros = (im.custos || []).filter(c => c.id !== 'registro'), t = im.itbi || {};
    folhaDe('ITBI e registro', [
      ['ITBI', [['pct', 'Alíquota da cidade (%)', 'taxa', t.pct], ['reduzido', 'Alíquota sobre a parte financiada (%)', 'taxa', t.reduzido, 'se a cidade der desconto'], ['teto', 'Até que valor vale o desconto (R$)', 'valor', t.teto], ['valor', 'Ou o valor da guia (R$)', 'valor', t.valor, 'vale mais que a conta']]],
      ['Cartório', [['registro', 'Registro (R$)', 'valor', reg?.valor]]],
      ['Outro custo', [['nome', 'Nome', 'texto', outros[0]?.nome, 'ex.: avaliação do banco'], ['outro', 'Valor (R$)', 'valor', outros[0]?.valor]]],
    ], v => {
      const itbi = Object.fromEntries(['pct', 'reduzido', 'teto', 'valor'].filter(k => v[k] != null).map(k => [k, v[k]]));
      return salvar({ itbi: Object.keys(itbi).length ? itbi : null, custos: [...(v.registro ? [{ ...reg, id: 'registro', nome: 'Registro', valor: v.registro }] : []), ...(v.nome && v.outro ? [{ ...outros[0], id: outros[0]?.id || 'outro', nome: v.nome, valor: v.outro }] : []), ...outros.slice(1)] }, 'ITBI e registro salvos');
    });
  },
  obra(im, id) {
    const x = (im.obra || []).find(y => y.id === id) || {};
    folhaDe(x.id ? x.nome : 'Item da obra', [['', [['nome', 'O quê', 'texto', x.nome, 'ex.: piso, cozinha'], ['valor', 'Valor (R$)', 'valor', x.valor], ['antes', 'Precisa estar pronto antes de mudar', 'marca', x.id ? x.antes : true], ['mes', 'Mês', 'mes', x.mes, 'para o que fica para depois']]]], v => {
      if (!v.nome || !v.valor) throw new Error('Escreva o nome e o valor.');
      const novo = { ...x, id: x.id || `ob-${Date.now()}`, nome: v.nome, valor: v.valor, antes: v.antes, mes: v.mes };
      if (!v.mes) delete novo.mes;
      return [d => mudarItemImovel(d, 'obra', novo, {}, `${d.imovel?.nome || 'Imóvel'}: obra, ${novo.nome}, ${brlTexto(novo.valor)}.`, hojeBrasil()), `Obra: ${novo.nome}`];
    }, { tirar: x.id ? { lista: 'obra', item: x, nome: x.nome } : null });
  },
  pagamento(im, id) {
    const x = (im.pagamentos || []).find(y => y.id === id) || {};
    folhaDe(x.id ? 'Pagamento' : 'Registrar pagamento', [['', [['tipo', 'O que foi', Object.entries(TIPOS_PAGAMENTO), x.tipo || 'obra'], ['valor', 'Valor (R$)', 'valor', x.valor], ['data', 'Data', 'dia', x.data || hojeBrasil()], ...(x.id ? [] : [['vezes', 'Repetir o mesmo valor por quantos meses', 'inteiro', '', 'para registrar boletos seguidos já pagos']]), ['juros', 'Quanto disto foi juros (R$)', 'valor', x.juros, 'só na parcela do banco'], ['comprovante', 'Tenho o comprovante guardado', 'marca', x.comprovante],
      ['quemPaga', 'Quem pagou, se não foi você', 'texto', x.quemPaga, 'vira doação no Imposto de Renda'], ['nota', 'Observação', 'texto', x.nota], ...(x.id ? [] : [['conta', 'Saiu da conta do Lastro: lançar lá também', 'marca', false, 'só para pagamento deste mês que ainda não está no Mês']])]]], v => {
      if (!v.valor) throw new Error('Escreva o valor.');
      const vezes = v.vezes || 1, p = { ...(x.id ? { id: x.id } : {}), data: v.data, valor: v.valor, tipo: v.tipo, comprovante: v.comprovante, ...(v.juros ? { juros: v.juros } : {}), ...(v.nota ? { nota: v.nota } : {}), ...(v.quemPaga ? { quemPaga: v.quemPaga } : {}) };
      if (v.conta && (vezes > 1 || v.data?.slice(0, 7) !== estado.dados.periodo)) throw new Error('Para lançar na conta, registre um pagamento só, com data deste mês.');
      return [d => { const y = registrarPagamento(d, p, hojeBrasil(), { vezes }); return v.conta ? novoItem(y, { tipo: 'despesa', descricao: `${y.imovel.nome || 'Imóvel'}: ${TIPOS_PAGAMENTO[p.tipo]}`, valor: p.valor, data: p.data, pago: true, categoria: acharCategoria('apartamento')?.nome || 'Home', metodo: 'pix' }, hojeBrasil()) : y; }, `${TIPOS_PAGAMENTO[v.tipo]}: ${brlTexto(v.valor)}${vezes > 1 ? `, ${vezes} meses` : ''}`];
    }, { tirar: x.id ? { lista: 'pagamentos', item: x, nome: `o pagamento de ${brlTexto(x.valor)}` } : null });
  },
  assinar(im) {
    const c = contaDaCompra(im, { hoje: hojeBrasil(), fundo: fundoDoImovel(im, estado.cart.dados) }), f = im.financiamento || {}, b = c.banco || {};
    folhaDe('O contrato com o banco', [['', [['banco', 'Banco', 'texto', f.banco || b.nome], ['valor', 'Valor financiado (R$)', 'valor', f.valor || c.financiar], ['taxa', 'Taxa de juros ao ano (%)', 'taxa', f.taxa ?? b.taxa], ['sistema', 'Sistema', SISTEMAS, f.sistema || b.sistema || 'sac'], ['prazo', 'Prazo em meses', 'inteiro', f.prazo || b.prazo || 420], ['primeira', 'Mês da 1ª parcela', 'mes', f.primeira || (im.chaves ? maisMeses(im.chaves, 1) : '')]]],
      ['Do extrato do banco, quando quiser acertar', [['saldo', 'Saldo devedor (R$)', 'valor', f.saldo?.valor], ['em', 'Saldo de que dia', 'dia', f.saldo?.em || hojeBrasil()]]]], v => {
      if (!v.valor || v.taxa == null || !v.prazo || !v.primeira) throw new Error('Preencha o valor, a taxa, o prazo e o mês da 1ª parcela.');
      return salvar({ financiamento: { banco: v.banco || '', valor: v.valor, taxa: v.taxa, sistema: v.sistema, prazo: v.prazo, primeira: v.primeira, ...(v.saldo != null ? { saldo: { valor: v.saldo, em: v.em || hojeBrasil() } } : {}) } }, 'financiamento assinado');
    }, { texto: 'Daqui em diante o número da tela é quanto falta pagar ao banco.' });
  },
};
export function abrirImovel(qual) {
  if (!podeLancar() || !estado.dados) return;
  const im = estado.dados.imovel || {}, [folha, id] = qual.split(':');
  if (folha === 'projecao') return lancar(d => salvarImovel(d, { naProjecao: d.imovel?.naProjecao ? null : true }, `${d.imovel?.nome || 'Imóvel'}: ${d.imovel?.naProjecao ? 'saiu da' : 'entrou na'} projeção.`, hojeBrasil()), im.naProjecao ? 'Saiu da projeção' : 'Entrou na projeção');
  FOLHAS[folha]?.(im, id);
}

// O "e se amortizar": redesenha só o resultado (o campo em digitação fica)
export function ligarImovel(raiz) {
  raiz.addEventListener('input', e => {
    const k = e.target.dataset?.amortizar, im = estado.dados?.imovel;
    if (!k || !im) return;
    const v = lerValor(e.target.value);
    estadoAmortizar[k] = Number.isFinite(v) && v > 0 ? v : 0;
    const hoje = hojeBrasil();
    raiz.querySelector('[data-amortizar-resultado]').innerHTML = htmlAmortizar(im, contaDaCompra(im, { hoje, fundo: fundoDoImovel(im, estado.cart.dados) }), hoje);
  });
}
