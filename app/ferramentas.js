// Ferramentas do menu (saíram do app.js na v12.3.2): orçamento por categoria, metas, revisão das assinaturas,
// pacote do Imposto de Renda e vários SMS de uma vez (v8.7–v8.8).
// Não importa nada do app.js: o que precisa de lá chega por configurarFerramentas, chamado uma vez pelo app.js.
import { $, abrirFolha, aviso, brlTexto, confirmar, dataCurta, esc, fecharFolha } from './ui.js';
import { definirOrcamentos, excluirMeta, gastoNaCategoria, pacoteIR, registrarAssinaturas, revisarAssinaturas, salvarMeta, sugestaoOrcamento } from './indicadores.js';
import { adivinharCategoria, iconeCategoria, nomeCategoria } from './categorias.js';
import { categoriasCartao, dataQueFecha, definirFechamento, diaQueFecha, hojeBrasil, lancarCartao, lerValor, pareceLancado } from './lancamentos.js';
import { banco } from './banco.js';
import { listaAtivos } from './investimentos.js';
import { TIPO_XLSX, gerarXlsx } from './xlsx.js';
import { decifrar } from './cofre.js';
import { chaveLoja, marcaSms, separarSms } from './sms.js';
import { abrirCategorias } from './telaCategorias.js';

let podeLancar, estado, virgula, ligarFormLanc, aplicarLancamento, IC_ATENCAO, renderizarApp, abrirAssinatura, MESES_LONGOS, consultarRemoto, salvarEnvelope, mostrarPainel, esperarPainel, ultimoDiaDe, mesAnterior;
export function configurarFerramentas(app) {
  ({ podeLancar, estado, virgula, ligarFormLanc, aplicarLancamento, IC_ATENCAO, renderizarApp, abrirAssinatura, MESES_LONGOS, consultarRemoto, salvarEnvelope, mostrarPainel, esperarPainel, ultimoDiaDe, mesAnterior } = app);
}

// ---------- v8.8: orçamento por categoria ----------
// Limites por categoria em cf.orcamentos (contrato novo; o app guarda cópia no aparelho, IDB 'orcamentosCopia').
export function abrirOrcamento() {
  if (!podeLancar()) return;
  const d = estado.dados;
  const atuais = new Map((d.orcamentos || estado.orcamentosCopia || []).map(o => [o.cat, o.limite]));
  // categorias candidatas: as da fatura deste mês + as que já têm limite, das que mais pesam para as que menos
  const fatura = ((d.despesasVariaveis || []).find(x => x.id === 'var-itau')?.categorias || []).slice().sort((a, b) => b.valor - a.valor);
  const cats = [...new Set([...atuais.keys(), ...fatura.map(c => c.cat)])];
  const gastoDe = cat => gastoNaCategoria(d, cat).gasto;
  const folha = abrirFolha(`
    <h2>Orçamento por categoria</h2>
    <p class="meta">Limite por mês. Em branco = sem limite. A sugestão é a média dos meses fechados.</p>
    <form id="formLanc">
      ${cats.map((c, i) => { const sug = sugestaoOrcamento(d, c); return `<div class="valor-linha">
        <label for="orc${i}">${iconeCategoria(c, 'peq')} ${esc(nomeCategoria(c))}<small>este mês ${esc(brlTexto(gastoDe(c)))}${sug ? ` · média ${esc(brlTexto(sug))}` : ''}</small></label>
        <input class="campo" id="orc${i}" data-cat="${esc(c)}" inputmode="decimal" placeholder="${sug ? esc(virgula(String(sug))) : 'sem limite'}" value="${atuais.has(c) ? esc(virgula(atuais.get(c).toFixed(2))) : ''}">
      </div>`; }).join('')}
      <div class="valor-linha"><label for="orcFecha">O cartão fecha no dia<small>compras desse dia em diante vão para a próxima fatura${!d.cartaoFechaDia && diaQueFecha(d) ? ` · pela fatura aberta, dia ${diaQueFecha(d)}` : ''}</small></label>
        <input class="campo" id="orcFecha" inputmode="numeric" placeholder="${diaQueFecha(d) || 'último dia'}" value="${d.cartaoFechaDia || ''}"></div>
      <p class="erro" id="lErro"></p>
      <button class="btn prim" id="lOk">Salvar orçamento</button>
    </form>`);
  ligarFormLanc(folha, () => {
    const lista = [...folha.querySelectorAll('[data-cat]')].map(i => ({ cat: i.dataset.cat, limite: lerValor(i.value) })).filter(o => o.limite > 0);
    const fecha = folha.querySelector('#orcFecha').value.trim();
    return [x => definirFechamento(definirOrcamentos(x, lista), fecha ? Number(fecha) : null), `Orçamento: ${lista.length} ${lista.length === 1 ? 'categoria' : 'categorias'}`, async () => { estado.orcamentosCopia = lista; await banco.gravar('orcamentosCopia', lista); fecharFolha(); }];
  });
}

