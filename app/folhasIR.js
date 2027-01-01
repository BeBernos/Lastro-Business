// v15.7 — as folhas do Imposto de Renda (a conta está em ir.js, a tela em telaIR.js): as que gravam e a ficha para copiar. A casca das que
// gravam é a do imóvel (folhaDe). O que precisa do app.js chega por configurarIR, chamado uma vez por ele.
import { abrirFolha, aviso, brlTexto, confirmar, esc, fecharFolha } from './ui.js';
import { hojeBrasil } from './lancamentos.js';
import { linhaCv, listaCv } from './carvao.js';
import { folhaDe, lancar } from './folhasImovel.js';
import { maisMeses } from './imovel.js';
import { FICHAS_RENDA, INFORME, PAGAMENTOS, PARENTESCO, TIPOS_RENDA, TIPOS_VENDA, contaDoIR, fichasDoIR, salvarIR } from './ir.js';
import { anoNaTela, estadoIR, toqueIR } from './telaIR.js';
import { TIPO_XLSX, gerarXlsx } from './xlsx.js';

let podeLancar, estado, irDaFolha, renderizarApp;
export function configurarIR(app) { ({ podeLancar, estado, irDaFolha, renderizarApp } = app); }

const conta = () => contaDoIR(estado.dados, estado.cart.dados, anoNaTela(hojeBrasil()), hojeBrasil());
const gravar = (novo, rotulo) => [d => salvarIR(d, novo, `${rotulo}.`, hojeBrasil()), rotulo];
const tirar = (lista, x, nome) => (x.id ? { nome, alterar: d => salvarIR(d, { [lista]: [{ id: x.id, tirar: true }] }, `${nome} saiu.`, hojeBrasil()) } : null);
const sem = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && v !== '' && v !== false));
const opcoes = (de, ordem = Object.keys(de)) => ordem.map(k => [k, Array.isArray(de[k]) ? de[k][0] : de[k]]);
const novoId = k => `${k}-${Date.now()}`;
const exige = (v, campos) => { for (const [k, nome] of campos) if (v[k] == null) throw new Error(`Falta ${nome}.`); };

