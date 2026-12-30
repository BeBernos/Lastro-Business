// Levar para o Claude (saiu do app.js em 14/11/2026): o pedido (um só, v12.4.3), o conector no lugar dos arquivos e mandar
// os arquivos. Desde a v14.0 o app vira o mês sozinho (virada.js): o fechamento em etapas saiu, e o mesmo pedido leva a
// revisão do mês que o app fechou. O que precisa do app.js chega por configurarClaude, chamado no fim do app.js.
import { planilhaFatura } from './extrato.js';
import { abrirFolha, aviso, brlTexto, dataCurta, esc } from './ui.js';
import { TIPO_XLSX, gerarXlsx } from './xlsx.js';
import { REGRAS_ESTRATEGIA, RESPOSTA_PLANO, rendimentoRendaFixa, textoAlertas, textoRendaFixaReal } from './estrategia.js';
import { conhecidosQueValem, historicoApp, hojeBrasil, LISTAS_CAIXA } from './lancamentos.js';
import { mesCurto } from './lancar.js';
import { posicao } from './carteira.js';
import { dolarizacao, listaAtivos, planoDoMes } from './investimentos.js';
import { banco } from './banco.js';
import { agendaClaude, marcarRevisado, mesARevisar } from './indicadores.js';

let estado, escolherArquivo, MESES_LONGOS, abrirLancar, alertasDoPlano, desfazerUltimo, aplicarLancamento;
export function configurarClaude(app) {
  ({ estado, escolherArquivo, MESES_LONGOS, abrirLancar, alertasDoPlano, desfazerUltimo, aplicarLancamento } = app);
}

// ---------- v7: levar para o Claude ----------
// O Lastro é o lugar do dia a dia e vira o mês; o Claude revisa e faz as análises. Cada conversa recebe o seu
// arquivo (.json, o mesmo formato que o agente gera) e um texto pronto dizendo o que mudou pelo app.
export async function enviarArquivo(nome, dados, baixar = false) {
  const arquivo = new File([JSON.stringify(dados, null, 2)], nome, { type: 'application/json' });
  if (!baixar && navigator.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], title: nome });
      return true;
    } catch (e) {
      if (e.name === 'AbortError') return false;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(arquivo);
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return true;
}

// v7.6: planilha da fatura (CSV) para bater valor por valor com a fatura do Itaú
export async function exportarPlanilhaFatura() {
  let p;
  try {
    p = planilhaFatura(estado.dados);
  } catch (e) {
    return aviso(e.message, { erro: true });
  }
  const arquivo = new File([gerarXlsx(p.abas)], p.nome, { type: TIPO_XLSX });
  if (navigator.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], title: p.nome });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(arquivo);
  a.download = p.nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  aviso({ titulo: 'Planilha baixada', detalhe: `${p.linhas} ${p.linhas === 1 ? 'linha' : 'linhas'}${p.semDetalhe > 0.004 ? ` · ${brlTexto(p.semDetalhe)} só como total (do agente)` : ''}` }, { tom: 'ok' });
}

export async function enviarArquivos(lista, baixar = false) {
  const arquivos = lista.map(([nome, dados]) => new File([JSON.stringify(dados, null, 2)], nome, { type: 'application/json' }));
  if (!baixar && navigator.canShare?.({ files: arquivos })) {
    try {
      await navigator.share({ files: arquivos, title: 'Lastro: caixa e carteira' });
      return true;
    } catch (e) {
      if (e.name === 'AbortError') return false;
    }
  }
  for (const [nome, dados] of lista) await enviarArquivo(nome, dados, true);
  return true;
}

const rotuloMesLongo = ym => { const [a, m] = ym.split('-').map(Number); return `${MESES_LONGOS[m - 1].toUpperCase()}/${a}`; };