// ---------- v8.8: metas (na carteira) ----------
export function abrirMeta(id) {
  if (!podeLancar() || !estado.cart.dados) return;
  const metas = estado.cart.dados.metas || estado.metasCopia || [];
  const m = metas.find(x => x.id === id) || { nome: '', alvo: '', prazo: '', ativos: null, guardado: '' };
  const ativos = listaAtivos(estado.cart.dados).filter(a => a.valor);
  const ligados = new Set(m.ativos || []);
  const folha = abrirFolha(`
    <h2>${id === 'nova' ? 'Nova meta' : 'Editar meta'}</h2>
    <form id="formLanc">
      <label for="mNome">Nome</label>
      <input class="campo" id="mNome" value="${esc(m.nome)}" placeholder="Ex.: Reserva de emergência, Japão, apê">
      <label for="lValor">Quanto (R$)</label>
      <input class="campo campo-valor" id="lValor" inputmode="decimal" value="${m.alvo ? esc(virgula(Number(m.alvo).toFixed(2))) : ''}" placeholder="0,00">
      <label for="mPrazo">Até quando <span class="opcional">(opcional)</span></label>
      <input class="campo" id="mPrazo" type="month" value="${esc(m.prazo || '')}">
      <p class="rotulo espaco">O que conta para a meta</p>
      <p class="nota" style="margin:0 0 8px">Marque os investimentos que são desta meta (o progresso acompanha o valor deles). Sem nenhum marcado, use "Já guardado".</p>
      <div class="meta-ativos">${ativos.map(a => `<label class="marcar"><input type="checkbox" value="${esc(a.chave)}"${ligados.has(a.chave) ? ' checked' : ''}><span>${esc(a.nome)}<small>${esc(a.rotulo)} · ${esc(brlTexto(a.valor))}</small></span></label>`).join('')}</div>
      <label for="mGuardado">Já guardado (R$) <span class="opcional">(se não marcou investimentos)</span></label>
      <input class="campo" id="mGuardado" inputmode="decimal" value="${m.guardado ? esc(virgula(Number(m.guardado).toFixed(2))) : ''}" placeholder="0,00">
      <p class="rotulo espaco">O que ela muda na conta <span class="opcional">(opcional)</span></p>
      <p class="nota" style="margin:0 0 8px">Entra na projeção dos próximos 12 meses. Ex.: o apê, com ITBI e mudança no mês das chaves e a parcela dali em diante.</p>
      <label for="mSai">Sai da conta no mês do prazo, fora o que já está guardado (R$)</label>
      <input class="campo" id="mSai" inputmode="decimal" value="${m.saiDaConta ? esc(virgula(Number(m.saiDaConta).toFixed(2))) : ''}" placeholder="0,00">
      <label for="mMensal">A mais por mês, do prazo em diante (R$)</label>
      <input class="campo" id="mMensal" inputmode="decimal" value="${m.mensal ? esc(virgula(Number(m.mensal).toFixed(2))) : ''}" placeholder="0,00">
      <p class="erro" id="lErro"></p>
      <button class="btn prim" id="lOk">Salvar meta</button>
      ${id !== 'nova' ? '<button type="button" class="btn perigo" id="mExcluir">Excluir meta</button>' : ''}
    </form>`);
  ligarFormLanc(folha, () => {
    const meta = {
      id: id === 'nova' ? null : id, nome: folha.querySelector('#mNome').value, alvo: lerValor(folha.querySelector('#lValor').value),
      prazo: folha.querySelector('#mPrazo').value || null, ativos: [...folha.querySelectorAll('.meta-ativos input:checked')].map(i => i.value),
      guardado: lerValor(folha.querySelector('#mGuardado').value) || 0, saiDaConta: lerValor(folha.querySelector('#mSai').value) || 0, mensal: lerValor(folha.querySelector('#mMensal').value) || 0,
    };
    return [(cf, cart) => ({ cf, cart: salvarMeta(cart, meta) }), `Meta: ${meta.nome.trim()} ${brlTexto(meta.alvo)}`, () => fecharFolha()];
  });
  folha.querySelector('#mExcluir')?.addEventListener('click', async () => {
    if (!(await confirmar({ titulo: `Excluir a meta "${m.nome}"?`, sim: 'Excluir', perigo: true, manter: true }))) return abrirMeta(id);
    aplicarLancamento((cf, cart) => ({ cf, cart: excluirMeta(cart, id) }), `Meta excluída: ${m.nome}`).catch(e => aviso(e.message, { erro: true, fixo: true }));
  });
}