const FOLHAS = {
  holerite(ir, id, mes) {
    const x = (ir.holerites || []).find(h => h.id === id) || {}, hoje = hojeBrasil();
    folhaDe(x.id ? 'Holerite' : 'Registrar holerite', [['', [['tipo', 'O que é', opcoes(TIPOS_RENDA, ['mensal', 'ferias', '13', 'ppr']), x.tipo || 'mensal'], ['mes', 'Mês em que o dinheiro caiu', 'mes', x.mes || mes || hoje.slice(0, 7)],
      ['bruto', 'Total de vencimentos (R$)', 'valor', x.bruto, 'antes dos descontos'], ['inss', 'INSS (R$)', 'valor', x.inss], ['irrf', 'Imposto de renda (R$)', 'valor', x.irrf, 'IRRF, no holerite']]]], v => {
      exige(v, [['mes', 'o mês'], ['bruto', 'o total de vencimentos']]);
      const repetido = (ir.holerites || []).find(h => h.id !== x.id && h.mes === v.mes && h.tipo === v.tipo && ['mensal', 'ppr'].includes(v.tipo));
      if (repetido) throw new Error(`Já existe um de ${v.mes.split('-').reverse().join('/')}: toque nele para mudar.`);
      return gravar({ holerites: [{ id: x.id || novoId('ho'), mes: v.mes, tipo: v.tipo, bruto: v.bruto, inss: v.inss || 0, irrf: v.irrf || 0 }] }, `${TIPOS_RENDA[v.tipo]} de ${v.mes.split('-').reverse().join('/')}: ${brlTexto(v.bruto)}`);
    }, { tirar: tirar('holerites', x, 'o holerite'), texto: 'Na PPR e no 13º, o valor inteiro do ano e os descontos dele.' });
  },
  pagamento(ir, id) {
    const x = (ir.pagamentos || []).find(p => p.id === id) || {}, ult = x.id ? x : (ir.pagamentos || []).at(-1) || {}, pessoas = [['', 'Titular'], ...(ir.dependentes || []).map(d => [d.id, d.nome])];
    folhaDe(x.id ? 'Pagamento' : 'Registrar pagamento', [['', [['codigo', 'O que foi', opcoes(PAGAMENTOS, ['21', '12', '10', '11', '13', '14', '09', '26', '01', '36', '70', '72', '99']), String(ult.codigo || '21')], ['nome', 'Quem recebeu', 'texto', ult.nome, 'como está no recibo'], ['doc', 'CPF ou CNPJ de quem recebeu', 'texto', ult.doc],
      ['quem', 'Quem usou', pessoas, ult.quem || ''], ['valor', 'Valor pago (R$)', 'valor', x.valor], ['reembolso', 'O plano devolveu (R$)', 'valor', x.reembolso, 'se devolveu'], ['data', 'Data', 'dia', x.data || hojeBrasil()],
      ...(x.id ? [] : [['vezes', 'Repetir por quantos meses', 'inteiro', '', 'para o mesmo valor em meses seguidos']]), ['comprovante', 'Tenho o recibo ou a nota', 'marca', x.comprovante]]]], v => {
      exige(v, [['valor', 'o valor'], ['data', 'a data']]);
      const vezes = Math.min(12, v.vezes || 1), base = sem({ codigo: v.codigo, nome: v.nome, doc: v.doc, quem: v.quem, valor: v.valor, reembolso: v.reembolso, comprovante: v.comprovante }), dia = v.data.slice(8), id0 = x.id || novoId('pg');
      const itens = Array.from({ length: vezes }, (_, i) => { const m = maisMeses(v.data.slice(0, 7), i), fim = new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5)), 0)).getUTCDate(); return { id: i ? `${id0}-${i}` : id0, ...base, data: `${m}-${String(Math.min(Number(dia), fim)).padStart(2, '0')}` }; });
      if (itens.at(-1).data > hojeBrasil()) throw new Error('Só entra aqui o que já foi pago: confira a data.');
      return gravar({ pagamentos: itens }, `${v.nome || PAGAMENTOS[v.codigo][0]}: ${brlTexto(v.valor)}${vezes > 1 ? `, ${vezes} meses` : ''}`);
    }, { tirar: tirar('pagamentos', x, 'o pagamento') });
  },
  dependente(ir, id) {
    const x = (ir.dependentes || []).find(d => d.id === id) || {};
    folhaDe(x.id ? x.nome : 'Novo dependente', [['', [['nome', 'Nome', 'texto', x.nome], ['codigo', 'Parentesco', opcoes(PARENTESCO, ['21', '22', '11', '31', '99']), String(x.codigo || '21')], ['nascimento', 'Nascimento', 'dia', x.nascimento]]]], v => {
      exige(v, [['nome', 'o nome']]);
      return gravar({ dependentes: [{ id: x.id || novoId('dp'), ...sem({ nome: v.nome, codigo: v.codigo, nascimento: v.nascimento }) }] }, `Dependente: ${v.nome}`);
    }, { tirar: tirar('dependentes', x, x.nome), texto: 'Cada dependente desconta R$ 2.275,08 da renda, na completa. A renda dele entra junto na declaração.' });
  },
  informe(ir) {
    const ano = anoNaTela(hojeBrasil()), i = ir.informes?.[ano] || {}, e = ir.empresa || {};
    folhaDe(`Informe de ${ano}`, [['Empresa', [['nome', 'Nome', 'texto', e.nome], ['cnpj', 'CNPJ', 'texto', e.cnpj]]], ['Os números do informe', Object.entries(INFORME).map(([k, nome]) => [k, `${nome} (R$)`, 'valor', i[k]])]],
      v => gravar({ empresa: { nome: v.nome, cnpj: v.cnpj }, informes: { [ano]: Object.fromEntries(Object.keys(INFORME).map(k => [k, v[k]])) } }, `Informe de ${ano} da empresa`),
      { texto: 'Em branco, vale a soma dos holerites. O informe é o documento oficial: a Receita já tem esses números.' });
  },
  bem(ir, id) {
    const ano = anoNaTela(hojeBrasil()), b = conta().bens.find(y => y.id === id) || {}, x = (ir.bens || []).find(y => y.id === id) || {}, novo = id === 'novo';
    folhaDe(novo ? 'Novo bem' : b.nome || x.nome || 'Bem', [['', [...(novo || b.manual ? [['nome', 'Nome', 'texto', x.nome, 'ex.: conta no banco, carro']] : []), ['grupo', 'Grupo', 'texto', x.grupo || b.grupo, '2 números, como no programa'], ['codigo', 'Código', 'texto', x.codigo || b.codigo], ['cnpj', 'CNPJ do banco, fundo ou empresa', 'texto', x.cnpj], ['texto', 'Discriminação', 'texto', x.texto, 'em branco, o app escreve']]],
      ['O valor da declaração ou do informe', [['antes', `Em 31/12/${ano - 1} (R$)`, 'valor', x.valores?.[ano - 1], b.antes != null && x.valores?.[ano - 1] == null ? `o app tem ${brlTexto(b.antes)}` : ''], ['agora', `Em 31/12/${ano} (R$)`, 'valor', x.valores?.[ano], b.agora != null && x.valores?.[ano] == null ? `o app tem ${brlTexto(b.agora)}` : ''], ...(novo || b.manual ? [] : [['ignorar', 'Deixar fora da declaração', 'marca', x.ignorar]])]]], v => {
      if (novo) exige(v, [['nome', 'o nome'], ['grupo', 'o grupo'], ['codigo', 'o código']]);
      const valores = sem({ ...x.valores, [ano - 1]: v.antes, [ano]: v.agora });
      return gravar({ bens: [{ id: novo ? novoId('bem') : id, ...sem({ nome: v.nome ?? x.nome, grupo: v.grupo === b.grupo && !x.grupo ? null : v.grupo, codigo: v.codigo === b.codigo && !x.codigo ? null : v.codigo, cnpj: v.cnpj, texto: v.texto, ignorar: v.ignorar }), ...(Object.keys(valores).length ? { valores } : {}) }] }, `${v.nome || b.nome || 'Bem'}: dados da declaração`);
    }, { tirar: x.id ? tirar('bens', x, 'o que você escreveu neste bem') : null });
  },
  rendimento(ir, id) {
    const ano = anoNaTela(hojeBrasil()), salvo = (ir.rendimentos || []).find(r => r.id === id), x = salvo || conta().rendimentos.find(r => r.id === id) || {};
    folhaDe(x.nome || 'Novo rendimento', [['', [['ficha', 'Tipo', opcoes(FICHAS_RENDA, ['isento', 'exclusivo', 'tributavel', 'exterior']), x.ficha || 'isento'], ['nome', 'Quem pagou', 'texto', x.nome, 'banco, fundo ou pessoa'], ['cnpj', 'CPF ou CNPJ', 'texto', x.cnpj], ['codigo', 'Código na ficha', 'texto', x.codigo, 'ex.: 99 para FII, 12 para LCI e LCA, 06 para aplicações'], ['descricao', 'Descrição', 'texto', x.descricao], ['valor', `Total de ${ano} (R$)`, 'valor', x.valor], ['imposto', 'Imposto retido ou pago (R$)', 'valor', x.imposto]]]], v => {
      exige(v, [['nome', 'quem pagou'], ['valor', 'o valor']]);
      return gravar({ rendimentos: [{ id: salvo ? id : novoId('rd'), ano, ...(salvo?.de || (!salvo && x.id) ? { de: salvo?.de || x.id } : {}), ...sem(v) }] }, `${v.nome}: ${brlTexto(v.valor)} em ${ano}`);
    }, { tirar: salvo ? tirar('rendimentos', salvo, 'o rendimento') : null, texto: x.id && !salvo ? 'O app somou isto sozinho. Salvar troca pelo que você escrever, como o total do informe.' : '' });
  },
  venda(ir, id) {
    const salva = (ir.vendas || []).find(v => v.id === id), x = salva || conta().vendas.find(v => v.id === id) || {};
    folhaDe(x.ativo ? `Venda de ${String(x.ativo).toUpperCase()}` : 'Registrar venda', [['', [['tipo', 'O que é', opcoes(TIPOS_VENDA), x.tipo || 'etf'], ['ativo', 'Código na bolsa', 'texto', x.ativo && String(x.ativo).toUpperCase(), 'ex.: IVVB11'], ['data', 'Data da venda', 'dia', x.data || hojeBrasil()], ['valor', 'Recebeu (R$)', 'valor', x.valor, 'já sem as taxas'], ['custo', 'Tinha custado (R$)', 'valor', x.custo, 'cotas vendidas × preço médio'], ['irrf', 'Imposto retido pela corretora (R$)', 'valor', x.irrf, 'na nota de corretagem']]]], v => {
      exige(v, [['ativo', 'o código'], ['data', 'a data'], ['valor', 'quanto recebeu'], ['custo', 'quanto tinha custado']]);
      return gravar({ vendas: [{ id: salva ? id : novoId('vd'), ...(salva?.de || (!salva && x.id) ? { de: salva?.de || x.id } : {}), ...sem(v), custo: v.custo, ativo: v.ativo.toLowerCase() }] }, `Venda de ${v.ativo.toUpperCase()}: ${brlTexto(v.valor)}`);
    }, { tirar: salva ? tirar('vendas', salva, 'a venda') : null });
  },
  darf(ir, mes) {
    const b = conta().bolsa.find(y => y.mes === mes), pago = ir.darfs?.[mes], nome = mes.split('-').reverse().join('/');
    folhaDe(`Guia de ${nome}`, [['', [['pago', 'Paguei em', 'dia', pago || hojeBrasil()]]]], v => gravar({ darfs: { [mes]: v.pago } }, v.pago ? `Guia de ${nome} paga` : `Guia de ${nome} em aberto`),
      { texto: `DARF código 6015${b ? `, ${brlTexto(b.darf)}, vence em ${b.vence.split('-').reverse().join('/')}` : ''}. Gere no Sicalc, no site da Receita: se passou do prazo, ele soma a multa e os juros.`, tirar: pago ? { nome: 'a data do pagamento', alterar: d => salvarIR(d, { darfs: { [mes]: null } }, `guia de ${nome} em aberto.`, hojeBrasil()) } : null });
  },
};