// v8.10: o Claude devolve só o JSON (v13.0: as contas e as telas são do app; HTML nenhum entra mais)
const SO_JSON = base => `Devolva só o arquivo JSON (${base}_AAAA-MM-DD.json), sem HTML: as contas e as telas são do Lastro. Ponha as análises desta conversa no campo "analises" do JSON ([{"data": "AAAA-MM-DD", "tipo": "alerta|atencao|dica|conquista|info", "titulo", "texto", "acao"}]) — elas aparecem no app.`;
// v9.6: se nenhum número mudou, a resposta é só um JSON pequeno com as análises (segundos, não minutos)
const SO_PARCIAL = (qual, base) => `Se você NÃO mudou nenhum número, devolva só um JSON pequeno (analise_AAAA-MM-DD.json): {"lastro_parcial": "${qual}", "data": "AAAA-MM-DD", "analises": [{"data": "AAAA-MM-DD", "tipo": "alerta|atencao|dica|conquista|info", "titulo", "texto", "acao"}]} — o Lastro junta às análises que já tem. Só se corrigir algum número: ${SO_JSON(base)}`;
// v9.12.3: com o conector ligado (v9.10), Plano, Pesquisa e Análise do dia vão sem arquivo: o Claude lê e grava sozinho.
export const conectorLigado = () => { try { return localStorage.getItem('lastro-conector') === '1'; } catch { return false; } };
const CONECTOR_LER = 'Não anexei arquivo: use o conector Lastro (ler_resumo para o quadro geral, ler_dados para os campos inteiros) — é a versão mais nova, com tudo o que lancei no app.';
const CONECTOR_GRAVAR = arq => `Não gere painel nem arquivo: grave pelo conector Lastro (gravar, arquivo "${arq}"; formato_escrita diz os campos). Primeiro com so_validar=true, me mostre o que vai mudar e só grave depois do meu "pode gravar". As análises vão no campo "analises".`;
export function pedidoPeloConector(texto, arq) {
  return texto
    .replace(/^(Anexei|Arquivo anexado|Arquivos anexados).*$/m, CONECTOR_LER)
    .replace(/Parta do \S+ que anexei/, 'Parta da carteira que o conector traz')
    .replace(RESPOSTA_PLANO, CONECTOR_GRAVAR(arq))
    .replace(SO_PARCIAL(arq, arq === 'caixa' ? 'cashflow_dados' : 'carteira_dados'), CONECTOR_GRAVAR(arq))
    .replace(/^Devolva só um JSON PEQUENO: \{"lastro_parcial".*$/m, CONECTOR_GRAVAR(arq));
}
// só sem a carteira importada; com ela, vai o pedido completo (textoDia)
function textoCaixa(d, nome) {
  const mes = d.periodoLabel || rotuloMesLongo(d.periodo);
  const hist = historicoApp(d).reverse();
  const linhas = hist.slice(-60).map(h => `- ${dataCurta(h.data)} ${h.texto}`);
  return [
    `MODO CAIXA — atualização de ${mes} pelo Lastro.`,
    '',
    `Anexei o ${nome}, exportado do app Lastro: é a versão mais nova dos dados e substitui a última que você gerou (já inclui o que eu lancei pelo app).`,
    '',
    hist.length ? `Lançado ou mudado pelo app neste mês (${hist.length}):` : 'Nada foi lançado pelo app neste mês.',
    ...(hist.length > 60 ? [`(mostrando os últimos 60; o resto do mês está em "atualizacoes" no arquivo)`] : []),
    ...linhas,
    ...(conhecidosQueValem(d).length ? ['', 'Valores já conhecidos dos próximos meses (campo valoresConhecidos — use na projeção e ao abrir cada mês):', ...conhecidosQueValem(d).map(v => `- ${v.descricao}, ${mesCurto(v.mes)}: ${brlTexto(v.valor)}`)] : []),
    '',
    'Por favor:',
    '1. Confira os itens com origem "app" ou "sms" (e var-itau.lancamentosApp) contra a fatura e o extrato reais — se precisar, eu mando a fatura ou os prints.',
    '2. Gere os dados atualizados (não feche o mês: o app vira sozinho).',
    '3. Mantenha os campos do app: categoriasApp, lancamentosApp, faturaProximoCiclo, valoresConhecidos, cartaoFechaDia, valoresPagos nas contas fixas, orcamentos, capacidadeAporte, cat/nota/valorNoMes nas assinaturas e nos parcelamentos, origem, editadoApp e o "ativo" nos aportes (ajustesCaixa) e resgates. Pix/débito do app: despesasFixas com recorrenteApp se repetem todo mês; parcelamentosExternos com origem "app" entram como despesa no "dia" de cada mês de primeiraParcela a ultimaParcela.',
    `4. ${SO_PARCIAL('caixa', 'cashflow_dados')}`,
  ].join('\n');
}

const PEDIDO_360 = 'A análise é 360 (regra das instruções do Projeto; sem uma parte, não está pronta): o cenário de hoje pesquisado na internet (Copom e Selic, Fed, fiscal, inflação, dólar, juros futuros e Tesouro, Ibovespa, FIIs, bolsas lá fora, ouro e cripto, cada um com número, fonte e o efeito na minha carteira), como a carteira foi, cada ativo linha por linha (foi bem ou mal e por quê), o efeito no plano, o que fazer e o veredito final (o cenário está promissor, pede cautela ou está ruim para mim, e se a carteira está indo bem ou não). Tudo vai em analise_mercado.';

// o que só o app calcula (conta de hoje, rendimento real da renda fixa com o CDI oficial, alertas do plano): o conector não traz
function quadroDoApp(cf, cart) {
  const p = posicao(cart);
  const dz = dolarizacao(cart);
  const pl = planoDoMes(cart, cf.periodo);
  const c = estado.motor?.c;
  const pct = v => `${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
  const rf = textoRendaFixaReal(rendimentoRendaFixa(cart, estado.cdiHist?.cdi));
  return [
    'Hoje no app:',
    ...(c ? [`- Conta hoje ${brlTexto(c.caixa)} · cartão em aberto ${brlTexto(c.itau)}`] : []),
    `- Investimentos ${brlTexto(p.total)} (posição de ${dataCurta(p.data)})`,
    ...(dz ? [`- Em dólar: ${pct(dz.pct)} (${brlTexto(dz.valor)})${dz.alvo ? ` · meta ${pct(dz.alvo)}${dz.prazo ? ` até ${dz.prazo}` : ''}` : ' · ainda sem meta'}`] : []),
    ...(pl ? [`- Plano de aportes deste mês: ${brlTexto(pl.feito)} feitos de ${brlTexto(pl.planejado)} (${pl.itens.map(i => i.nome).join(', ')})`] : []),
    ...(rf.length ? ['', 'Rendimento real da renda fixa (calculado pelo Lastro: posições líquidas com o IR de 15% devolvido, × CDI oficial — mesmo critério das lâminas):', ...rf] : []),
    ...textoAlertas(alertasDoPlano()),
    ...((cart.plano_acao?.passos || []).some(x => /cancel/i.test(x.status || '')) ? ['', 'Passos do plano de ação que eu descartei no app (não vou fazer — tire do plano e refaça as contas sem eles):', ...cart.plano_acao.passos.filter(x => /cancel/i.test(x.status || '')).map(x => `- ${x.n}. ${x.titulo}`)] : []),
  ];
}
const semFichaDe = cart => listaAtivos(cart).filter(a => a.valor > 0 && !cart.fichas_ativos?.[a.chave]).map(a => a.chave);

// v12.4.3: a análise do dia é uma só (antes, três botões: Caixa, Carteira e Plano, cada um numa conversa). Pelo conector o
// Claude lê tudo; o pedido cruza as três partes numa conversa só e leva o que só o app calcula (quadroDoApp).
const GRAVAR_DIA = 'Não gere painel nem arquivo: grave pelo conector Lastro com gravar (formato_escrita diz os campos). Na carteira: analise_mercado (a 360 inteira), as análises e o que mudar no plano (plano_aportes, meta_dolarizacao, estrategia, plano_acao, fichas_ativos). No caixa: as análises do caixa (e orcamentos, capacidadeAporte ou valoresConhecidos, se mudarem). Ajuste de número (conta, valor, data, posição de um ativo) vai pela ferramenta fechamento, como rascunho. Primeiro com so_validar=true, me mostre o que vai mudar e só grave depois do meu "pode gravar".';
const RESPOSTA_DIA = 'Devolva só um JSON PEQUENO (analise_AAAA-MM-DD.json), sem painel: {"lastro_parcial": "carteira", "data": "AAAA-MM-DD", "analise_mercado": {...}, "analises": [{"data", "tipo", "titulo", "texto", "acao"}]} e, só se mudarem, plano_aportes, meta_dolarizacao, estrategia, plano_acao e fichas_ativos. As análises do caixa também vão em "analises". Se precisar corrigir um número do caixa, devolva também o cashflow_dados_AAAA-MM-DD.json inteiro (eu importo um de cada vez).';
// v14.0: o mês que o app fechou sozinho entra no mesmo pedido, em primeiro lugar, até o Claude revisar (mesARevisar)
const nomeMes = ym => `${MESES_LONGOS[Number(ym.slice(5)) - 1]}/${ym.slice(0, 4)}`;
const pedidoRevisao = (f, cf) => {
  const mes = nomeMes(f.periodo), passou = LISTAS_CAIXA.flatMap(k => cf[k] || []).filter(x => String(x.id || '').endsWith(`-de-${f.periodo}`)).map(x => `${x.descricao} (${brlTexto(Math.abs(x.valor))})`);
  return `Revisar ${mes}, que o app fechou sozinho em ${dataCurta(f.fechadoEm)} (o último de mesesFechados; na carteira, historico_mensal["${f.periodo}"]). Não refaça o fechamento nem abra mês: confira os totais e a fatura (se eu mandar o PDF do Itaú, grave as compras que faltarem em "compras" desse mês fechado), a posição de fim de mês da carteira e os valores estimados que o app pôs em ${nomeMes(cf.periodo)} (contas de consumo pela média, dividendos repetidos).${passou.length ? ` Ficaram a acertar: ${passou.join('; ')}.` : ''} Escreva em "notas" do mês fechado um resumo do que aconteceu e por quê. Só mude número errado, pela ferramenta fechamento com mudancas.`;
};
export function textoDia(cf, cart, nomes, hoje, conector = false) {
  const revisar = mesARevisar(cf);
  const hist = historicoApp(cf);
  const p = posicao(cart);
  const mov = (p.h.atualizacoesApp || []).length + (p.h.fluxos || []).filter(x => x.idCaixa).length;
  const semFicha = semFichaDe(cart);
  return [
    `ANÁLISE DO DIA COMPLETA — caixa, carteira e plano juntos, ${dataCurta(hoje)}, pelo Lastro.`,
    '',
    conector ? CONECTOR_LER : `Anexei os dois arquivos mais novos do app: ${nomes[0]} (caixa) e ${nomes[1]} (carteira). Parta deles, nunca do arquivo do Drive.`,
    'Faça tudo nesta conversa, cruzando as três partes: não precisa de outra conversa para o caixa, a carteira ou o plano. Não gere painel.',
    '',
    ...quadroDoApp(cf, cart),
    `- Pelo app neste mês: ${hist.length} ${hist.length === 1 ? 'lançamento ou mudança' : 'lançamentos ou mudanças'} no caixa, ${mov} ${mov === 1 ? 'movimento' : 'movimentos'} na carteira (estão nos dados).`,
    '',
    ...REGRAS_ESTRATEGIA,
    '',
    ...(hoje.slice(0, 7) > cf.periodo ? [`O mês de ${nomeMes(cf.periodo)} acabou e ainda não virou no app. Não feche nem abra o mês: eu viro no app (Hoje › Abrir ${MESES_LONGOS[Number(cf.periodo.slice(5)) % 12]}).`, ''] : []),
    'Por favor, nesta ordem:',
    ...[
      ...(revisar ? [pedidoRevisao(revisar, cf)] : []),
      'Caixa: como está o mês (entradas, contas, cartão), o que sobra de verdade (no pior dia do mês que vem, não no fim do mês) e os meses apertados à frente. Se um item com origem "app" ou "sms" parecer errado, aponte (eu mando a fatura ou os prints, se precisar).',
      `Carteira: ${PEDIDO_360}`,
      'Plano: com a sobra do caixa e a carteira de hoje, quanto e onde aportar neste mês e nos próximos 3 (ou quanto resgatar e de onde), a meta de dolarização (mantém ou muda, e por quê) e os riscos (reserva de emergência, meses apertados, concentração). Resgate, troca ou venda só com a conta "Mexer × não mexer" feita e mostrada.',
      ...(!cart.estrategia?.alvos?.length ? ['A carteira ainda não tem a estratégia nova: monte-a agora (campo "estrategia", formato das instruções do Projeto), com a pesquisa na internet, seguindo as regras acima.'] : []),
      ...(semFicha.length ? [`Pesquise com fonte a ficha destes ativos e devolva em "fichas_ativos" (MODO PESQUISA fichas das instruções): ${semFicha.join(', ')}.`] : []),
      'Termine com um resumo curto que junte as três partes: estou indo bem?',
      conector ? GRAVAR_DIA : RESPOSTA_DIA,
    ].map((t, i) => `${i + 1}. ${t}`),
  ].join('\n');
}

const DE_VOLTA = {
  caixa: 'o JSON que ele devolver. O app junta ao caixa que já tem.',
  dia: 'o JSON pequeno da análise (analise_….json). O app junta a análise e o plano à carteira que já tem. Se vier também o arquivo do caixa, importe um de cada vez.',
};

// Sem o conector, 3 passos: 1. mandar os arquivos, 2. copiar o pedido, 3. importar a resposta; cada um só abre depois do
// anterior (pedido do Bruno: "um block que impede de avançar"), guardados só na memória (estado.levarPasso).
export async function abrirLevarClaude({ arquivo = false } = {}) {
  const hoje = hojeBrasil(), cart = estado.cart.dados;
  if (!estado.dados) return;
  const qual = cart ? 'dia' : 'caixa', revisar = mesARevisar(estado.dados);
  estado.levarPasso ||= {};
  const passo = estado.levarPasso[qual] || 0;
  const avancar = n => { if (n > passo) { estado.levarPasso[qual] = n; abrirLevarClaude({ arquivo }); } };
  const nomes = [`cashflow_dados_${hoje}.json`, `carteira_dados_${hoje}.json`], nome = cart ? `${nomes[0]} e ${nomes[1]}` : nomes[0];
  const conector = conectorLigado() && !arquivo;
  const texto = cart ? textoDia(estado.dados, cart, nomes, hoje, conector) : conector ? pedidoPeloConector(textoCaixa(estado.dados, nome), 'caixa') : textoCaixa(estado.dados, nome);
  const enviar = baixar => (cart ? enviarArquivos([[nomes[0], estado.dados], [nomes[1], cart]], baixar) : enviarArquivo(nome, estado.dados, baixar));
  // um passo: feito (✓, dá para refazer), o de agora (destacado) ou travado (cadeado, botões desligados)
  const p = (n, tituloP, corpo) => {
    const st = n <= passo ? 'feito' : n === passo + 1 ? 'agora' : 'trava';
    return `<li class="passo-lv ${st}"><div class="passo-cab"><span class="etapa-ic">${st === 'feito' ? '✓' : st === 'trava' ? svgCadeado : n}</span><b>${tituloP}</b></div>
      ${st === 'trava' ? `<p class="passo-trava">Abre depois do passo ${n - 1}.</p>${n === 2 ? `<textarea id="lvTexto" hidden>${esc(texto)}</textarea>` : ''}` : `<div class="passo-corpo">${corpo}</div>`}</li>`;
  };
  const quando = (() => { try { return agendaClaude(estado.dados, estado.cart.dados, hojeBrasil()); } catch { return []; } })();
  const folha = abrirFolha(`
    <h2>Levar para o Claude</h2>
    ${quando.length ? `<details class="dobra"><summary><span>Quando rodar o Claude${quando.some(q => q.agora) ? ` · agora: ${quando.filter(q => q.agora).map(q => q.nome).join(', ')}` : ''}</span></summary><ul class="linhas">${quando.map(q => `<li><span>${esc(q.nome)}<small>${esc(q.frequencia)}${q.ultima ? ` · última vez ${esc(dataCurta(q.ultima))}` : ''}${q.agora && q.motivo ? ` · ${esc(q.motivo)}` : ''}</small></span><b>${q.agora ? 'agora' : esc(dataCurta(q.proxima))}</b></li>`).join('')}</ul><p class="nota">Com os lembretes ligados, o app avisa na véspera de o mês virar.</p></details>` : ''}
    <p class="meta">${cart ? 'Um pedido só: o Claude olha o caixa, a carteira e o plano juntos, numa conversa nova do Projeto "Vida financeira".' : 'Uma análise de hoje do caixa, numa conversa nova do Projeto.'}${revisar ? ` Desta vez ele também <b>revisa ${esc(nomeMes(revisar.periodo))}</b>, que o app fechou sozinho.` : ''}</p>
    ${conector ? `<div class="passo-corpo">
      <p class="passo-txt">O conector Claude direto está ligado: <b>nada de arquivo</b>. Copie o pedido, cole numa conversa nova do Projeto "Vida financeira" e envie. O Claude lê o Lastro, mostra o que vai mudar e só grava depois do seu "pode gravar": o app recebe sozinho.</p>
      <details class="ver-texto"><summary>Ver o pedido</summary><textarea class="pn-exp modelo" id="lvTexto" spellcheck="false">${esc(texto)}</textarea></details>
      <label for="lvExtra">Quer acrescentar algo? <span class="opcional">(opcional)</span></label>
      <textarea class="campo" id="lvExtra" rows="2" placeholder="Ex.: quero entender por que o mercado subiu tanto este mês"></textarea>
      <button type="button" class="btn prim" id="lvCopiar">Copiar o pedido</button>
      <button type="button" class="link" id="lvArquivo">Prefiro mandar o arquivo</button>
    </div>` : `<ol class="passos-lv">
      ${p(1, `Mande ${cart ? 'os dois arquivos' : 'o arquivo'} para o Claude`, `<p class="passo-txt">Toque em Compartilhar e escolha o app do Claude: ele abre uma conversa nova com ${cart ? 'os arquivos anexados' : 'o arquivo anexado'}. <small>${esc(nome)}</small></p>
        <button type="button" class="btn${passo === 0 ? ' prim' : ''}" id="lvEnviar">Compartilhar com o Claude</button>
        <button type="button" class="link" id="lvBaixar">Baixar em vez de compartilhar</button>`)}
      ${p(2, 'Cole o pedido na mesma conversa', `<details class="ver-texto"><summary>Ver o pedido</summary><textarea class="pn-exp modelo" id="lvTexto" spellcheck="false">${esc(texto)}</textarea></details>
        <label for="lvExtra">Quer acrescentar algo? <span class="opcional">(opcional)</span></label>
        <textarea class="campo" id="lvExtra" rows="2" placeholder="Ex.: quero entender por que o mercado subiu tanto este mês"></textarea>
        <button type="button" class="btn${passo === 1 ? ' prim' : ''}" id="lvCopiar">Copiar o pedido</button>
        <p class="passo-txt"><small>Depois de copiar, volte para a conversa no Claude, cole e envie.</small></p>`)}
      ${p(3, 'Traga a resposta de volta', `<p class="passo-txt">Quando o Claude terminar, baixe o que ele devolver: ${esc(DE_VOLTA[qual])}</p>
        <button type="button" class="btn${passo === 2 ? ' prim' : ''}" id="lvImportar">Importar o arquivo do Claude</button>`)}
    </ol>`}`);
  const ligar = (id, fn) => folha.querySelector(id)?.addEventListener('click', fn);
  ligar('#lvEnviar', async () => { if (await enviar(false)) avancar(1); });
  ligar('#lvBaixar', async () => { if (await enviar(true)) avancar(1); });
  ligar('#lvImportar', () => escolherArquivo());
  ligar('#lvArquivo', () => abrirLevarClaude({ arquivo: true }));
  ligar('#lvCopiar', async () => {
    const extra = folha.querySelector('#lvExtra').value.trim();
    const area = folha.querySelector('#lvTexto');
    const tudo = extra ? `${area.value}\n\nAlém disso: ${extra}` : area.value;
    try {
      await navigator.clipboard.writeText(tudo);
      aviso({ titulo: 'Pedido copiado', detalhe: conector ? 'Cole numa conversa nova do Projeto e envie.' : 'Volte para a conversa no Claude, cole e envie.' }, { tom: 'ok' });
      // v14.0: levou a revisão do mês: o lembrete dela sai em todos os aparelhos
      if (revisar && estado.github) aplicarLancamento(cf => marcarRevisado(cf, revisar.periodo, hoje), 'Revisão do mês levada para o Claude', { quieto: true }).catch(() => {});
      if (!conector) avancar(2);
    } catch {
      folha.querySelector('.ver-texto').open = true;
      area.value = tudo;
      area.select();
      aviso('Não deu para copiar sozinho: o texto ficou selecionado.');
    }
  });
}
export const svgCadeado = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

export async function abrirLancamentos() {
  const hist = estado.dados ? historicoApp(estado.dados) : [];
  const ultimo = ((await banco.ler('desfazer')) || []).at(-1);
  const folha = abrirFolha(`
    <h2>Lançamentos do app</h2>
    <p class="meta">O que foi lançado pelo app neste mês. Fica registrado no painel, então o agente também vê. </p>
    ${hist.length
      ? `<ul class="historico-app">${hist.map(h => `<li><span>${esc(dataCurta(h.data))}</span><p>${esc(h.texto)}</p></li>`).join('')}</ul>`
      : '<p class="meta">Nada lançado pelo app neste mês.</p>'}
    <button type="button" class="btn prim" id="lancarNovo">Lançar gasto</button>
    ${ultimo ? `<button type="button" class="btn" id="desfazer">Desfazer: ${esc(ultimo.rotulo)}</button>` : ''}
    <button type="button" class="btn" id="exportar">Levar para o Claude</button>`);
  folha.querySelector('#lancarNovo').onclick = () => abrirLancar();
  folha.querySelector('#desfazer')?.addEventListener('click', desfazerUltimo);
  folha.querySelector('#exportar').onclick = () => abrirLevarClaude();
}