// ---------- v8.8: assinaturas — histórico de preço e revisão (guardados neste aparelho) ----------
export async function lerAssinaturas() {
  if (!estado.dados) return;
  const hist = registrarAssinaturas((await banco.ler('assinaturasHist').catch(() => null)) || {}, estado.dados);
  await banco.gravar('assinaturasHist', hist).catch(() => {});
  estado.assinaturas = revisarAssinaturas(estado.dados, hist, (await banco.ler('assinaturasRevisao').catch(() => null)) || {}, hojeBrasil());
}
export function abrirRevisarAssinaturas() {
  const lista = estado.assinaturas || [];
  const folha = abrirFolha(`
    <h2>Revisar assinaturas</h2>
    <p class="meta">${lista.length} cobranças · ${esc(brlTexto(lista.reduce((s, a) => s + a.porAno, 0)))} por ano. Toque em <b>Usamos</b> no que vale a pena; o que ninguém usa, cancele no app da empresa e depois aqui.</p>
    <ul class="rev11">${[...lista].sort((x, y) => (y.dia ?? 0) - (x.dia ?? 0)).map(a => {
      const recente = a.revisada && (Date.parse(hojeBrasil()) - Date.parse(a.revisada)) / 864e5 <= 90;
      return `<li>
      <div class="rev11-topo">${iconeCategoria(a.cat || adivinharCategoria(a.nome) || 'Others', 'peq')}<div class="rev11-txt"><b>${esc(a.nome)}</b>
        <small>${esc(brlTexto(a.valor))} por mês · ${esc(brlTexto(a.porAno))} por ano${a.dia ? ` · dia ${esc(a.dia)}` : ''}</small>
        ${a.subiu ? `<small class="rev11-subiu">${IC_ATENCAO}subiu ${esc(brlTexto(a.subiu.diferenca))} desde ${esc(mesCurtoIR(a.subiu.mes))}</small>` : ''}
        <small>${a.revisada ? `revisada em ${esc(dataCurta(a.revisada))}` : 'nunca revisada'}</small></div></div>
      <div class="rev11-acoes">
        <button type="button" class="rev11-bt${recente ? ' on' : ''}" data-rev-uso="${esc(a.chave)}" aria-pressed="${recente ? 'true' : 'false'}">${recente ? '✓ Usamos' : 'Usamos'}</button>
        ${estado.github ? `<button type="button" class="rev11-bt" data-rev-cancelar="${a.indice}">Mudar ou cancelar</button>` : ''}
      </div>
    </li>`; }).join('')}</ul>`);
  folha.querySelectorAll('[data-rev-uso]').forEach(b => {
    b.onclick = async () => {
      const rev = (await banco.ler('assinaturasRevisao').catch(() => null)) || {};
      rev[b.dataset.revUso] = hojeBrasil();
      await banco.gravar('assinaturasRevisao', rev);
      await lerAssinaturas();
      abrirRevisarAssinaturas();
      if (estado.resumoOk) renderizarApp(estado.aba, { remendo: true });
    };
  });
  folha.querySelectorAll('[data-rev-cancelar]').forEach(b => { b.onclick = () => abrirAssinatura(Number(b.dataset.revCancelar)); });
}