// ---------- copiar ----------
const copiar = async (texto, oque) => { try { await navigator.clipboard.writeText(texto); aviso(`Copiado: ${oque}`, { tom: 'ok' }); } catch { aviso('Não deu para copiar.', { erro: true }); } };
function abrirFicha(id) {
  const f = fichasDoIR(conta(), estado.dados).find(x => x.id === id);
  if (!f) return;
  const gh = !!estado.github, folha = abrirFolha(`<h2>${esc(f.titulo)}</h2><p class="meta">Toque num campo para copiar.</p>${f.itens.map((i, n) => `<h3 class="grupo-cv">${esc(i.titulo)}</h3>${i.estimado ? '<p class="cv-nota">Valor de mercado, só estimativa: troque pelo do informe do banco.</p>' : ''}${listaCv(i.campos.map(([nome, v], k) => linhaCv({ titulo: nome, sub: v.length > 24 ? esc(v) : '', valor: v.length > 24 ? '' : `<span class="rg-v">${esc(v)}</span>`, attr: `data-campo="${n}|${k}"` })))}${gh && i.mudar ? `<button type="button" class="link-cv" ${toqueIR(i.mudar)}>Mudar</button>` : ''}`).join('')}`);
  folha.querySelectorAll('[data-campo]').forEach(b => { b.onclick = () => { const [n, k] = b.dataset.campo.split('|'), [nome, v] = f.itens[n].campos[k]; copiar(v, nome); }; });
  folha.querySelectorAll('[data-imposto]').forEach(b => { b.onclick = () => abrirImposto(b.dataset.imposto); });
  folha.querySelectorAll('[data-ir-aba]').forEach(b => { b.onclick = () => irDaFolha(b.dataset.irAba); });
}
// Compartilhar (Android) ou baixar um arquivo
async function compartilharArquivo(nome, texto, tipo) {
  const arquivo = new File([texto], nome, { type: tipo });
  if (navigator.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], title: nome });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  const el = document.createElement('a');
  el.href = URL.createObjectURL(arquivo);
  el.download = nome;
  el.click();
  setTimeout(() => URL.revokeObjectURL(el.href), 5000);
  aviso({ titulo: 'Arquivo baixado', detalhe: nome }, { tom: 'ok' });
}