// ---------- v8.8: pacote do Imposto de Renda ----------
export function abrirPacoteIR(ano) {
  if (!estado.cart.dados) return aviso('O pacote do IR usa a carteira: importe o painel da carteira primeiro.', { erro: true });
  const hoje = hojeBrasil();
  const anoPadrao = Number(hoje.slice(5, 7)) <= 5 ? Number(hoje.slice(0, 4)) - 1 : Number(hoje.slice(0, 4)); // de jan a mai, o ano da declaração
  ano ||= anoPadrao;
  const anos = [...new Set(Object.keys(estado.cart.dados.historico_mensal || {}).map(m => Number(m.slice(0, 4))))].sort();
  const p = pacoteIR(estado.cart.dados, ano);
  const texto = [
    `MODO PLANO — Imposto de Renda, ano-calendário ${ano}, pelo Lastro.`, '',
    'Anexei o arquivo com o que o app registrou da carteira no ano. Monte comigo o que entra na declaração (bens e direitos, rendimentos isentos, tributação exclusiva), aponte o que preciso conferir nos informes dos bancos e corretoras, e me diga se há imposto a pagar por algum resgate ou venda.', '',
    `Dividendos e rendimentos recebidos: ${brlTexto(p.totalDiv)} (${Object.keys(p.dividendos).length} ativos).`,
    `Aportes no ano: ${brlTexto(p.aportes)} · resgates: ${brlTexto(p.resgates)}.`,
    p.mesFim ? `Posição de ${mesCurtoIR(p.mesFim)}: ${brlTexto(p.posicaoFim.reduce((s, a) => s + a.valor, 0))}.` : '',
  ].filter(x => x !== null).join('\n');
  const folha = abrirFolha(`
    <h2>Imposto de Renda ${ano}</h2>
    ${anos.length > 1 ? `<div class="cat-rapidas">${anos.map(a => `<button type="button" class="cat-rapida${a === ano ? ' on' : ''}" data-ir-ano="${a}">${a}</button>`).join('')}</div>` : ''}
    <p class="meta">Rascunho com o que o app registrou (${p.meses.length} ${p.meses.length === 1 ? 'mês' : 'meses'} de ${ano}). Os informes dos bancos e corretoras continuam sendo a fonte oficial.</p>
    <ul class="linhas">
      <li><span>Dividendos e rendimentos</span><b>${esc(brlTexto(p.totalDiv))}</b></li>
      ${Object.entries(p.dividendos).sort((a, b) => b[1] - a[1]).map(([t, v]) => `<li class="sub"><span>${esc(t.toUpperCase())}</span><b>${esc(brlTexto(v))}</b></li>`).join('')}
      <li><span>Aportes no ano</span><b>${esc(brlTexto(p.aportes))}</b></li>
      <li><span>Resgates no ano</span><b>${esc(brlTexto(p.resgates))}</b></li>
      ${p.mesFim ? `<li><span>Posição de ${esc(mesCurtoIR(p.mesFim))}</span><b>${esc(brlTexto(p.posicaoFim.reduce((s, a) => s + a.valor, 0)))}</b></li>` : ''}
    </ul>
    <button type="button" class="btn prim" id="irArquivo">Compartilhar a planilha (Excel)</button>
    <button type="button" class="btn" id="irTexto">Copiar o texto para o Claude</button>`);
  folha.querySelectorAll('[data-ir-ano]').forEach(b => { b.onclick = () => abrirPacoteIR(Number(b.dataset.irAno)); });
  folha.querySelector('#irArquivo').onclick = () => compartilharArquivo(p.nome, gerarXlsx(p.abas), TIPO_XLSX);
  folha.querySelector('#irTexto').onclick = async () => {
    try { await navigator.clipboard.writeText(texto); aviso('Texto copiado. Cole numa conversa nova do Projeto, com o arquivo anexado.', { tom: 'ok' }); } catch { aviso('Não deu para copiar.', { erro: true }); }
  };
}
const mesCurtoIR = ym => { const [a, m] = String(ym).split('-'); return `${MESES_LONGOS[Number(m) - 1]}/${a}`; };

// Compartilhar (Android) ou baixar um arquivo de texto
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