const planilha = () => {
  const ano = anoNaTela(hojeBrasil()), t = (titulo, largura) => ({ titulo, tipo: 'texto', largura });
  return compartilharArquivo(`lastro_imposto_de_renda_${ano}.xlsx`, gerarXlsx(fichasDoIR(conta(), estado.dados).map(f => ({ nome: f.titulo, colunas: [t('Item', 30), t('Campo', 34), t('Valor', 60)], linhas: f.itens.flatMap(i => i.campos.map(([c, v]) => [i.titulo, c, v])) }))), TIPO_XLSX);
};
export const verAnoIR = ano => { estadoIR.ano = Number(ano); renderizarApp('mais', { remendo: true }); };

export async function abrirImposto(qual) {
  if (!estado.dados) return;
  const [folha, id, mes] = qual.split(':');
  if (folha === 'ficha') return abrirFicha(id);
  if (folha === 'planilha') return planilha();
  if (!podeLancar()) return;
  const ir = estado.dados.ir || {};
  if (folha === 'entregue') {
    const ano = anoNaTela(hojeBrasil()), ja = ir.entregues?.[ano];
    if (!ja && !(await confirmar({ titulo: `Entregou a declaração de ${ano}?`, texto: 'O app para de cobrar o que faltava. Dá para desfazer.', sim: 'Entreguei' }))) return;
    fecharFolha();
    return lancar(d => salvarIR(d, { entregues: { [ano]: ja ? null : hojeBrasil() } }, `declaração de ${ano} ${ja ? 'volta a ficar aberta' : 'entregue'}.`, hojeBrasil()), ja ? 'Declaração aberta de novo' : 'Declaração entregue');
  }
  FOLHAS[folha]?.(ir, id, mes);
}