// ---------- v8.7: vários SMS de uma vez ----------
// O texto colado (ou compartilhado) com várias mensagens vira uma lista para conferir: cada compra com a categoria
// lembrada da loja; repetidas, já no painel ou fora do ciclo vêm desmarcadas com o motivo. "Lançar" faz um
// aplicarLancamento só (uma publicação, um Desfazer para o lote inteiro).
export async function abrirLote(texto) {
  if (!estado.github) return aviso('Lançar pelo SMS só funciona no celular de quem publica.', { erro: true });
  const remoto = await consultarRemoto();
  if (remoto && estado.envelope && remoto.publicadoEm > estado.envelope.publicadoEm && remoto.kdf?.sal === estado.cofre?.sal && estado.origem !== 'local') {
    await salvarEnvelope(remoto, 'remoto');
    mostrarPainel(await decifrar(remoto, estado.cofre.chave));
  }
  await esperarPainel();
  if (!podeLancar({ cartao: true })) return;
  const hoje = hojeBrasil();
  const d = estado.dados;
  const { lidos, ignorados } = separarSms(texto, hoje);
  if (!lidos.length) return aviso('Não achei nenhum SMS do Itaú nesse texto.', { erro: true });
  const feitos = (await banco.ler('smsLancados')) || [];
  const lojas = (await banco.ler('lojas')) || {};
  const fimDoMes = ultimoDiaDe(d.periodo);
  const piso = d.regras?.pisoGastoPontual || 250;
  const vistas = new Set();
  const linhas = [];
  for (const l of lidos) {
    const marca = await marcaSms(l.texto);
    const ja = feitos.find(x => x.h === marca)?.em;
    const repetida = vistas.has(marca);
    vistas.add(marca);
    const parece = !ja && !repetida && pareceLancado(d, l);
    const fechouEm = estado.fechamentoCartao?.[d.periodo] || (diaQueFecha(d) ? dataQueFecha(d) : null); // v8.11: fechamento real aprendido; v12.8: o dia do cartão
    const proxima = l.data.slice(0, 7) > d.periodo || (fechouEm && l.data >= fechouEm) || (l.data === fimDoMes && (l.hora || '') >= '18:00');
    const cat = lojas[chaveLoja(l.loja)] || '';
    let erro = '';
    try {
      lancarCartao(d, { valor: l.valor, descricao: l.loja || 'Compra', cat: cat || 'Outros', data: l.data, parcelas: l.estorno ? 1 : l.parcelas, estorno: l.estorno, proximaFatura: proxima, origem: 'sms' }, hoje);
    } catch (e) {
      if (!(l.estorno && !cat)) erro = e.message; // estorno sem categoria: o erro some quando ela for escolhida
    }
    // compra de antes do mês do painel é de uma fatura que o agente já fechou (exceto a do último dia depois das 18h)
    const fimAnterior = ultimoDiaDe(mesAnterior(d.periodo));
    const cicloFechado = l.data < `${d.periodo}-01` && !(diaQueFecha(d) && l.data >= dataQueFecha(d, mesAnterior(d.periodo))) && !(l.data === fimAnterior && (l.hora || '') >= '18:00');
    const motivo = ja ? `já lançado em ${dataCurta(ja)}` : repetida ? 'colado duas vezes' : cicloFechado ? `fatura de ${MESES_LONGOS[Number(l.data.slice(5, 7)) - 1]} (já fechada)` : l.preAutorizacao ? 'pré-autorização: é só uma reserva, a cobrança vem em outro SMS' : parece ? `parece já estar no painel: ${parece}` : erro;
    linhas.push({ ...l, marca, cat, proxima, pontual: false, podePontual: !l.estorno && l.parcelas === 1 && l.valor >= piso, motivo, marcada: !motivo });
  }
  const desenhar = () => {
    const sel = linhas.filter(l => l.marcada);
    const semCat = sel.filter(l => !l.cat).length;
    const total = sel.reduce((s, l) => s + (l.estorno ? -1 : 1) * (l.parcelas > 1 ? Math.round((l.valor / l.parcelas) * 100) / 100 : l.valor), 0);
    const folha = abrirFolha(`
      <h2>Conferir ${lidos.length} SMS do Itaú</h2>
      <p class="meta">${sel.length} para lançar${ignorados ? ` · ${ignorados} ${ignorados === 1 ? 'trecho não era' : 'trechos não eram'} SMS do Itaú` : ''}. Toque na categoria para trocar; desmarque o que não quiser.</p>
      <ul class="lote">${linhas.map((l, i) => `<li class="${l.marcada ? '' : 'fora'}">
        <label class="lote-marca"><input type="checkbox" data-lote-marca="${i}"${l.marcada ? ' checked' : ''} aria-label="Lançar ${esc(l.loja || 'compra')}"></label>
        <div class="lote-txt">
          <b>${esc(l.loja || 'Compra')}</b>
          <small>${esc(dataCurta(l.data))}${l.hora ? ` ${esc(l.hora)}` : ''}${l.parcelas > 1 ? ` · ${l.parcelas}x` : ''}${l.estorno ? ' · estorno' : ''}${l.quem && !l.estorno ? ` · cartão de ${esc(l.quem)}` : ''}${l.proxima ? ' · próxima fatura' : ''}</small>
          ${l.motivo ? `<small class="lote-motivo">${IC_ATENCAO}${esc(l.motivo)}</small>` : ''}
          <div class="lote-acoes">
            <button type="button" class="cat-rapida${l.cat ? '' : ' falta'}" data-lote-cat="${i}">${l.cat ? `${iconeCategoria(l.cat)}<span>${esc(nomeCategoria(l.cat))}</span>` : '<span>Escolha a categoria</span>'}</button>
            ${l.podePontual ? `<label class="lote-pontual"><input type="checkbox" data-lote-pontual="${i}"${l.pontual ? ' checked' : ''}> pontual</label>` : ''}
          </div>
        </div>
        <b class="lote-valor ${l.estorno ? 'bom' : ''}">${l.estorno ? '−' : ''}${esc(brlTexto(l.valor))}</b>
      </li>`).join('')}</ul>
      <p class="erro" id="loteErro">${semCat ? `Falta a categoria de ${semCat} ${semCat === 1 ? 'compra marcada' : 'compras marcadas'}.` : ''}</p>
      <button type="button" class="btn prim" id="loteOk"${!sel.length || semCat ? ' disabled' : ''}>Lançar ${sel.length} ${sel.length === 1 ? 'compra' : 'compras'} · ${esc(brlTexto(total))}</button>`);
    folha.querySelectorAll('[data-lote-marca]').forEach(c => { c.onchange = () => { linhas[c.dataset.loteMarca].marcada = c.checked; desenhar(); }; });
    folha.querySelectorAll('[data-lote-pontual]').forEach(c => { c.onchange = () => { linhas[c.dataset.lotePontual].pontual = c.checked; }; });
    folha.querySelectorAll('[data-lote-cat]').forEach(b => {
      b.onclick = () => {
        const l = linhas[b.dataset.loteCat];
        abrirCategorias({ tipo: 'cartao', atual: l.cat, so: l.estorno ? categoriasCartao(d) : null, aoEscolher: c => { l.cat = c; if (!l.motivo || /categoria/i.test(l.motivo)) l.marcada = true; desenhar(); }, aoVoltar: desenhar });
      };
    });
    folha.querySelector('#loteOk').onclick = async e => {
      const botao = e.currentTarget;
      botao.disabled = true;
      const lote = linhas.filter(l => l.marcada);
      try {
        await aplicarLancamento(x => lote.reduce((dd, l) => {
          try {
            return lancarCartao(dd, { valor: l.valor, descricao: l.loja || 'Compra', cat: l.cat, data: l.data, pontual: l.pontual, parcelas: l.estorno ? 1 : l.parcelas, estorno: l.estorno, proximaFatura: l.proxima, origem: 'sms' }, hojeBrasil());
          } catch (err) {
            throw new Error(`${l.loja || 'Compra'} de ${brlTexto(l.valor)}: ${err.message}`);
          }
        }, x), `${lote.length} ${lote.length === 1 ? 'compra' : 'compras'} pelo SMS`);
        for (const l of lote) if (l.loja && l.cat) lojas[chaveLoja(l.loja)] = l.cat;
        await banco.gravar('lojas', lojas);
        const ok = (await banco.ler('smsLancados')) || [];
        ok.push(...lote.map(l => ({ h: l.marca, em: hojeBrasil() })));
        await banco.gravar('smsLancados', ok.slice(-300));
        fecharFolha();
      } catch (err) {
        botao.disabled = false;
        const p = $('folha').querySelector('#loteErro');
        if (p) p.textContent = err.message;
        else aviso(err.message, { erro: true, fixo: true });
      }
    };
  };
  desenhar();
}

