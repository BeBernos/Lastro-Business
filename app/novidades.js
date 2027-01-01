// Novidades de cada versão (saiu do app.js em 14/11/2026): aparecem uma vez em cada celular quando a versão nova entra
// (mostrarNovidades, app.js) e ficam em menu → Novidades e histórico. Escrever para o Bruno e o Rafael, em linguagem simples.
// Cada item: [título, texto, tipo?] — tipo = nova | melhoria | correcao. **A cada versão, a entrada nova vai no topo.**
export const NOVIDADES = {
  '15.7.1': [
    ['O Imposto de Renda sem holerites', 'Com o ano virado, a tela pedia um holerite e não mostrava conta nenhuma. Agora ela já abre com a estimativa pelo seu salário, e cada holerite que entra troca a estimativa.', 'correcao'],
  ],
  '15.7.0': [
    ['O Imposto de Renda do ano inteiro', 'No Mais, toque em IR. O número é quanto vai pagar ou receber, já comparando a declaração completa com a simplificada. Embaixo, tudo o que ainda falta juntar.', 'nova'],
    ['Fichas prontas para copiar', 'Dependentes, rendimentos, pagamentos e cada bem com o grupo, o código e o texto, com os mesmos nomes do programa da Receita. Toque num campo para copiar.', 'nova'],
    ['Holerites, recibos e reembolsos', 'Registre cada holerite e cada consulta com o que o plano devolveu. Mês sem holerite entra com uma estimativa, até você registrar.', 'nova'],
    ['Venda na bolsa com lucro', 'O app calcula o imposto de ETF, fundo imobiliário e ação, compensa prejuízo e avisa no Para fazer o dia em que a guia vence.', 'nova'],
    ['Conferir com o informe', 'Quando o informe da empresa chegar, digite os números: o app mostra onde os holerites não batem e passa a usar os dele.', 'nova'],
    ['Quem pagou a parcela', 'No pagamento do apartamento dá para dizer quem pagou, se não foi você. No Imposto de Renda isso vira uma doação recebida.', 'melhoria'],
  ],
  '15.6.0': [
    ['A compra do apartamento', 'No Mais, toque em Imóvel. O número é quanto financiar. Embaixo: quanto deve à construtora nas chaves, FGTS, ITBI, registro, obra e quanto ainda falta juntar.', 'nova'],
    ['Os bancos lado a lado', 'Cadastre a taxa de cada banco e o app compara a parcela, quanto cada um financia e a entrada que falta, já com a TR e os seguros.', 'nova'],
    ['Morar lá, por mês', 'A parcela, o condomínio e o IPTU contra o aluguel e o condomínio de hoje. Com os números confirmados, um toque leva tudo para a projeção, e o aluguel sai dela depois da mudança.', 'nova'],
    ['E se amortizar?', 'Quanto tempo e quantos juros o FGTS a cada 2 anos, ou um valor a mais por mês, tira do financiamento. É simulação: não muda os dados.', 'nova'],
    ['O que já foi pago', 'Registre a entrada, os boletos, o ITBI e a obra, com a data e se tem o comprovante. O app soma por ano, como o Imposto de Renda pede.', 'nova'],
  ],
  '15.5.0': [
    ['Fechar o mês no último dia', 'No último dia do mês, o Hoje mostra "Fechar janeiro agora". O app confere o que ficou aberto, fecha o mês e já abre o seguinte, para você ajustar, ver a projeção e pedir a revisão ao Claude. Quem não fecha não precisa fazer nada: o mês vira sozinho no dia 1.', 'nova'],
    ['Gasto depois de fechar', 'Saiu um Pix de noite? Lance com a data do dia. Ele entra no mês que fechou e o app acerta sozinho o saldo do começo do mês novo. Vale até o dia 5.', 'nova'],
    ['Reabrir o mês', 'Até a meia-noite dá para reabrir, de qualquer aparelho que lança. Os gastos do mês e as análises do Claude ficam. O que você já tinha mudado no mês novo sai, e o app diz o que é antes.', 'nova'],
    ['Dividendos iguais à carteira', 'Quando o Claude deixava a carteira e o caixa prontos juntos, o valor e o dia de alguns dividendos ficavam antigos no caixa. Agora o caixa acompanha, e os que ficaram para trás se acertam sozinhos.', 'correcao'],
  ],
  '15.4.0': [
    ['Menos avisos de "Lastro atualizado"', 'Quem lança não recebe mais aviso das próprias mudanças, em nenhum dos seus aparelhos. Quem só consulta recebe um aviso só para tudo o que foi lançado, no máximo um a cada 3 horas, das 8h às 22h, e nenhum se já abriu o app e viu.', 'correcao'],
    ['Investimento não gera aviso', 'A carteira se atualiza sozinha todo dia. O aviso agora é só do caixa, que muda quanto dá para gastar.', 'melhoria'],
    ['Chave de acesso no iPhone', 'A tela de proteção agora explica como criar a chave no app Senhas sem deixar de usar o Chrome para o resto.', 'melhoria'],
  ],
  '15.3.0': [
    ['Ligou num, vale em todos', 'GitHub, Itaú e Binance agora se ligam uma vez só. O que você ligar, trocar ou desligar num aparelho que lança passa sozinho para os outros. Só um aparelho novo pede o código de 6 números, em Configurações, Trazer de outro aparelho.', 'nova'],
    ['Refazer o Face ID não derruba mais o envio', 'A permissão de enviar ficava presa à chave de acesso: apagou a chave, ela ia junto. Agora fica guardada à parte, cifrada com a senha da família.', 'correcao'],
    ['Colar o token funciona com a senha', 'Quem entrava com a senha não conseguia guardar o token do GitHub no iPhone, e o erro aparecia em inglês. Agora ele é guardado sem pedir o Face ID, e os erros vêm em português.', 'correcao'],
    ['Lançamento parado não se perde', 'Puxar a tela, tocar em Buscar atualização ou abrir pela notificação trocava os dados do aparelho pela versão da família, mesmo com lançamento por enviar. Agora o app envia e junta as duas.', 'correcao'],
    ['Mês virado noutro aparelho', 'Se um lançamento ficou parado e o mês virou em outro aparelho, ele entra no mês certo, sem você lançar de novo.', 'melhoria'],
    ['Binance só com leitura', 'O app confere na Binance o que a chave pode fazer e recusa chave que mexe em dinheiro.', 'melhoria'],
  ],
  '15.2.0': [
    ['A tela do computador inteira', 'O app agora usa a janela toda. O gráfico cresce até embaixo, e as listas ficam em uma, duas ou três colunas, conforme a largura. Com duas colunas ou mais, as listas já mostram até 12 linhas.', 'melhoria'],
    ['Hoje no computador', 'Ganhou as últimas compras e as categorias que mais pesam no cartão, no espaço que ficava vazio. No celular, o Hoje continua curto.', 'nova'],
    ['Leia o gráfico com o dedo', 'Deslize de lado em qualquer gráfico: o valor aparece parado em cima, sem o dedo tapar, e um ponto mostra onde você está. Na Conta, toque num dia e depois em "Ver o dia" para abrir.', 'nova'],
    ['Troque o mês deslizando', 'No Mês, deslize de lado em cima do número para ir ao mês anterior ou ao próximo. As setas continuam lá, com mais área de toque.', 'nova'],
    ['Faturas antigas ao alcance do dedo', 'As barras do Cartão não andavam para o lado com o dedo. Agora andam.', 'correcao'],
    ['Botões mais fáceis de acertar', 'Os botões, as chaves e os links do app têm agora pelo menos 44 pontos de altura para tocar, a medida que a Apple recomenda.', 'melhoria'],
  ],
  '15.1.0': [
    ['Ícone nas cores novas', 'O mesmo anel e o mesmo pássaro, agora nas cores do app. No Android, o Chrome pede para você aceitar o ícone novo. No iPhone, a tela de início continua com o antigo, e o app funciona igual.', 'melhoria'],
  ],
  '15.0.1': [
    ['Lançar não espera mais a internet', 'Quando um envio ficava sem resposta, o lançamento seguinte parava em "Lançando…" e só era salvo quando a internet voltava. Agora ele é salvo no celular em poucos segundos, e o envio para a família é refeito sozinho depois.', 'correcao'],
  ],
  '15.0.0': [
    ['O app inteiro de cara nova', 'Saíram os quadros, e cada tela agora abre do mesmo jeito: um número grande, uma frase, um gráfico e três números de apoio. O resto vem em listas.', 'nova'],
    ['Uma regra para tudo', 'Poucos tamanhos de letra, poucas cores e um lugar certo para cada coisa. A regra está escrita, e um teste recusa o que sair dela.', 'nova'],
    ['Mês: Conta e Cartão', 'As duas vistas ficam no título. Na Conta, o calendário e a linha viraram um gráfico só, dia a dia: toque num dia para ver o que entra e o que sai. Toque na frase para ver os três baldes.', 'nova'],
    ['Patrimônio com o alvo à vista', 'No lugar do mapa de blocos, uma barra por tipo de investimento, com um risco laranja no alvo da estratégia. Toque para ver os ativos.', 'nova'],
    ['Hoje mais curto', 'O gasto do mês contra o ritmo da meta, o que há para fazer e os próximos dias. A faixa de quadros que dava para organizar virou três números que levam a cada aba.', 'melhoria'],
    ['No computador', 'O número e o gráfico ficam parados à esquerda, e as listas rolam à direita.', 'melhoria'],
  ],
  '14.4.0': [
    ['O Cartão tem lugar próprio', 'Em Mês, a chave do topo agora é Resumo, Cartão e Detalhes. Um toque e a fatura aparece, sem rolar a tela.', 'nova'],
    ['Todas as faturas em barras', 'As fechadas, a aberta e o que já está comprometido nas próximas, com a linha da meta. Toque num mês e a tela inteira passa a ser a dele, com a lista do que está dentro.', 'nova'],
    ['A lista que você procura', 'Veja a fatura por dia, por categoria (com o orçamento) ou por loja, e busque pelo nome. Tocar em Parcelas, Recorrentes ou Compras mostra só aquela parte. Tocar numa compra abre para corrigir, como antes.', 'nova'],
    ['Menos repetição', 'Os filtros Cartão e Categorias do Mês e a "Fatura por dentro" do Detalhes mostravam a mesma coisa. Saíram: a fatura item a item mora num lugar só.', 'melhoria'],
  ],
  '14.3.0': [
    ['A fatura é um número só', 'O total ficava guardado em dois lugares, e mudar uma recorrente ou uma parcela acertava só um deles. Por isso a planilha não batia com o app. Agora tudo sai da mesma lista de compras: a tela, as categorias, a planilha e o Claude.', 'correcao'],
    ['A mudança "só nesta fatura" aparece', 'Mudar o valor de uma recorrente só neste mês acertava o total e deixava o valor antigo na lista. Agora a lista mostra o valor deste mês, e nas próximas volta o de sempre.', 'correcao'],
    ['Mudar o salário de um mês não mexe no outro', 'Editar uma entrada ou uma conta "só neste mês" gravava o valor antigo por cima do que já estava previsto para o mês seguinte. Não grava mais.', 'correcao'],
    ['Parcela também pergunta de quando vale', 'Ao mudar o valor de uma parcela, escolha: só esta, esta e as próximas, ou só as próximas. Tirar um parcelamento pergunta se ele foi quitado ou se nunca existiu.', 'melhoria'],
    ['Outros acertos', 'Compra em 3x marcada para a próxima fatura não conta mais nesta. O ritmo do orçamento não multiplica mais as recorrentes e as parcelas. A última parcela não perde mais centavos quando o mês vira.', 'correcao'],
  ],
  '14.2.0': [
    ['Uma chave só para entrar', 'Quando o celular não confirmava de primeira, cada toque novo criava mais uma chave de acesso, todas com o mesmo nome. Agora o app usa sempre a mesma, com o nome do aparelho: "Lastro · iPhone" ou "Lastro · Android".', 'correcao'],
    ['Face ID direto no iPhone', 'No iPhone, vá em menu, Configurações, Proteção do app, Refazer a proteção, e salve a chave no app Senhas, da Apple, e não no Chrome. Assim o iPhone não precisa passar pelo Chrome para abrir o app.', 'melhoria'],
    ['Não abriu? O app diz o que fazer', 'Se o rosto ou a digital não abrir, a tela de entrada explica o próximo passo. A senha da família continua abrindo sempre.', 'melhoria'],
  ],
  '14.1.0': [
    ['A meta do cartão se ajusta', 'O limite de sempre passou em todas as faturas, e meta que ninguém cumpre não ajuda. Agora o app faz a meta do mês: um degrau abaixo da sua média, contando as parcelas que já vêm. Cumpriu, a do mês seguinte desce; passou, recomeça de onde você está, até chegar ao limite saudável. Em Mais, Meta do cartão, veja os próximos degraus e mude se quiser.', 'nova'],
    ['Retrospectiva do ano', 'Em Mais: para onde foi o dinheiro em 2026, em uma página. Quanto entrou, saiu e sobrou, cada categoria, a fatura mais alta, o que mais subiu e caiu, e a carteira no ano.', 'nova'],
    ['Compra que outra pessoa paga', 'Ao lançar no cartão, marque "Outra pessoa paga" e escreva quem. A compra não ocupa a sua meta nem o orçamento, e o que a pessoa deve entra sozinho em "a receber" no dia em que cada fatura vence, também nas parceladas. Se a observação já diz quem paga, o app marca por você.', 'nova'],
    ['Aviso na véspera das contas', 'Às 18h, quando há conta para o dia seguinte ou o mês vai virar, o celular avisa mesmo com o app fechado, agora também no iPhone (com o Lastro na tela de início). Não aparece nome nem valor na notificação. Ligue em menu, Configurações, Lembretes de contas.', 'nova'],
    ['Para fazer, numa lista só', 'No Plano: as contas vencidas, os passos do plano e o que o Claude deixou anotado, sem repetir, em ordem de data. Tocou em Feito, sai da lista. O que é desta semana aparece também no Hoje.', 'nova'],
    ['Menos repetição', 'O mesmo número aparecia em três ou quatro lugares. O Mais agora abre dizendo quanto falta (ou sobra) para o salário pagar o mês; onde cortar, o resumo do mês passado e as conferências longas abrem no toque.', 'melhoria'],
  ],
  '14.0.0': [
    ['O mês vira sozinho', 'No dia 1 o app fecha o mês que acabou e abre o novo, já com salário, contas de sempre, parcelas e a fatura a pagar. Se alguma conta ficou sem marcar, o Hoje mostra "Abrir" com o nome do mês: você confere a lista de uma vez, o que não aconteceu passa para o mês novo, e pronto.', 'nova'],
    ['O Claude só revisa', 'Ele não digita mais o mês. Quando você puder, o app leva um pedido só: ele confere o mês que fechou, corrige o que achar e escreve a análise da carteira. As três etapas do fechamento saíram.', 'melhoria'],
    ['Dá para voltar atrás', 'Abriu e viu algo errado? Desfazer volta o mês inteiro como estava, e o app não vira de novo sem você mandar.', 'melhoria'],
    ['Conta paga antes do dia não muda a projeção', 'Quem pagou no dia 3 uma conta do dia 10 via os meses seguintes contando com o dia 3. E conta que só começa daqui a uns meses já entrava no mês que vem. As duas foram corrigidas.', 'correcao'],
  ],
  '13.1.0': [
    ['A projeção ficou mais baixa, e mais certa', 'O app descontava das faturas passadas as parcelas de hoje, e os próximos meses pareciam mais baratos do que vão ser. Agora cada fatura passada conta com as parcelas dela. O saldo daqui a 12 meses e o patrimônio lá na frente caem: o seu dinheiro não mudou, a conta é que estava otimista.', 'correcao'],
    ['O mês virou e o app continua inteiro', 'Entre o dia 1 e o fechamento com o Claude, dava para lançar só no cartão e as contas sumiam. Agora dá para lançar Pix, entrada e investimento, marcar o que ficou aberto e ver as contas do mês novo.', 'correcao'],
    ['Saldo no dia certo depois da virada', 'O Hoje não mostra mais o menor saldo de um dia que já passou, e o acerto do Conferir com o banco entra na data de hoje.', 'correcao'],
    ['Cobrança provisória e final', '"Uber PENDING" e a corrida com o valor final contavam duas vezes na fatura sem ninguém avisar. O app agora mostra as duas juntas para você tirar a provisória.', 'correcao'],
    ['Assinatura feita depois que o cartão fechou', 'Ela virava uma compra de uma vez só ou era recusada. Agora entra na próxima fatura e continua se repetindo.', 'correcao'],
    ['Telas arrumadas', 'Textos que encostavam um no outro, a cor do aviso, o mês ruim listado em "Foi bem" e a letra igual no app inteiro.', 'correcao'],
    ['Testado no futuro', 'Antes de cada versão, o app agora é aberto e usado com a data adiantada e com dados bem diferentes dos de hoje. São 352 situações, para o erro aparecer no teste e não no seu celular.', 'melhoria'],
  ],
  '13.0.1': [
    ['A compra não se perde mais', 'Se outro aparelho tinha acabado de enviar alguma coisa, ao tocar em Lançar a tela se refazia, o formulário sumia e a compra não entrava. Agora o app junta o que chegou e lança na primeira vez.', 'correcao'],
    ['O app não sai mais no meio do uso', 'Quando saía uma versão nova, ele se recarregava sozinho e voltava trancado, até entre um SMS e outro. Agora a versão nova só entra quando o app já está trancado.', 'correcao'],
    ['Colar SMS mais firme', 'O app ignora os caracteres invisíveis que às vezes vêm ao copiar, mostra "Lendo…" e, se algo falhar, diz o motivo. Para vários de uma vez, cole um embaixo do outro.', 'correcao'],
  ],
  '13.0.0': [
    ['As contas agora são do app', 'Saldo de cada dia, fatura, próximos 12 meses e 5 anos eram calculados por um código que vinha dentro do arquivo do Claude. Agora vivem no próprio app, conferidos número a número com o jeito antigo. Uma mudança do Claude no arquivo não consegue mais estragar a projeção.', 'melhoria'],
    ['Abre e salva mais leve', 'O arquivo do caixa que vai e volta entre os celulares ficou oito vezes menor: saiu dele o código antigo e a lista de mudanças dos meses já fechados.', 'melhoria'],
    ['Nada foi apagado', 'O histórico dos meses fechados fica guardado num arquivo cifrado à parte, com a mesma senha da família. O Claude ainda consegue ler quando você perguntar de um mês antigo.', 'melhoria'],
    ['Mais privacidade no GitHub', 'O nome de cada envio levava a loja e o valor em texto aberto. Agora é sempre o mesmo texto, sem nada de vocês.', 'correcao'],
    ['Alertas iguais no Hoje e no Plano', 'O Hoje contava um alerta que o Plano não mostrava. Agora são os mesmos nos dois.', 'correcao'],
  ],
  '12.9.0': [
    ['Conta vencida não some mais', 'O que passou do dia e ninguém marcou como pago aparece primeiro no Hoje e em Mês › Próximos, em vermelho, com o dia em que venceu. O mesmo vale para dinheiro que era para ter entrado.', 'correcao'],
    ['Plano e contas ligados', 'Marcar um passo do plano como feito paga a conta dele, e pagar a conta conclui o passo. Tocar no passo abre a conta ou as Decisões do Plano.', 'melhoria'],
    ['Cartão com uma meta que dá para cumprir', 'Depois que o limite já passou, o app diz quanto dá para gastar por dia e em quanto a fatura fecha. Em Mais › Limite do cartão há também o alvo da próxima fatura.', 'nova'],
    ['Quanto a compra tira do plano', 'Ao lançar uma compra maior no cartão, o app mostra quanto ela tira do que sobra para investir, já com as parcelas.', 'nova'],
    ['O apê dentro da projeção', 'Em Plano › Metas, uma meta agora pode ter o que sai da conta no mês do prazo e o que muda por mês dali em diante. Entra na projeção dos próximos 12 meses.', 'nova'],
    ['Plano e Mais mais curtos', 'Do Claude mostra só a análise mais nova; Mercado hoje mostra o veredito e o que fazer, com o resto num toque; antecipar parcelas fica dobrado quando não compensa.', 'melhoria'],
    ['Reserva em meses de verdade', 'A conta usa o que a família gasta por mês (contas, cartão e o resto), não só as contas fixas.', 'correcao'],
    ['Nome de loja legível', '"IFOODCOM R" vira iFood, "Uber PENDING" vira Uber. A busca acha pelos dois nomes e a planilha da fatura continua com o nome do banco.', 'melhoria'],
  ],
  '12.8.0': [
    ['Projeção sem o salário das férias', 'O salário menor de um mês de férias não se repete mais nos meses seguintes. Os próximos 12 meses, o "E se" e o patrimônio lá na frente voltaram a usar o salário normal.', 'correcao'],
    ['Sobra para aplicar com mais cuidado', 'O app agora olha o pior dia dos próximos 12 meses, não só do mês que vem, antes de dizer quanto dá para investir além do plano.', 'correcao'],
    ['Reserva contada uma vez só', 'Na comparação da carteira com o plano, a reserva entrava duas vezes (nela mesma e na renda fixa). Os percentuais e o "falta" de cada classe estão certos.', 'correcao'],
    ['Orçamento só do dia a dia', 'O limite de cada categoria não soma mais as contas fixas (o aluguel estourava "Casa" todo mês). Quando há Pix no meio, ele aparece ao lado.', 'correcao'],
    ['O dia em que o cartão fecha', 'O app aprende o dia pela fatura e usa em tudo: dias que faltam, ritmo e em qual fatura a compra entra. Para mudar: Mês › Cartão › orçamento, no fim da lista.', 'melhoria'],
    ['Patrimônio líquido de verdade', 'Em Plano, o patrimônio líquido agora desconta as faturas do cartão que ainda não foram pagas.', 'correcao'],
    ['O app confere as próprias contas', 'Fatura, salário da projeção, classes da carteira e sobra são refeitos por outro caminho. Se algo não bater, o app avisa; o resultado fica em Plano, no Conferir.', 'nova'],
  ],
  '12.7.1': [
    ['Dado quebrado não entra mais', 'Tudo o que entra nos seus dados passa agora por uma conferência só, venha de um lançamento no app, de um arquivo importado ou do Claude pelo conector: valor que não é número, conta sem identificação ou repetida, dia fora do mês, valor negativo na carteira. Se algo assim chegar, nada é gravado e o aviso diz o que estava errado. O que já estava lá não trava nada.', 'melhoria'],
    ['Cada mudança testada sozinha', 'A bateria inteira de testes (mais de 300 conferências, inclusive a de nada grudado no celular e no computador) agora roda sozinha no GitHub a cada mudança, com uma família de demonstração. Nenhum dado de vocês sai do celular para isso.', 'melhoria'],
  ],
  '12.7.0': [
    ['Detalhes dentro de cada aba', 'No topo do Mês, do Patrimônio e do Plano há a chave Resumo · Detalhes. O Detalhes mostra só o que é daquela aba, nos mesmos quadros, sem janela por cima.', 'melhoria'],
    ['Plano com mais detalhes', 'A nota da carteira mês a mês e quanto vai dar para aportar em cada um dos próximos meses.', 'nova'],
    ['Ver tudo no próprio quadro', 'Cada assunto mostra o principal; "Ver tudo" abre a lista inteira ali mesmo.', 'melhoria'],
  ],
  '12.6.0': [
    ['Nada se perde quando dois lados mudam juntos', 'Se o celular ficou sem internet com um lançamento esperando e, nesse meio-tempo, o Claude gravou uma análise ou o plano pelo conector, o envio atrasado passava por cima e apagava o que o Claude gravou. Agora o app junta as duas versões antes de enviar: fica o que o Claude gravou e fica o que você lançou.', 'correcao'],
    ['Fechamento junta o que você lançou depois', 'Ao tocar em Aplicar no fechamento que o Claude deixou pronto, o que você lançou depois que ele leu entra junto, sem pedir para ele gravar de novo. Só quando o mês virou no fechamento o app lista o que lançar de novo no mês certo.', 'melhoria'],
    ['"O aporte cabe?" com uma resposta só', 'O Hoje, o Patrimônio, o Plano e o Mais davam respostas diferentes para a mesma pergunta (um dizia que não cabia, outro que cabia). Agora é uma conta só: os aportes do plano do mês, o pior dia daqui até o mês que vem e a folga que o caixa pede. O Para onde vai a sobra mostra só os aportes do mês, não todos os passos do plano.', 'correcao'],
    ['Um lugar e um nome para cada coisa', 'As metas ficam só no Plano (junto da reserva e do dólar). O que o app calcula no Plano virou "Vale olhar" (antes dizia "O Claude notou", mas era o app). O menu não repete mais Análises, Mercado e Conferir, que já estão no Plano.', 'melhoria'],
    ['Patrimônio do caixa acerta sozinho', 'Quando a carteira muda, o patrimônio que o caixa guarda segue sozinho (com Desfazer), em vez de o Conferir pedir para você copiar.', 'melhoria'],
    ['Token e conector sem digitar nada', 'O app pergunta ao servidor a validade do token do GitHub e se o Claude direto está ligado. Não precisa mais digitar a data, e um celular novo já sabe que o conector está ligado.', 'melhoria'],
    ['Instruções: só o texto curto', 'Com o Claude direto ligado, o Projeto precisa só do texto curto (menu › Instruções do Projeto). Cole uma vez e nunca mais precisa recolar quando as instruções mudarem.', 'melhoria'],
    ['Textos mais claros', '"Menor saldo R$ X no dia N" no topo do Mês, "O salário fecha o mês?" no Mais e o ritmo do gasto dizendo "R$ X abaixo do ritmo". Importar arquivo e os documentos da carteira foram para Configurações › Suporte.', 'melhoria'],
  ],
  '12.4.6': [
    ['Nada grudado, no app inteiro', 'Passamos tela por tela, no celular e no computador. Saíram 4 lugares onde as coisas se encostavam: os botões + Entrada, + A pagar e + Investir em cima do Extrato (Mês), os cartões de cima e o aviso "Só com o salário" (Plano), a legenda do mapa e os botões (Patrimônio) e os botões da folha de um parcelamento. E o app agora confere sozinho, em todas as telas, que nada encosta em nada.', 'correcao'],
    ['Nomes inteiros no celular', 'No Mês › Conta, o botão Paguei/Recebi passou para baixo do valor. Assim o nome da conta usa a largura toda e não quebra mais em 3 ou 4 linhas (ex.: "13º salário — 2ª parcela").', 'correcao'],
  ],
  '12.4.5': [
    ['Tirar investimento zerado', 'Em + → Atualizar valores, o investimento que zerou (você não tem mais) pode sair da lista: no celular, arraste a linha para o lado; no computador, toque em "Tirar da carteira". Ele sai quando você salva, com Desfazer, e continua no histórico dos meses passados.', 'nova'],
    ['Sem zoom', 'O app não aumenta mais a tela quando você encosta dois dedos ou toca duas vezes, como um aplicativo normal.', 'melhoria'],
  ],
  '12.4.4': [
    ['13º não volta em janeiro', 'Entradas que não se repetem (13º, férias, PPR, bônus, dividendos, ajuste com o banco) agora só trocam de valor quando você edita: o app não pergunta mais "só neste mês" e não deixa a entrada aparecer de novo no mês seguinte. Salário e contas fixas continuam como antes.', 'correcao'],
    ['Histórico sem linha repetida', 'A mesma anotação no mesmo dia entra uma vez só no histórico de atualizações.', 'correcao'],
  ],
  '12.4.3': [
    ['Levar para o Claude: um pedido só', 'Fora do fechamento do mês, o Levar para o Claude não tem mais três botões (Caixa, Carteira e Plano). Agora é um pedido só: numa conversa do Projeto "Vida financeira", o Claude lê tudo pelo conector e faz a análise do dia completa, com o caixa, a carteira (a análise 360) e o plano cruzados. O fechamento do mês continua nas três etapas.', 'melhoria'],
  ],
  '12.4.1': [
    ['Mexer ou não mexer na carteira', 'O Claude agora só sugere tirar dinheiro de um investimento para pôr em outro com a conta mostrada antes: quanto ganha por ano depois de imposto e taxas, o que se perde (dinheiro preso, imposto agora) e para qual objetivo serve. Se o ganho for menor que 1% ao ano e não houver motivo de risco ou de objetivo, a resposta é não mexer.', 'melhoria'],
  ],
  '12.4.0': [
    ['O Detalhes voltou, melhor', 'No topo do Mais (e no fim do Mês e do Patrimônio) está o Detalhes: a fatura por dentro, item a item; as faturas mês a mês; quanto cada investimento ganhou ou perdeu desde a compra; quanto das contas os dividendos pagam; a parte em dólar mês a mês; e quanto dá para sacar e em quanto tempo. Agora é feito pelo próprio app, com busca, e cada assunto num quadro separado.', 'nova'],
  ],
  '12.3.4': [
    ['Quadros separados', 'No Mês › Conta, os quadros de Entradas, Saídas e Investimentos ficavam grudados um no outro. Agora têm espaço entre eles, o mesmo das outras telas. E o app passou a conferir sozinho, em todas as telas, no celular e no computador, que nenhum quadro encosta no outro.', 'correcao'],
  ],
  '12.3.3': [
    ['Arrumação por dentro (3)', 'Saíram do estilo do app 186 regras que não desenhavam mais nada (sobras das telas antigas). Conferimos 54 fotos das telas, no celular e no computador, antes e depois: todas iguais.', 'melhoria'],
  ],
  '12.3.2': [
    ['Arrumação por dentro (2)', 'O arquivo principal do app foi dividido em partes menores (lembretes, categorias, ferramentas do menu, ajuda e levar para outro aparelho). Por fora nada muda: fica mais fácil mexer sem quebrar outra coisa.', 'melhoria'],
  ],
  '12.3.1': [
    ['Arrumação por dentro', 'O jeito de escrever os valores em reais agora fica num lugar só do app. Por fora nada muda: é para não aparecer um valor escrito de um jeito numa tela e de outro em outra.', 'melhoria'],
  ],
  '12.3.0': [
    ['Sem o Detalhes', 'O botão Detalhes, no fim das telas, saiu: ele repetia a leitura antiga do painel do Claude, que vocês não usavam mais. Tudo o que importa já está nas telas.', 'melhoria'],
    ['Contas a pagar', 'No Mês, "O mês inteiro" abre o Extrato do mês e "Ver todas" mostra a lista inteira ali mesmo, sem sair da tela.', 'melhoria'],
    ['Simular os próximos meses', 'A simulação dos próximos 12 meses agora é o "E se" do Mais, e a conferência com o saldo do banco é a do Mês (vista Linha).', 'melhoria'],
    ['Fatura com letra grande', 'Com a letra do celular maior, a legenda da fatura (Parcelas, Fixos, Gastos do mês) passa para duas colunas em vez de sair da tela.', 'correcao'],
  ],
  '12.2.1': [
    ['Aviso se a projeção ficar incompleta', 'Se um painel novo do Claude vier com um jeito diferente de calcular, e o app não conseguir incluir o salário que muda, o 13º e o PPR ou as recorrentes do cartão na projeção, agora você recebe um aviso e isso aparece no Diagnóstico. Antes ficava de fora sem ninguém saber.', 'melhoria'],
    ['Por dentro: mais testes antes de publicar', 'Nada muda nas telas. Os testes do app foram consertados (alguns não rodavam desde a troca de nome do projeto) e agora são conferidos sozinhos antes de cada versão ir para os celulares.', 'melhoria'],
  ],
  '12.2.0': [
    ['Barra nova', 'As 5 abas ficam numa pílula, cada uma do tamanho do nome (Patrimônio cabe inteiro), e o + virou um botão redondo na ponta direita, perto do polegar.', 'melhoria'],
    ['A barra de baixo se mexe', 'O destaque da aba estica e escorre até a aba que você tocou, em vez de pular.', 'melhoria'],
    ['Encolhe em vez de sumir', 'Rolando a tela para baixo, a barra vira uma pílula com a aba atual e o +. Rolando para cima, ou tocando nela, ela abre de novo.', 'melhoria'],
    ['O + entende a tela', 'No Patrimônio e no Plano, o + já abre aporte, resgate, dividendo e valores. "Outros" leva ao de sempre. Ao trocar de aba, um balão diz o que o + faz ali (só nas primeiras vezes).', 'nova'],
    ['O + abre as opções dele mesmo', 'As opções sobem do próprio +, uma em cima da outra, com nome e ícone, a primeira mais perto do polegar.', 'melhoria'],
    ['O "Salvo" aparece na barra', 'Depois de lançar, Salvando, Salvo, Lançar outra e Desfazer aparecem dentro da barra, sem nada flutuando por cima da tela.', 'melhoria'],
  ],
  '12.1.0': [
    ['Antecipar parcelas do cartão', 'Em Mais, o app olha as compras parceladas que ainda têm parcelas pela frente e diz se vale antecipar no app do Itaú: compara o desconto do banco (9,5% ao ano, dá para trocar na tela) com o que o dinheiro renderia na renda fixa até cada parcela vencer, já sem o IR, e confere se o caixa do mês que vem aguenta. Mostra quanto o banco cobraria por cada compra e quanto você ganha ou perde.', 'nova'],
    ['Antecipei no banco', 'Ao tocar num parcelamento, há o botão "Antecipei no app do banco": digite o valor que o Itaú cobrou e as próximas faturas e a projeção ficam sem aquelas parcelas, com o valor pago de uma vez na fatura.', 'nova'],
  ],
  '12.0.0': [
    ['Aba Mais', 'A barra de baixo ganhou a aba Mais, com as ferramentas para agir no mês: o plano do salário, onde pôr a sobra, o "e se", o resumo do mês e o limite do cartão. O menu de sempre continua no ⋯ do topo e tem um atalho no fim do Mais.', 'nova'],
    ['Plano para o salário fechar o mês', 'Em Mais, o app mostra a meta do mês: o salário menos as contas fixas é o máximo para os gastos variáveis (cartão, Pix e o resto). Mostra quanto já foi, quanto vai no ritmo, quanto dá por dia e onde cortar: cada categoria volta para perto do melhor mês dela. Também diz se manter o cartão no limite saudável já basta. Quando falta, a meta aparece no Hoje.', 'nova'],
    ['O limite do cartão antes de lançar', 'Ao lançar uma compra no cartão, antes de salvar, o app diz quanto ela ocupa do limite saudável, quanto ainda cabe (e por dia) e quando o limite recomeça. Se ela passar do limite, avisa em vermelho; se for parcelada, lembra que as outras parcelas ocupam as próximas faturas.', 'nova'],
    ['E se…', 'Em Mais, pergunte "e se eu trocar de emprego?", "e se não vier PPR?" ou "e se eu aportar R$ 500 a mais?": a projeção de 12 meses é refeita na hora, com a conta no fim, o pior dia e o patrimônio daqui a 5 anos, lado a lado com a projeção de hoje. É só simulação: nada é gravado.', 'nova'],
    ['Resumo do mês', 'Do dia 1 ao 7, o Hoje mostra o resumo do mês que acabou: o que foi bem, o que foi mal, os padrões que o app notou e uma ação só para o mês que começa. O resumo inteiro fica em Mais.', 'nova'],
    ['Onde pôr a sobra', 'O app junta o caixa e a carteira: o que sobra de verdade (o pior dia do mês que vem, menos os aportes do plano e uma folga) vira uma sugestão de onde aplicar, pela ordem dos aportes e pelos alvos da estratégia, dizendo qual propósito cada um cumpre. Se a conta for ficar negativa, diz quanto resgatar e de onde. Aparece em Mais e no Plano; a análise 360 do Claude passa a responder o mesmo ponto.', 'nova'],
  ],
  '11.32.1': [
    ['Lançamentos do app só do mês', 'Menu › Lançamentos do app diz "o que foi lançado neste mês", mas mostrava também os meses anteriores (mais de 200 itens). Agora mostra só o mês aberto.', 'correcao'],
    ['A conta do salário, mês a mês', 'No Plano, tocar em "O salário não fechou o mês" agora mostra a conta de cada mês: salário menos contas fixas menos gastos variáveis (cartão, Pix e o resto), e ao lado a sobra do mês com as outras entradas (13º, PPR, dividendos). São duas contas diferentes, e o aviso agora diz "Só com o salário" para não confundir.', 'melhoria'],
  ],
  '11.32.0': [
    ['Computador sem buracos nem linhas esticadas', 'As listas que ocupam a largura toda (como os Próximos do Mês) agora se dividem em duas colunas, com o valor perto do nome. O Hoje e o Mês também se encaixam: no Mês, o calendário fica com "O que o app notou" e os baldes com os Próximos, sem espaço vazio embaixo de nenhum lado.', 'melhoria'],
    ['Gasto livre explicado', 'Em Plano › Como estamos, o Gasto livre agora diz "acima do ritmo: sai da sobra" (em vermelho) ou "abaixo do ritmo: sobrando", em vez de um "+R$" que não dizia se era bom ou ruim.', 'melhoria'],
  ],
  '11.31.0': [
    ['Quadros que se encaixam no computador', 'No computador, as duas colunas não deixam mais um buraco embaixo de um lado: o app mede cada quadro e coloca na coluna mais curta. Quando um quadro sozinho deixaria espaço vazio, ele abre na largura toda. Vale para o Plano, o Patrimônio e o Mês, e se arruma de novo quando você abre um "Ler mais" ou muda o tamanho da janela. No celular nada muda.', 'melhoria'],
  ],
  '11.30.0': [
    ['O app nota padrões', 'O Lastro agora compara o mês com o histórico de vocês e conta o que notou: a categoria que passou do normal ou está no ritmo de passar, a que sobe (ou cai) há 3 meses, quantas vezes e onde vocês mais compram, a conta fixa que veio acima ou abaixo da média, a compra que se repete todo mês e não está nas recorrentes, e quantos meses o salário não fechou o mês (esse fica também no Plano). Os três mais importantes aparecem no Hoje, em "O app notou"; a lista inteira fica no Mês. Toque num deles para ver mês a mês.', 'nova'],
  ],
  '11.29.2': [
    ['"Aguardando envio" resolve sozinho', 'Quando um envio para a família falhava (sem internet ou o GitHub fora do ar) e o app trancava em seguida, a faixa "Aguardando envio" podia ficar horas na tela. Agora o app tenta de novo sozinho ao destrancar, ao voltar para ele e quando a internet volta.', 'correcao'],
  ],
  '11.29.1': [
    ['Os propósitos da carteira', 'O veredito da análise agora julga a carteira pelos quatro propósitos dela, um por um: diversificar, proteger diante do cenário brasileiro, crescer o patrimônio e ter liquidez (reserva à mão sem vender no prejuízo), dizendo se cada um está sendo cumprido e por quê. Aparece em Plano › Mercado hoje.', 'melhoria'],
  ],
  '11.29.0': [
    ['Análise completa da carteira', 'Toda análise da carteira que o Claude grava agora é completa: o mercado do dia (Copom e Selic, Fed, contas do governo, inflação, dólar, juros, bolsa, FIIs, bolsas lá fora, ouro e cripto), como a sua carteira foi, cada investimento linha por linha, o efeito no plano, o que fazer e um veredito final: o cenário está promissor, pede cautela ou está ruim para você, e se a carteira está indo bem ou não, sempre explicando o porquê. Se faltar uma parte, o Claude não consegue gravar até completar.', 'nova'],
    ['Mercado hoje', 'Em Plano, acima do Mercado, a nova seção Mercado hoje mostra o veredito no topo, um cartão por assunto (toque para ler tudo e ver a fonte), o resumo da carteira e do plano e a lista do que fazer. Cada investimento mostra se foi bem ou mal.', 'nova'],
  ],
  '11.28.0': [
    ['Atualiza sozinho', 'Ao abrir o Lastro em qualquer aparelho, a versão mais nova da família entra sozinha, sem o botão Atualizar. Se você estiver no meio de um lançamento, ele espera você terminar. O mesmo vale para a versão nova do app.', 'melhoria'],
    ['Lançar outra', 'Depois de lançar um gasto no cartão (ou um Pix), o aviso de salvo traz o botão Lançar outra: abre o formulário vazio, na mesma data, para seguir lançando.', 'nova'],
    ['Menos avisos', 'O aviso "Enviado para a família" saiu: o envio é automático e só aparece se der problema. As confirmações de apagar continuam.', 'melhoria'],
  ],
  '11.27.0': [
    ['Descrições que você já usou, em todo aparelho', 'Ao lançar um gasto, as descrições que você já usou aparecem em botões logo abaixo do campo, filtrando enquanto você digita. Um toque preenche a descrição e a categoria. Elas vão junto com os dados: o que você lançou no celular aparece no computador também.', 'melhoria'],
    ['Hoje, ontem e anteontem', 'Acima da data dos lançamentos agora há os botões Hoje, Ontem e Anteontem. Para outro dia, toque na data como antes.', 'melhoria'],
  ],
  '11.26.1': [
    ['Organizar sem sair da tela', 'Ao arrastar um investimento em Atualizar valores (ou a faixa do Hoje), a tela de organizar continua aberta e sem o aviso de "Salvo" a cada troca. A ordem vai para os outros aparelhos do mesmo jeito.', 'correcao'],
  ],
  '11.26.0': [
    ['A ordem vale em todos os aparelhos', 'A ordem que você arrasta em Atualizar valores e na faixa do Hoje agora vai junto com os dados: aparece igual no celular, no computador e no celular do Rafael. Na primeira vez, arraste uma vez no aparelho com a ordem que você quer.', 'correcao'],
    ['Carteira sem erro na estratégia', 'O painel da carteira dava erro ao ler a estratégia (prioridade de aporte e o que evitar resgatar), desde que ela passou a citar cada investimento pelo nome. Isso deixava de fora pedaços da análise e o simulador de aporte. Agora ele lê normalmente.', 'correcao'],
  ],
  '11.25.0': [
    ['Pago fica no dia em que você pagou', 'Ao marcar uma conta como paga (ou uma entrada como recebida), ela fica com a data de hoje, o dia do pagamento. Antes, uma conta que vencia no sábado e foi paga na segunda voltava para o sábado. O vencimento de sempre continua igual nos próximos meses e, se você desmarcar, ela volta para ele. No Paguei e na edição da conta dá para escolher outra data.', 'correcao'],
  ],
  '11.24.0': [
    ['13º e PPR todo ano', 'A projeção passa a contar o 13º (as duas parcelas) e o PPR em todos os anos que vêm, no mesmo mês e com os valores de 2026, até você mudar de emprego ou o Claude atualizar os valores. Vale nos 12 meses e na projeção de 5 anos, que antes não tinha nenhum dos dois.', 'melhoria'],
  ],
  '11.23.1': [
    ['Barra de baixo sem animação extra', 'A marca da aba aberta aparece na hora, sem esmaecer, como pede a regra de "reduzir movimento" do app. Nada muda no que aparece.', 'correcao'],
  ],
  '11.23.0': [
    ['Salário e entradas dos próximos meses na projeção', 'Mudou o salário só deste mês, só dos próximos ou de um mês que vem, ou agendou uma entrada (ex.: uma venda em março)? A projeção dos 12 meses e o mês futuro no Mês já contam com isso na hora, sem esperar o fechamento. Conta que você tirou "só deste mês" volta nos meses seguintes, e a que não se repete mais sai deles.', 'melhoria'],
    ['Recorrente fora só deste mês', 'Quando uma recorrente do cartão fica fora só desta fatura, o painel não a soma mais nos fixos: o gasto do mês e os blocos da fatura ficam certos. As próximas faturas continuam com ela.', 'correcao'],
    ['Cobrança em dobro', 'Se a mesma loja aparece duas vezes na fatura aberta com o mesmo valor e até 3 dias de diferença, o Lastro avisa no Mês › Cartão, no Hoje e no Plano. Confira na fatura do Itaú; se foi cobrada uma vez só, apague a repetida.', 'nova'],
  ],
  '11.22.0': [
    ['Barra de baixo equilibrada', 'Hoje, Mês, Patrimônio e Plano ocupam o mesmo espaço na barra, e a aba aberta fica marcada só atrás do ícone, do mesmo tamanho em todas (antes o Patrimônio ficava maior e encostava no ＋).', 'correcao'],
    ['Tela de abrir centralizada', 'O "Boa noite" saiu de cima dos círculos e, quando o Lastro pede a senha, a marca, a saudação e o campo ficam juntos no meio da tela, no celular e no computador.', 'melhoria'],
  ],
  '11.21.0': [
    ['Organizar com movimento', 'Ao segurar a alça, o item sobe e segue o dedo; os outros deslizam para abrir espaço, o celular vibra de leve a cada troca e, ao soltar, ele assenta no lugar. Perto da borda a lista rola sozinha. Vale no Hoje e em Atualizar valores.', 'melhoria'],
  ],
  '11.20.1': [
    ['Atualizar valores abre de novo', 'O botão Atualizar valores (Patrimônio) voltou a abrir a lista dos investimentos, na ordem do Itaú. E Aporte, Resgate e Dividendo voltaram a mostrar os investimentos para escolher.', 'correcao'],
  ],
  '11.20.0': [
    ['Fechar o caixa igual a fechar a carteira', 'Com o conector ligado, o fechamento do caixa não pede mais para baixar e importar arquivo: o Claude grava o mês novo, ele aparece no Hoje em Fechamento pronto e vai para a família quando você toca em Aplicar — como a carteira.', 'melhoria'],
    ['Organizar funciona', 'Segurar a alça e arrastar agora move o item até onde você soltar (antes ele andava uma casa e parava). Vale no Hoje e na ordem dos investimentos.', 'correcao'],
    ['Data de todas as compras parceladas', 'Parcelas sem data (Samsung, Leiturinha, Lojas Paludo, New Brasil) mostram o mês da compra, calculado pelo número da parcela — ex.: Samsung 18/21 → compra jun/25. As duas compras da Samsung não se confundem mais.', 'correcao'],
    ['Detalhes em duas colunas e barra alinhada', 'No computador, os Detalhes usam duas colunas como as outras telas, e o Lançar fica alinhado com Hoje, Mês, Patrimônio e Plano.', 'melhoria'],
  ],
  '11.19.1': [
    ['Topos com o dia de hoje', 'Quando o mês ainda não foi fechado depois da virada, o topo do Mês e do Patrimônio contavam como "a liquidar" aportes que o banco já tinha tirado da conta, e o Plano mostrava como próximo um passo de data já passada. Agora todos usam o dia de hoje, como o Conferir com o banco.', 'correcao'],
  ],
  '11.19.0': [
    ['Mês mais leve', 'A tela do Mês abre de 3 a 5 vezes mais rápido: a fatura do cartão agora é conferida uma vez só, em vez de uma vez para cada categoria. Nada muda no que aparece.', 'melhoria'],
  ],
  '11.18.0': [
    ['Levar a configuração para outro aparelho', 'Em menu ⋮ → Configurações → Levar para outro aparelho, o Lastro mostra um código de 6 números. No outro aparelho (aberto com a senha da família): Configurações → Trazer de outro aparelho e digite o código. Vão juntos a publicação, o Itaú e a Binance, cifrados. O código vale 10 minutos e uma vez só.', 'nova'],
  ],
  '11.17.0': [
    ['Ideias de qualquer aparelho', 'Ideias e feedback (menu ⋮) agora chegam à lista do Claude de qualquer aparelho — o celular do Rafael ou um computador sem o token do GitHub. Vão cifradas com a senha da família; sem internet, ficam guardadas e vão na próxima.', 'nova'],
  ],
  '11.16.0': [
    ['"Tudo do painel" virou Detalhes', 'No fim de cada tela, Detalhes traz tudo o que o Claude escreveu. Agora tem uma busca e atalhos para cada assunto, que ficam no topo enquanto você rola.', 'melhoria'],
    ['Sem número repetido', 'Os Detalhes não repetem mais o saldo da conta, as categorias e as recorrentes, que já estão no Mês. O saldo que aparece lá é o mesmo do topo.', 'correcao'],
    ['Categorias em português', 'Mercado, Academia, Eletrônicos, Suplementos… em todo o app, inclusive no que vem do painel do Claude. Nada muda no que fica gravado.', 'melhoria'],
    ['Ver todas as categorias no Mês', 'Em Por categoria, "Ver todas" abre a lista ali mesmo, com toque em cada uma.', 'melhoria'],
  ],
  '11.15.0': [
    ['Organize a faixa do Hoje', 'No Hoje, toque em Organizar (embaixo dos quatro quadros: Na conta, Cartão, Investido e Plano), segure a alça e arraste cada quadro para onde quiser. Toque em Pronto. A ordem fica guardada neste aparelho.', 'nova'],
  ],
  '11.14.0': [
    ['Trava mais longa no computador', 'No computador, o Lastro tranca depois de 15 minutos com a janela escondida (no celular continua 1 minuto) e também depois de 30 minutos sem mexer no mouse ou no teclado com ele aberto.', 'melhoria'],
    ['Plano com as análises abertas', 'O Plano mostra só as análises do Claude dos últimos 30 dias. As antigas e as resolvidas ficam em Anteriores.', 'melhoria'],
    ['Nomes iguais em todo o app', 'Os textos de ajuda e avisos agora falam em Hoje, Mês, Patrimônio e Plano, como as abas.', 'correcao'],
  ],
  '11.13.0': [
    ['Toque na categoria e veja as compras', 'No Mês (Categorias e Cartão › Por categoria), toque numa categoria — como Mercado — e aparecem as compras, parcelas e recorrentes dela, da mais recente para a mais antiga. Toque numa compra para corrigir.', 'nova'],
    ['Recorrentes do cartão editáveis', 'No Mês › Cartão aparecem todas as recorrentes (antes só 3), do dia mais recente para o mais antigo. Toque para mudar o valor ou cancelar.', 'melhoria'],
    ['Revisão das assinaturas', 'A revisão ficou no visual do app: o valor aparece uma vez só, o botão Usamos fica marcado e Mudar ou cancelar abre o editor.', 'correcao'],
  ],
  '11.12.0': [
    ['Cartão do mais recente para o mais antigo', 'Como na planilha: nas próximas faturas, compras e parcelas juntas, da compra mais recente para a mais antiga (com a data da compra), e as recorrentes do dia mais recente para o mais antigo.', 'melhoria'],
    ['Cartão no mês que vem', 'No Mês, ao escolher dezembro (ou outro mês futuro), aparece também a fatura daquele mês: compras já feitas, parcelas e recorrentes.', 'nova'],
    ['Data das parcelas', 'Uma compra parcelada feita depois do fechamento (como a de 01/12) aparecia com a data do ano passado. Corrigido, e as parcelas novas guardam a data da compra.', 'correcao'],
  ],
  '11.11.0': [
    ['Hoje: o cartão mostra onde a fatura fecha', 'Na faixa do Hoje, o Cartão mostra a fatura e onde ela fecha no ritmo de hoje (o quanto ainda dá para gastar é o número grande de cima).', 'melhoria'],
    ['Desde a última vez', 'Ao abrir, o Hoje mostra o que mudou desde a sua última visita neste aparelho: o investido, a conta e quantos lançamentos e atualizações houve.', 'nova'],
    ['Aviso de automático parado', 'Se o Itaú ou a Binance ficarem mais de 3 dias sem atualizar, o Hoje avisa e diz o que fazer (inclusive quando este aparelho não está ligado a eles).', 'nova'],
    ['Como a conta fica em cada dia', 'Nos próximos dias, embaixo de cada um, aparece como a conta fica depois dele — o negativo aparece em vermelho antes de chegar.', 'nova'],
    ['Plano que parece feito', 'Um passo do plano que já tem um aporte ou resgate parecido lançado aparece como "parece feito", em vez de atrasado. Toque no círculo para marcar.', 'melhoria'],
  ],
  '11.10.0': [
    ['Carteira × CDI', 'No Patrimônio, quando o Claude gravar a rentabilidade do app do Itaú (mande os prints da tela Rentabilidade no Projeto Vida financeira), aparece quanto a carteira rendeu, quanto o CDI rendeu e a porcentagem do CDI, com o gráfico mês a mês.', 'nova'],
  ],
  '11.9.0': [
    ['Investimentos na ordem do Itaú', 'Em Atualizar valores (e na tela do Itaú automático), os investimentos vêm em grupos como no app do banco: investimentos alternativos, fundos, ações e Tesouro Direto, do grupo que mais vale para o que menos vale, e a Binance no fim. Segure a alça ⋮⋮ e arraste para pôr na ordem que quiser.', 'nova'],
    ['Onde está o dinheiro mais legível', 'Os quadros continuam, com letras menores, e embaixo deles uma legenda com a cor, a porcentagem e o valor de cada classe — inclusive as pequenas, como ouro e cripto.', 'melhoria'],
    ['A liquidar na virada do mês', 'Um aporte do fim do mês que ainda está liquidando continua contando em "Na conta hoje" e no Conferir com o banco nos primeiros dias do mês seguinte.', 'correcao'],
  ],
  '11.8.0': [
    ['O dinheiro a caminho igual em todo o app', 'O aporte que o banco ainda não tirou da conta continua em "Na conta hoje" (no Mês e no Hoje), com o dia em que sai. O "Conferir com o saldo do banco" também conta com ele, então não lança mais um ajuste errado. E o resgate que ainda não caiu na conta continua no patrimônio líquido.', 'correcao'],
    ['Hoje com o principal de cada aba', 'Logo abaixo da frase do dia: quanto está na conta, a fatura do cartão e quanto ainda cabe, o investido e os passos do plano. Toque em um para ir à aba.', 'nova'],
    ['Duas colunas alinhadas', 'No computador, as duas colunas começam na mesma altura, os títulos têm o mesmo tamanho e os próximos dias usam a linha toda.', 'melhoria'],
  ],
  '11.7.0': [
    ['A liquidar, como no banco', 'No Patrimônio, o que você comprou e o banco ainda não mostra aparece em "A liquidar", com o dia em que entra (Tesouro 1 dia útil, ETF e FII 2). Resgate que ainda não caiu na conta também aparece, com o dia do crédito. O total do patrimônio continua contando tudo.', 'nova'],
    ['Duas colunas no computador', 'Em tela larga (notebook), as telas usam duas colunas: no Hoje a lista ao lado do ritmo do gasto, no Mês o calendário ao lado dos três baldes, no Patrimônio o mapa ao lado do futuro. No celular nada muda.', 'nova'],
  ],
  '11.6.6': [
    ['O Claude deixa o ajuste pronto', 'Quando o Claude vê algo para corrigir (uma data, um valor, uma conta paga ou não), ele mesmo deixa pronto, em vez de pedir para você mudar à mão. No Hoje aparece "Mudanças do Claude prontas": confira e toque em Aplicar. Nada vai para a família antes disso.', 'nova'],
    ['Sem escolher modo', 'Você não precisa mais dizer o modo (caixa, carteira, plano) para o Claude: é só pedir o que quer, que ele descobre.', 'melhoria'],
  ],
  '11.6.5': [
    ['Valor de um mês futuro na projeção', 'O valor que você informa para uma conta fixa num mês que vem (ex.: IOF e Internet de dezembro) agora aparece na hora na projeção. Antes ficava guardado, mas a projeção só usava depois do fechamento.', 'correcao'],
    ['Mudar para os próximos meses', 'Mudar o valor de uma conta fixa "neste e nos próximos" ou "só nos próximos" agora muda também os meses que vêm na projeção.', 'correcao'],
    ['Média de 3 meses', 'Nas contas que variam (luz, gás, internet, IOF), os meses que vêm passam a usar a média dos últimos 3 meses pagos. Ela começa a contar a partir deste fechamento (novembro é o primeiro mês). Você continua podendo mudar qualquer mês à mão.', 'nova'],
  ],
  '11.6.4': [
    ['Fechar sem sair do lugar', 'Abrir uma compra, uma conta ou qualquer janelinha e fechar sem salvar (tocando fora, no X ou no voltar) agora deixa você na mesma tela e no mesmo ponto da rolagem. Antes, vindo do "Tudo do painel" do Cartão, fechar levava para o Mês.', 'correcao'],
  ],
  '11.6.3': [
    ['Na conta hoje = o que está no banco', 'No Mês, o número de cima agora conta só o que já foi pago ou recebido. Antes ele somava também o que estava "a receber" até hoje, então marcar uma entrada como recebida e depois voltar para "a receber" não mudava nada — e não batia com o banco.', 'correcao'],
  ],
  '11.6.2': [
    ['Itaú e Binance', 'No Patrimônio, embaixo do total, agora só as duas corretoras: o Tesouro Direto entra no Itaú, que é onde ele está.', 'correcao'],
    ['Hoje sem conselho contraditório', 'Quando os aportes do plano deixam o mês que vem negativo, o Hoje pede para rever os aportes e não manda mais investir o aporte do mês ao mesmo tempo.', 'correcao'],
    ['Aviso do negativo no tempo certo', 'No Mês, depois que os dias no negativo passam, o aviso diz que a conta ficou no negativo e que vai se repetir no mês que vem.', 'correcao'],
    ['Etiquetas mais claras', 'No Patrimônio: "Carteira pede atenção" e "89% fiel ao alvo", em vez de "Atenção" e "89% fiel" soltos.', 'melhoria'],
    ['Telas de entrada', 'O texto pequeno do alto ("Lastro · família") voltou para cima do título; estava espremido no canto.', 'correcao'],
  ],
  '11.6.1': [
    ['Gráfico do ritmo sem letras encavaladas', 'No Hoje, perto do fim do mês, o dia de hoje não cai mais em cima do último dia no eixo do gráfico do ritmo do gasto livre.', 'correcao'],
  ],
  '11.6.0': [
    ['Abertura mais limpa', 'Na tela de abrir o Lastro, o ícone aparece sem o fundo quadrado: só o pássaro e o anel, soltos dentro dos arcos.', 'melhoria'],
    ['Quanto a carteira vale hoje', 'No Patrimônio, a linha "Hoje, pelas cotações" mostra o valor estimado de agora e quanto mudou. Toque para ver ativo por ativo.', 'nova'],
    ['O aporte do mês no Hoje', 'Quando chega o dia em que o aporte do mês cabe sem apertar a conta, ele aparece entre as coisas para fazer, com o Investir já preenchido.', 'nova'],
    ['Faturas futuras completas', 'Ao tocar numa fatura futura (Mês › Cartão), aparecem também as assinaturas, uma por linha, e as compras que já caem nela.', 'melhoria'],
  ],
  '11.5.0': [
    ['Uma interface só', 'A Meia-noite agora é a única interface do Lastro: o código das anteriores (Brasa e Carvão) saiu. Nada muda na tela — o app fica mais leve e mais fácil de cuidar.', 'melhoria'],
    ['Configurações mais curtas', 'Saíram as chaves de interface e o Organizar o Início (ele só valia para o Início antigo).', 'melhoria'],
    ['Escuro sempre', 'Com o computador no modo claro, as folhas (menu, lançar, detalhes) agora abrem com o mesmo fundo escuro do celular.', 'correcao'],
  ],
  '11.4.0': [
    ['Lastro de cara nova: Meia-noite', 'A interface nova agora é a de todo mundo: azul-noite, com quatro abas — Hoje (o resumo do dia e quanto dá para gastar), Mês (conta e cartão juntos), Patrimônio e Plano.', 'nova'],
    ['Ícone novo', 'O mesmo pássaro de origami, agora em azul e coral. No celular, o ícone troca quando o Chrome atualizar o app (até um dia).', 'nova'],
    ['Letra nova', 'Textos e números com a fonte Manrope, mais fácil de ler.', 'melhoria'],
    ['Se precisar da anterior', 'Menu ⋮ → Configurações → Interface Meia-noite: desligue para voltar à anterior por um tempo.', 'melhoria'],
  ],
  '11.3.2': [
    ['Cartão de cima inteiro no computador', 'Na Meia-noite, no computador, o conteúdo não sobe mais por cima do cartão do número (cortava a borda de baixo) e saiu a marca laranja antiga que aparecia cortada no canto.', 'correcao'],
  ],
  '11.3.1': [
    ['App instalado igual ao site', 'A barra de cima da janela do app instalado agora acompanha a interface (azul-noite na Meia-noite) e não fica mais bege com o Windows claro.', 'correcao'],
    ['Atualiza sem fechar', 'A janela do app no computador agora procura a versão nova sempre que você volta para ela, sem precisar fechar e abrir.', 'correcao'],
  ],
  '11.3.0': [
    ['Meia-noite: o Plano', 'Na interface em teste, a quarta aba é o Plano: os 5 números do consultor (poupança, patrimônio, reserva em meses, cartão e gasto livre), para onde vai a sobra do mês e os potes das metas.', 'nova'],
    ['A sobra confere com o caixa', 'O Plano soma os aportes que faltam e avisa se eles deixam a conta negativa no mês que vem — e sugere quanto adiar.', 'nova'],
    ['Decisões numa linha do tempo', 'Os passos do plano em Agora, Esta semana e Depois, com o Feito em cada um, e o que o Claude notou (estratégia, conta parada, orçamento, vencimento da fatura, come-cotas). A nota de saúde saiu.', 'melhoria'],
  ],
  '11.2.0': [
    ['Meia-noite: o Patrimônio', 'Na interface em teste, a Carteira virou Patrimônio. No topo, um mapa: cada tipo de investimento do tamanho do que vale, dizendo se está acima ou abaixo do alvo — toque num para ver os ativos dele.', 'nova'],
    ['O que mudou no mês', 'Um gráfico em degraus mostra de onde veio a diferença: resgates, aportes e o mercado. Assim dá para ver se uma queda foi resgate ou prejuízo.', 'nova'],
    ['Para onde vai, com o 13º', 'A linha do patrimônio do último ano e a projeção até daqui a 5 anos. Ligue "Investir o 13º e o PPR" para ver a diferença.', 'nova'],
    ['Come-cotas avisado', 'Em maio e novembro, o app avisa o dia do come-cotas nos fundos de renda fixa: o valor líquido cai um pouco, e é imposto, não perda.', 'melhoria'],
  ],
  '11.1.0': [
    ['Meia-noite: o Mês', 'Na interface em teste, Caixa e Cartão viraram uma tela só, o Mês. Abre no calendário, com o saldo de cada dia (toque num dia com ponto para ver o que entra e sai). Também tem a linha e os 12 meses.', 'nova'],
    ['O mês em três baldes', 'Fixo (o que já está comprometido), Livre (o gasto do dia a dia) e a Sobra, com a taxa de poupança do mês.', 'nova'],
    ['Aviso do cheque especial', 'Se a conta fica no negativo porque a fatura vence antes do dinheiro entrar, o Mês avisa e sugere o melhor dia de vencimento.', 'nova'],
    ['Cartão dentro do Mês', 'Na Meia-noite o Cartão saiu da barra: está no Mês, no filtro Cartão, com tudo o que tinha (faturas, compras, recorrentes). Categorias avisam antes de passar do orçamento.', 'melhoria'],
  ],
  '11.0.0': [
    ['Lastro 11 em teste: a Meia-noite', 'A repaginação nova começou. Em Configurações, ligue "Interface Meia-noite (em teste)" para ver: cores azul-noite e coral, a barra com Hoje, Mês, Cartão e Patrimônio, e o Hoje novo. Quem não ligar continua com o app de sempre.', 'nova'],
    ['Livre de verdade', 'Na Meia-noite, o número grande do Hoje é o que dá para gastar sem mexer no que já tem destino: o que ainda cabe no cartão. Se os aportes do plano passarem do caixa do mês que vem, ele avisa. Toque no número para ver o porquê.', 'nova'],
    ['Hoje como briefing', 'Uma frase do dia, até 3 coisas para fazer hoje (a mais urgente primeiro), o ritmo do gasto livre e os próximos dias — cada um abre o detalhe.', 'melhoria'],
  ],
  '10.2.0': [
    ['Hoje novo', 'O Hoje virou um resumo do app inteiro: a leitura do dia (como o mês fecha e o que pede cuidado), o Caixa, o Cartão e a Carteira em três cartões coloridos que deslizam, a agenda dos próximos dias (toque num dia para ver o que entra e sai), o que fazer e para onde vai a conta no próximo ano.', 'nova'],
    ['Saldo de hoje certo', 'O Hoje mostra o saldo da conta de hoje pela agenda do mês, não o último saldo do banco lançado.', 'correcao'],
  ],
  '10.1.0': [
    ['Tudo do painel por assunto', 'No topo, os assuntos de cada tela com o número que resume cada um (na Carteira: desempenho, renda, estratégia, liquidez, futuro e plano). Toque num deles para ir até lá. Embaixo, os blocos do Claude já abertos, sem a lista de títulos para tocar um a um. Nada sumiu.', 'melhoria'],
    ['Listas com barra', 'Listas de valores do painel (resgates por mês, por exemplo) mostram uma barra do tamanho de cada valor: dá para comparar de relance.', 'melhoria'],
  ],
  '10.0.1': [
    ['Itaú, Binance e o resto fecham com o total', 'Embaixo do total da Carteira, o que não está ligado ao Itaú nem à Binance aparece à parte (os Tesouros de novembro estavam de fora).', 'correcao'],
    ['Ativo novo liga sozinho ao Itaú', 'Comprou um investimento novo? Na atualização do Itaú ele é ligado sozinho pelo nome. O que não tiver par vira aviso com "Ligar", e dá para marcar "está em outro lugar".', 'nova'],
    ['Data dos valores da Carteira', 'O topo da Carteira mostra a data dos valores (a última atualização), não a data oficial do último fechamento.', 'melhoria'],
  ],
  '10.0.0': [
    ['Lastro 10: o Carvão é a interface', 'A interface nova agora é a do app para os dois celulares, sem precisar ligar nada. Se precisar, dá para voltar à anterior por um tempo em Configurações.', 'nova'],
    ['Roteiro da carteira mais claro', 'Os passos que faltam agrupados pelo dia (com quanto falta para ele), cada um com o valor e o ✓ de feito; os já feitos numa linha só.', 'melhoria'],
    ['Projeção de cada ativo', 'Na Carteira, além do total, a projeção de cada investimento com a taxa e a premissa. O Claude passa a calcular no próximo fechamento da carteira.', 'nova'],
    ['Tudo do painel mais enxuto', 'Assuntos iguais numa linha só (consumo de patrimônio e aportes; eficiência e custo médio da renda fixa; variação e termômetro). Bloco que vier sem dados diz isso, em vez de abrir em branco.', 'melhoria'],
    ['No computador também', 'Na tela larga, a barra vira uma coluna à esquerda com o Lançar, e as telas ficam numa coluna de leitura no centro.', 'nova'],
    ['Próximas faturas com a parcela certa', 'Cada fatura futura mostra o número da parcela daquele mês (antes repetia o de agora).', 'correcao'],
    ['Mudar o valor de uma parcela', 'Numa compra parcelada: "Mudar o valor de uma parcela" — só esta, esta e as próximas ou só as próximas. O total não precisa ser redigitado.', 'nova'],
    ['Data das compras parceladas', 'No parcelamento do cartão, o campo "Data da compra" (com o ano). Se a data não bater com o número da parcela, o app avisa.', 'nova'],
    ['Passou do limite do cartão', 'No Hoje, quando a fatura passa do limite, o bloco mostra quanto passou (em vez de "cabe R$ 0"). O topo do Cartão também.', 'melhoria'],
    ['Valores exatos', 'Os valores das telas novas aparecem com os centavos.', 'melhoria'],
    ['Itaú e Binance na Carteira', 'Embaixo do total investido, quanto está no Itaú e na Binance (aparece depois da próxima atualização automática).', 'nova'],
    ['Ver todos os ativos', 'Todos os cartões acesos, um tom por tipo de investimento. A planilha da fatura agora vem das compras mais novas para as mais antigas.', 'melhoria'],
  ],
  '9.29.1': [
    ['Sem verde no aviso de salvo', 'Na interface nova, o ✓ do aviso "Salvo" agora é âmbar, como o resto do app.', 'correcao'],
  ],
  '9.29.0': [
    ['Interface nova: o que você pediu', 'Abertura só com a marca da digital — toque em qualquer lugar. Barra de baixo alinhada, com o ＋ no centro, e "Investimentos" virou "Carteira".', 'melhoria'],
    ['Tudo do painel refeito', 'Saiu o que as telas já mostram (botões repetidos, destaques, metas, nota, mercado). Os blocos abertos ocupam a largura toda e seguem o desenho novo: números sem caixinhas, avisos em linhas, gráficos sem grade, escolhas em brasa.', 'melhoria'],
    ['Levar para o Claude no lugar', 'Os passos da folha voltaram às proporções certas: o texto ocupa a largura toda e o nome do arquivo fica embaixo.', 'correcao'],
  ],
  '9.28.0': [
    ['Interface nova: gráficos no desenho novo', 'O saldo do mês, a evolução da carteira e os meses fechados ganharam gráficos novos: sem grade, uma linha âmbar que se desenha ao abrir, o ponto de hoje aceso e os valores só onde importam. Tocar ou arrastar continua mostrando cada dia.', 'nova'],
    ['Telas mais enxutas', 'Investimentos: ativos, estratégia com o próximo passo, evolução e renda juntas, metas em linhas e os movimentos numa fileira de ícones. Listas mais curtas no Cartão e no Caixa (com "Ver todas"). Nas Análises, só o que pede atenção aparece aberto — o que está certo vira uma linha.', 'melhoria'],
    ['Mais vida ao tocar', 'Os cartões e as linhas afundam um pouco ao toque, os blocos do Hoje entram em cascata e o ícone da aba acende. No Tudo do painel, as tabelas viraram listas que cabem no celular.', 'melhoria'],
  ],
  '9.27.0': [
    ['Interface nova: o que você pediu', 'Abertura: sem a janela da digital pulando sozinha nem o botão dela — é só tocar na tela. Barra embaixo na ordem de prioridade: Hoje, Caixa, ＋, Cartão e Investimentos; o ⋯ (menu) foi para o topo. Hoje: o saldo do banco em primeiro e, embaixo, as contas a pagar (com o pago) e as últimas compras. Investimentos: cartões menores e "Ver menos" depois do "Ver todos". Cartão: o seletor de mês menor e sem a fatura repetida (o carrossel mostra só as próximas).', 'melhoria'],
    ['Tudo do painel, organizado', 'O Tudo do painel de cada tela virou um índice limpo: os assuntos agrupados (Fatura, Gastos, Parcelas…), uma linha por bloco com um resumo — toque para abrir ali mesmo. Nada sumiu. No menu ⋯, o Caixa saiu (agora está na barra).', 'melhoria'],
  ],
  '9.26.0': [
    ['Interface nova: as telas redesenhadas do zero', 'Com a interface nova ligada, Investimentos, Cartão, Caixa e Análises foram redesenhados do zero no jeito que você escolheu, "Carteira de cartões": o que importa vira um cartão que você desliza — cada ativo com o código grande, cada fatura (a aberta em brasa e as próximas), cada mês dos próximos 12, cada análise do Claude e cada ativo no mercado. Embaixo, barras agora × alvo (estratégia, orçamento por categoria, a nota de saúde), listas com ícone (compras, contas a pagar com o botão de pago, recorrentes) e o que fazer agora. O topo das Análises mostra a nota do mês.', 'nova'],
    ['Nada sumiu: Tudo do painel', 'No fim de cada tela, "Tudo do painel" abre tudo o que o painel do Claude mostra sobre o assunto, inteiro — e "Voltar" volta ao desenho novo.', 'melhoria'],
  ],
  '9.25.0': [
    ['Interface nova: tudo no desenho novo', 'Com a interface nova ligada, todos os cartões por dentro das telas — inclusive os que vêm do painel do Claude — passaram para o desenho Carvão: blocos escuros iguais, títulos menores, linhas com filete, barras finas em âmbar (atenção em laranja, problema em coral), botões em pílula, sem cartão dentro de cartão e sem "Toque para abrir". O Caixa ganhou o saldo da conta no topo, com o pior dia e como o mês fecha, e o que se repetia saiu de dentro.', 'melhoria'],
  ],
  '9.24.0': [
    ['Interface nova: Caixa e Análises', 'Com a interface nova ligada, o Caixa e as Análises também viraram uma leitura só, sem abas — e todo atalho (do Mais, do Hoje ou da busca) rola a tela direto até a parte certa, como "Contas a pagar" ou "Conferir caixa × carteira".', 'nova'],
  ],
  '9.23.0': [
    ['Interface nova: a abertura', 'Com a interface nova ligada, a tela de abrir o Lastro mudou: a marca no anel em brasa, os anéis acendendo um por um, a saudação (bom dia, boa tarde, boa noite) e a digital embaixo — é só tocar. A senha da família continua no link de baixo.', 'nova'],
  ],
  '9.22.0': [
    ['Interface nova: o Mais', 'Com a interface nova ligada, o Mais (⋯ na barra) ganhou no topo o que não está na barra: Caixa (contas a pagar, próximos 12 meses, saldo no banco) e Análises (as do Claude, o mercado e a conferência entre caixa e carteira) — cada um com uma linha dizendo como está, como "3 contas até o fim do mês · próxima 20/11".', 'nova'],
  ],
  '9.21.0': [
    ['Interface nova: Investimentos', 'Com a interface nova ligada (Configurações), Investimentos virou uma leitura só, sem as abas Visão, Alocação, Ativos, Renda e Evolução. No topo, o patrimônio e se a carteira está Saudável, em Atenção ou Fora do plano — com o quanto ela segue a estratégia ("Estratégia 92% fiel"). Embaixo, nesta ordem: o que fazer agora, a estratégia, os seus ativos (toque para aportar, resgatar ou atualizar), a renda e a evolução.', 'nova'],
  ],
  '9.20.1': [
    ['Categorias com cor de novo', 'Os ícones das categorias voltaram a ter cada um a sua cor — e nenhuma é verde: Saúde, Academia, Suplementos, Investimentos, Pix, Serviços e Sítio ganharam cores novas, e uma cor verde que você tenha escolhido antes aparece trocada.', 'melhoria'],
    ['Interface nova: o topo parou de piscar', 'Ao rolar a tela, o topo encolhia, a página pulava e ele voltava a crescer, sem parar. Agora o topo sobe junto com a tela e um cabeçalho fino aparece em cima com o número principal.', 'correcao'],
  ],
  '9.20.0': [
    ['Interface nova: o Cartão', 'Com a interface nova ligada (Configurações), o Cartão virou uma leitura só, sem as abas Fatura, Gastos e Parcelas: a barra do que compõe a fatura e quanto ainda cabe, o ritmo até o fim do mês, as compras (cada uma abre para editar), o gasto por categoria com o orçamento e as próximas faturas.', 'nova'],
  ],
  '9.19.0': [
    ['Interface nova: o Hoje', 'Com a interface nova ligada (Configurações), o Hoje ficou no desenho novo: quatro blocos — fatura, quanto cabe no cartão, saldo no banco e o investido — e, só quando há algo a fazer, até três faixas com o mais urgente primeiro (aporte, passo do plano, conta chegando, fechamento). O ＋ ganhou um desenho novo: o valor grande no centro, as categorias em botões e o botão que já mostra quanto sobra no mês depois do gasto.', 'nova'],
  ],
  '9.18.0': [
    ['Interface nova em teste', 'Em Configurações › Interface nova: o começo da repaginação, com o visual Carvão — o topo escuro com o número em laranja, a tela subindo como uma folha e a barra de vidro com o ＋ no meio. As telas por dentro ainda são as de hoje; mudam nas próximas versões. Dá para desligar quando quiser.', 'nova'],
  ],
  '9.17.2': [
    ['Arrumação por dentro', 'O código do app foi dividido em partes menores (avisos e folhas, Binance, Itaú e conciliação, cada um no seu arquivo). Nada muda no uso: é para as próximas melhorias saírem mais rápido e com menos risco.', 'melhoria'],
  ],
  '9.17.0': [
    ['Fechamento pelo Claude direto', 'Com o conector ligado, as etapas Carteira e Caixa do fechamento são só copiar o pedido: o Claude lê o Lastro, mostra o resumo e deixa o mês novo pronto. Nada vai para a família até você tocar em Aplicar no cartão "Fechamento pronto" do Início (com Descartar e, depois, Desfazer).', 'nova'],
  ],
  '9.16.1': [ // a 9.16.0 não chegou a entrar no ar (montagem falhou: limite de crons)
    ['Resumo da semana', 'Todo domingo às 19h chega o aviso do resumo da semana: quanto saiu nos últimos 7 dias (e se foi mais ou menos que na semana anterior), para onde foi, os maiores gastos, se o mês está no ritmo e o que vence nos próximos 7 dias. Aos domingos ele também fica no topo do Início; nos outros dias, menu ⋮ → Resumo da semana.', 'nova'],
  ],
  '9.15.0': [
    ['Caixa sem números brigando', 'Quando o gráfico do saldo já conta algo que ainda não foi confirmado (ex.: um salário que caiu ontem e ninguém marcou), o destaque avisa quanto é e leva à agenda para confirmar. O "Mínimo" agora é de hoje em diante, igual ao do painel.', 'correcao'],
    ['Prints nas ideias', 'Menu ⋮ → Ideias e feedback: dá para anexar até 3 prints junto da ideia.', 'nova'],
    ['Trocar o endereço do conector', 'Menu → Claude direto: se o link do conector vazar, "Trocar o endereço" cria outro na hora e o antigo para de funcionar.', 'nova'],
    ['Pequenos acertos', 'Nomes de ativos com as siglas certas ("Tesouro IPCA+ 2035"); a renda passiva no Hoje mostra a média de 3 meses quando os dividendos do mês ainda não caíram.', 'melhoria'],
  ],
  '9.14.0': [
    ['"Hoje" no Início', 'O "Para olhar" virou "Hoje": o que pede ação vem primeiro e, quando dá para fazer na hora, a linha tem o botão ao lado — Investir (o aporte do mês, quando já cabe) e Feito (o passo do plano de ação com data nesta semana). Gatilhos da estratégia e a hora de rodar o Plano levam direto para o Claude.', 'nova'],
  ],
  '9.13.0': [
    ['A estratégia manda no app', 'A estratégia que o Claude grava no Plano passa a ser a única fonte: a meta de alocação do painel sai dela sozinha (antes eram três cópias que se desencontravam). Quando ela mudar, o app avisa o que mudou (alvos, ordens, gatilhos), com Desfazer.', 'nova'],
    ['Pausar na ordem dos aportes', 'Carteira › Alocação → Estratégia: cada item da ordem do dinheiro novo tem Pausar/Retomar. O Investir já abre no primeiro item, avisa quando o ativo está fora da ordem ou pausado e, no Resgate, quando a estratégia pede para evitar aquele ativo.', 'nova'],
    ['Gatilhos vigiados', 'Os gatilhos da estratégia com número (dólar, CDI, salário) são conferidos pelo app; quando um dispara, aparece no Hoje com "Levar para o Claude".', 'nova'],
  ],
  '9.12.4': [
    ['Instruções do Projeto que se atualizam sozinhas', 'Com o Claude direto ligado: menu → Instruções do Projeto → "Copiar o texto curto" e cole uma vez no Projeto. O Claude passa a ler as instruções completas pelo conector, e quando elas mudarem não precisa recolar nada.', 'nova'],
    ['Painéis para testes baixam direto', 'Configurações → Baixar os painéis para testes: os dois vão para a pasta Downloads, sem passar pelo Compartilhar (que continua no aviso, se preferir).', 'melhoria'],
  ],
  '9.12.3': [
    ['FIIs, ETFs e GLDI11 pelo preço da B3', 'Na atualização automática, cada um vale as suas cotas × o preço da B3 de agora (o Itaú mostrava o preço com 2 a 3 pregões de atraso e demorava a mostrar as cotas compradas — foi o que tirou as 20 cotas de GLDI11). Os fundos continuam vindo do Itaú.', 'correcao'],
    ['Aporte e resgate esperam o banco', 'Depois de um aporte ou resgate num fundo, o Itaú leva alguns dias para mostrar. O app espera até 3 dias úteis antes de usar o saldo do banco, para não desfazer o que você lançou.', 'correcao'],
    ['Fatura igual à do Itaú', 'Compra parcelada: a 1ª parcela leva os centavos que sobram, como o Itaú faz (66,24 + 3 × 66,22). Trocar a categoria de uma parcela ou recorrente agora move o valor junto, e as parcelas mostram a data da compra.', 'correcao'],
    ['Um resultado do mês só', 'Carteira › Visão mostra o resultado do mês da posição gravada (o mesmo do painel). A estimativa de agora só aparece num dia depois da posição.', 'melhoria'],
    ['Claude direto sem arquivo', 'Com o conector ligado, Plano, Pesquisa e Análise do dia viram um passo só: copiar o pedido e colar no Claude. Ele lê e grava sozinho (o fechamento continua com arquivo). Recole as instruções do Projeto (menu → Instruções do Projeto).', 'melhoria'],
  ],
  '9.12.2': [
    ['Bastidores', 'Preparação da versão de demonstração (portfólio público, com uma família fictícia). Nada muda no seu uso.', 'melhoria'],
  ],
  '9.12.1': [
    ['Repositório com nome novo', 'O repositório do Lastro passou a se chamar Lastro-Personal. O app se ajustou sozinho: nada para configurar.', 'melhoria'],
  ],
  '9.12.0': [
    ['Menu reorganizado', 'O menu agora tem grupos — Do dia a dia, Com o Claude, Dados e Ajuda — e no topo um cartão com a situação (caixa, carteira, se já foi para a família) e o botão Buscar atualização. Esconder os valores virou uma chave na própria linha.', 'melhoria'],
    ['Configurações numa tela só', 'Menu → Configurações: avisos e lembretes com chave liga/desliga, proteção, senha da família, organizar o Início, a validade do token do GitHub (avisa quando está perto de vencer), diagnóstico e, separado em vermelho, apagar os dados deste celular.', 'nova'],
  ],
  '9.11.0': [
    ['Escolha o mês', 'Em Caixa e Cartão, as setas no topo mudam de mês. Meses passados mostram como o mês fechou (entradas, contas, fatura, anotação) e dá para corrigir. Meses que vêm mostram a projeção: o que entra e o que sai, com a sobra prevista; toque numa conta que se repete para mudar o valor só daquele mês, ou lance uma conta a pagar ou uma entrada direto naquele mês. No Cartão, a fatura daquele mês com as parcelas e recorrentes. O Início continua sempre em hoje.', 'nova'],
  ],
  '9.10.0': [
    ['Claude direto (conector)', 'Menu → Claude direto: liga o Lastro como conector no claude.ai. O Claude passa a ler o caixa e a carteira sozinho e grava plano, análises, fichas, estratégia, meta de alocação e análise de mercado sem você baixar, anexar ou importar nada — ele mostra o que vai mudar e só grava depois do seu "pode gravar". O fechamento do mês continua com os arquivos. "Desligar o Claude" apaga a chave do servidor na hora.', 'nova'],
    ['Resposta pequena aceita mais', 'A resposta do PLANO agora também pode trazer a meta de alocação e a análise de mercado.', 'melhoria'],
  ],
  '9.9.14': [
    ['Listas de escolha no visual do app', 'Escolher o investimento, o tipo, as parcelas, a categoria, o mês e os simuladores agora abre uma lista do próprio Lastro, com o valor de cada investimento ao lado, em vez da caixa cinza do Android que cobria a tela.', 'melhoria'],
  ],
  '9.9.13': [
    ['Aporte em investimento novo', 'No "+" → Investir → Aporte, a lista agora tem "+ Investimento novo": escreva o nome (Tesouro Prefixado 2029, VWRA11…) e o tipo, e ele entra na carteira com o aporte. Antes só dava para aportar no que a carteira já tinha — os passos do plano com Tesouro e VWRA11 não tinham como ser lançados.', 'correcao'],
  ],
  '9.9.12': [
    ['Renda fixa no critério certo', 'O "% do CDI" de cada fundo comparava o saldo líquido (sem o IR) com o CDI bruto e derrubava todos uns 15%. Agora o app devolve o IR para comparar no mesmo critério das lâminas (ex.: Active Fix All ~102%, Optimus ~53%). O simulador de troca continua usando o que rendeu de fato.', 'correcao'],
    ['Plano de ação do Claude no Lastro', 'Os passos que o Claude manda no plano_acao (resposta pequena do PLANO) agora entram no Roteiro da carteira (Carteira › Visão), e cada passo tem "Marcar como feito" e "Não vou fazer" — o que você descartar vai no próximo pedido do Plano, para o Claude refazer as contas sem ele. Instruções do Projeto mudaram: copie e cole de novo.', 'nova'],
    ['Resgate que o banco já descontou', 'Se o Itaú automático já tirou o valor do investimento antes de você lançar o resgate, o app agora aceita o resgate mesmo assim: registra a saída na carteira e a entrada no caixa, sem descontar de novo. Antes ele recusava ("tem só R$ 0,00").', 'correcao'],
    ['Auditoria na conferência', 'Análises › Conferir agora acusa investimento que caiu muito no mês sem resgate registrado e fatura que não bate com as categorias.', 'nova'],
    ['Quando rodar o Claude', 'Menu → Levar para o Claude mostra quando rodar Carteira, Caixa e Plano (1× por mês, no fechamento) e avisa — no Início e por lembrete — quando vale rodar o Plano antes: você descartou um passo ou fez um movimento grande fora do plano.', 'nova'],
    ['O "+" fecha com movimento', 'O menu do "+" agora também sai animado ao tocar no × ou fora dele.', 'melhoria'],
  ],
  '9.9.11': [
    ['Planilhas em Excel de verdade', 'A planilha para conferir a fatura com o Itaú e a do Imposto de Renda agora são arquivos do Excel (.xlsx): uma linha por lançamento e uma coluna por informação (data, descrição, categoria, valor, tipo), valor como número que soma e filtra, cabeçalho fixo com filtro e o total no fim. A da fatura traz tudo o que compõe a fatura (inclusive as compras da fatura do Itaú) e uma aba por categoria.', 'melhoria'],
  ],
  '9.9.10': [
    ['Itaú pelo valor líquido', 'A carteira passa a guardar o valor líquido do Itaú (já sem o IR — ex.: Active Fix All R$ 24.108, não os R$ 24.393 brutos). Na tela do Itaú, o líquido aparece grande e o bruto pequeno, com o nome de cada um. Na primeira atualização os fundos do Itaú "caem" a diferença do IR — não é perda. O simulador de troca e os textos da renda fixa tratam os valores como líquidos. As instruções do Projeto mudaram: copie e cole de novo.', 'correcao'],
  ],
  '9.9.9': [
    ['Itaú: bruto × líquido (corrigido na 9.9.10)', 'Esta versão usou o bruto do Itaú; o certo é o líquido, que a 9.9.10 passou a usar.', 'correcao'],
  ],
  '9.9.8': [
    ['Itaú: bruto × líquido (corrigido na 9.9.10)', 'Esta versão chamou de bruto o que era o líquido; a 9.9.10 deixou os nomes e o valor certos.', 'melhoria'],
    ['Comparação com o mês anterior', 'Na Carteira, "Hoje · estimativa" e "Seus investimentos" comparam com o fechamento do mês anterior, sem contar os aportes e resgates do mês (antes comparava com a última atualização de valores).', 'melhoria'],
  ],
  '9.9.7': [
    ['12 meses que dá para entender', 'Caixa › 12 meses mostra a sobra de cada mês (o que entra menos o que sai — o que dá para investir) e com quanto começar o mês para a conta não ficar no vermelho antes do salário. Toque num mês para ver tudo o que entra e sai. O simulador fica no fim, em "Simular".', 'melhoria'],
    ['13º e retroativo não são salário', 'O 13º e o retroativo do dissídio estavam marcados como salário, e a projeção repetia os dois em todos os meses (R$ 8 mil a mais por mês). O app corrige sozinho, com Desfazer; as instruções do Projeto também mudaram — copie e cole de novo (menu → Instruções do Projeto).', 'correcao'],
  ],
  '9.9.6': [
    ['Instruções do Projeto completas', 'Menu → Instruções do Projeto agora copia o texto inteiro (a parte do caixa e a do Lastro juntas): é só apagar tudo no Projeto e colar.', 'nova'],
    ['Histórico de versões', 'Menu → Novidades e histórico mostra o que mudou em cada versão, a mais nova primeiro, marcando o que é novo, melhoria ou correção.', 'nova'],
    ['Tabelas que cabem na tela', 'Tabelas com três colunas de valores (ex.: Fatura por mês) não saem mais do cartão nem encostam um número no outro; o "R$" fica implícito e o sinal de menos aparece certo.', 'correcao'],
    ['Barra de abas sem transparência', 'Ao rolar, a barra de baixo só desliza para fora — não fica mais meio transparente com o texto da tela aparecendo por cima.', 'correcao'],
  ],
  '9.9.5': [
    ['Recorrente fora de um mês só', 'Quando você tira uma recorrente "só deste mês", o painel ainda a somava e acusava divergência na fatura. No próximo fechamento, o pedido da etapa Caixa já pede ao Claude o painel corrigido — uma vez só. As instruções do Projeto mudaram: copie e cole de novo (menu → Instruções do Projeto).', 'correcao'],
  ],
  '9.9.4': [
    ['Mês anterior de volta nos gastos', 'Em Cartão › Gastos, "Onde cortar gasto" e o ritmo por categoria mostravam o mês anterior zerado: o fechamento usava "Mercado" e o app "Supermarket". Agora cada categoria tem um nome só (o da sua lista) — o app acerta sozinho, com Desfazer.', 'correcao'],
  ],
  '9.9.3': [
    ['Automático não atropela o manual', 'Itaú e Binance só trocam o valor de um investimento quando o banco tem um saldo mais novo do que o que você fez à mão. Lançou um aporte ou resgate que o banco ainda não mostra, ou digitou um valor em Atualizar valores? Aquele investimento espera o próximo dia — sem queda ou alta falsa. Em Atualizar valores, os automáticos aparecem marcados.'],
    ['Estimativa de hoje certa', 'Na Carteira, o "Hoje · estimativa" não soma mais o mercado em cima do que já veio do banco, e os FIIs voltam a mostrar a variação do dia.'],
  ],
  '9.9.2': [
    ['Subiu ou caiu', 'Quando a Binance e o Itaú atualizam sozinhos, o aviso mostra quanto subiu ou caiu, em reais e em % (ex.: "Itaú: subiu R$ 45,67 (+0,21%)"), e o detalhe de cada investimento fica no histórico, igual ao Atualizar valores manual. Os dois avisos aparecem um depois do outro.'],
  ],
  '9.9.1': [
    ['Onde achar o Item ID', 'A tela de ligar o Itaú agora explica: dashboard.pluggy.ai → página Demo → toque na conexão do Itaú → copie o itemId.'],
  ],
  '9.9.0': [
    ['Itaú atualiza sozinho', 'Carteira › Atualizar valores → Ligar o Itaú pelo Open Finance: cole as chaves da Pluggy e escolha a qual investimento da carteira cada aplicação do Itaú corresponde (o app já sugere pelo nome). Depois disso, 1× por dia, ao abrir, os valores entram sozinhos na carteira — com Desfazer, como qualquer lançamento.'],
    ['Faxina', 'Código morto removido e testes atualizados. Nada muda no uso.'],
  ],
  '9.8.5': [
    ['Perguntas e avisos mais bonitos', 'A pergunta "de quando?" mostra cada opção com o título em cima e a explicação embaixo. O aviso de "Salvo" ficou mais discreto, escuro como o app, com o Desfazer em laranja.'],
  ],
  '9.8.4': [
    ['Editar pergunta de quando', 'Mudou o valor ou a data de algo que se repete (conta fixa, entrada, Pix recorrente, recorrente do cartão) ou que tem parcelas (Pix parcelado)? O app pergunta: só este mês, este e os próximos, ou só dos próximos — igual ao tirar.'],
    ['Controle total', 'Nada mais trava: datas passadas e futuras, pago com data futura, agendar até 5 anos, entrada de um mês que vem, lançar com o mês virado. Onde for incomum, o app avisa e deixa fazer. E os meses já fechados podem ser corrigidos em Caixa › Contas › Meses fechados.'],
  ],
  '9.8.3': [
    ['Pix e contas agendados', 'Pix, débito e conta a pagar aceitam data no futuro (até 11 meses). Neste mês, entra como "a pagar" no dia; num mês que vem, vai para os próximos meses e para a projeção. Vale também para o parcelado: a 1ª parcela cai no dia que você escolher. Caixa › Contas mostra o que está agendado para os próximos meses (toque para tirar).'],
  ],
  '9.8.2': [
    ['Tirar só deste mês', 'Ao tirar uma recorrente do cartão, uma conta fixa ou uma entrada, o app pergunta: só deste mês (volta no mês que vem), deste mês e dos próximos, ou só dos próximos. Antes ele tirava de vez.'],
  ],
  '9.8.1': [
    ['Menos conversas com o Claude', 'A revisão da estratégia e as fichas dos ativos agora vão junto na etapa Plano do fechamento do mês. Não precisa abrir conversa extra: Fichas, Revisar e Pesquisar continuam lá só para quando você quiser.'],
  ],
  '9.8.0': [
    ['Simular uma troca na renda fixa', 'Carteira › Alocação → Renda fixa de verdade → Simular uma troca (ou na folha de um fundo): quanto você teria ficando onde está × indo para um CDB, LCA, Tesouro IPCA+ ou prefixado — com o rendimento real do fundo de hoje, os dias parado no resgate e o imposto. Nada é gravado.'],
    ['Quando o dinheiro fica disponível', 'Carteira › Alocação: a carteira inteira em degraus (cai hoje, em 1–2 dias, em 3–6 dias…) e, quando você tiver títulos com vencimento, ano a ano, com aviso do que vence em até 60 dias.'],
  ],
  '9.7.0': [
    ['Quando o resgate cai na conta', 'Toque num investimento (Carteira › Ativos): o app diz em que dia o dinheiro cai se você pedir agora (ex.: Active Fix All, D+6 úteis), contando fins de semana e feriados. No Resgate, a data já vem preenchida.'],
    ['Fichas dos ativos', 'Carteira › Alocação → Fichas dos ativos: o Claude pesquisa prazo de resgate, taxas, imposto e risco de cada investimento, com fonte. A ficha aparece na folha de cada ativo.'],
    ['O app confere o plano', 'Na Estratégia, "Pontos a rever no plano": aporte em fundo que rende pouco, dólar num ativo que você já tem, dinheiro com data num resgate demorado. Vão junto no texto do Plano.'],
    ['Instruções do Projeto no app', 'Menu → Instruções do Projeto: copie e cole no claude.ai. O menu avisa quando elas mudarem.'],
    ['Painéis para testes', 'Menu → Avançado → Mandar os painéis para testes: mande para o Claude Code testar com os seus dados.'],
  ],
  '9.6.1': [
    ['Pix e débito parcelado ou recorrente', 'No "+" → Pix/débito: escolha as parcelas (sai a primeira agora e as outras nos próximos meses) ou marque Recorrente (vira uma conta fixa que se repete todo mês).'],
  ],
  '9.6.0': [
    ['Sair e voltar sem a digital', 'Se você voltar ao Lastro em até 1 minuto, ele abre direto — mesmo quando o Android fecha o app por trás para liberar memória. Passou de 1 minuto, pede a digital como sempre.'],
    ['Categorias no cartão', 'Recorrentes e parcelas ganharam categoria sozinhas quando o app reconhece o nome (Netflix → Streaming, Ração Mia → Mia…). As que ele não conhece: toque nelas e escolha.'],
    ['Início mais limpo', 'O destaque mostra o seu ritmo dentro do que cabe por dia, e "fim do mês" e "gasto hoje" lado a lado. Próximas contas mais baixas, com o Paguei à direita.'],
    ['Renda fixa de verdade', 'Carteira › Alocação: quanto cada fundo rendeu de fato × o CDI do mesmo período, pior primeiro. Vai junto no texto do Plano para o Claude ajudar a remanejar.'],
    ['Plano mais rápido', 'Na etapa Plano (e na análise de um dia comum) o Claude devolve só um arquivo pequeno com o que mudou. O app junta sozinho.'],
    ['Fluidez no Diagnóstico', 'Menu → Avançado → Diagnóstico: tempo de abertura, travadas e o botão Medir a fluidez.'],
  ],
  '9.5.0': [
    ['Levar para o Claude, passo a passo', 'Cada etapa do fechamento (Carteira → Caixa → Plano) tem 3 passos: mandar o arquivo, colar o pedido e importar a resposta. O próximo só abre quando o anterior estiver feito, com cadeado no que ainda não pode.'],
    ['Tudo editável no cartão', 'Toque numa parcela (Samsung, Amazon…), numa recorrente ou numa compra da fatura para mudar ou tirar. Ao mudar o valor de algo que se repete, o app pergunta: só este mês, este e os próximos, ou só dos próximos em diante.'],
    ['Carteira e Caixa na mão', 'Carteira › Ativos: toque num investimento para aportar, resgatar, registrar dividendo ou atualizar o valor. Caixa › Contas: Paguei/Recebi na própria linha. Caixa › Visão geral: conferir com o saldo do banco.'],
    ['Estratégia', 'Carteira › Alocação: hoje × alvo por classe, quanto falta e atalhos para pesquisar um ativo ou revisar a estratégia com o Claude.'],
    ['Mais leve', 'Orçamento do mês e Parcelas mais limpos; Ideias e feedback mostra só o que ainda está na fila.'],
  ],
  '9.4.2': [
    ['Itaú pelo Open Finance saiu', 'A conta de teste da Pluggy não conecta banco de verdade, então o "Ligar o Itaú" saiu do app (e as chaves guardadas foram apagadas). Os investimentos do Itaú continuam com a estimativa diária pelo CDI e o valor exato no fechamento.'],
  ],
  '9.4.1': [
    ['Binance: valor certo', 'A cripto que estava no Earn flexível contava duas vezes. Agora conta uma vez só — toque em "Puxar a cripto da Binance" em Atualizar valores para corrigir na hora.'],
    ['Itaú: Item ID do Meu Pluggy', 'Ligar o Itaú agora pede o Item ID da conexão do meu.pluggy.ai (⋮ → Copiar Item ID), junto com as chaves do dashboard.'],
  ],
  '9.4.0': [
    ['Itaú pelo Open Finance', 'Carteira › Atualizar valores → Ligar o Itaú: com as chaves do Meu Pluggy, o app mostra o que o Itaú tem (contas, cartão e investimentos). No próximo passo, os investimentos se atualizam sozinhos.'],
    ['Só a interface nova', 'A interface anterior saiu do app (e a chave do Avançado também): menos código, app mais leve.'],
  ],
  '9.3.1': [
    ['Binance: correção', 'O pedido à Binance agora se identifica e, se o firewall dela barrar, tenta os endereços alternativos da própria Binance. Se ainda falhar, o aviso mostra o motivo exato.'],
  ],
  '9.3.0': [
    ['Cripto pela Binance', 'Carteira › Atualizar valores → Ligar a Binance: com uma chave só de leitura, a cripto da carteira se atualiza sozinha 1× por dia (e o detalhe em dólar por moeda). A chave fica cifrada no seu celular; o servidor só repassa o pedido, sem guardar nada.'],
  ],
  '9.2.0': [
    ['Aviso com o que mudou', 'No celular do Rafael, o aviso de atualização agora diz o que o Bruno lançou ("Bruno lançou: Pix: Metrô R$ 54,00"); com vários, a lista. Painel novo do Claude continua com "Lastro atualizado".'],
  ],
  '9.1.0': [
    ['Início mais leve', 'Aporte, orçamento, renda passiva, metas e alertas viraram um cartão só, "Para olhar", com uma linha para cada um (toque para ver o detalhe). Próximas contas mostra as 3 primeiras. Quer os cartões completos de volta? Menu ⋮ → Organizar o Início.'],
    ['Fatura sem repetição', 'As compras lançadas ficam só em "O que compõe a fatura" (já aberto), com a planilha ali; o quadro grande dos cenários fica recolhido.'],
    ['Sem convites vazios', 'Criar orçamento e metas agora fica no menu ⋮.'],
  ],
  '9.0.0': [
    ['Caixa e carteira conciliados', 'O app agora iguala sozinho o que é cópia entre os dois: os dividendos que a carteira prevê (quanto e em que dia) entram na agenda do caixa. Foi o que deu diferença na virada: o caixa de novembro veio sem os 5 dividendos dos FIIs.'],
    ['Com Desfazer', 'A conciliação aparece como um lançamento ("Conciliação: …"), com Desfazer. Se você desfizer, o app não insiste.'],
  ],
  '8.12.0': [
    ['O que compõe a fatura', 'Cartão › Fatura: a fatura do mês item a item, em grupos — compras lançadas, parcelas, recorrentes e o que o Claude registrou só como total. A soma bate com a fatura.'],
    ['Próximas faturas detalhadas', 'Cartão › Parcelas: em cada mês futuro, as recorrentes aparecem uma por uma (com o dia), junto com as parcelas e as compras já feitas para aquela fatura.'],
    ['Fatura completa no fechamento', 'Mande a fatura do Itaú (PDF) para o Claude no fechamento do caixa: ele grava as compras que o app não tinha, e elas entram item a item no lugar do "só o total".'],
  ],
  '8.11.0': [
    ['Envio sem mensagem de erro', 'Lançou várias coisas seguidas? Elas vão para a família juntas, poucos segundos depois. Sem internet, o app guarda e tenta de novo sozinho: aparece só o selo "Aguardando envio". Mensagem de erro só quando precisar de você (ex.: token vencido).'],
    ['Descrições lembradas', 'Ao digitar a descrição, o app sugere o que você já escreveu antes, e já escolhe a categoria que costuma ir junto.'],
    ['Escolher a fatura', 'Na última semana do mês, a compra no cartão mostra "Vai para a fatura de …". Se a fatura fechou antes do fim do mês, marque: o app lembra o dia e faz isso sozinho nas próximas compras.'],
    ['Gastos de hoje', 'No "Dá para gastar" do Início, quanto você já gastou hoje (cartão e Pix/débito lançados).'],
  ],
  '8.10.0': [
    ['Fechamento em etapas', 'Menu ⋮ → Levar para o Claude: no fim do mês aparecem as três etapas (Carteira, Caixa, Plano). Cada uma tem enviar, copiar o texto e importar a volta, e a próxima só abre quando você importar o que o Claude devolveu.'],
    ['Análise do dia', 'Nos outros dias, a mesma tela vira "Análise do dia": um texto de atualização, sem fechar o mês. Dá para trocar entre os dois modos no alto da tela.'],
    ['Só o JSON', 'O texto agora pede ao Claude só o arquivo JSON, com as análises dentro (é bem mais rápido para ele). As análises da carteira também aparecem em Análises.'],
    ['Acrescentar algo', 'Antes de copiar, o campo "Quer acrescentar algo?" vai junto no fim do texto.'],
  ],
  '8.9.2': [
    ['Teclado não cobre mais a lista', 'Ao buscar uma categoria (ou digitar em qualquer folha), a tela encolhe acima do teclado: dá para ver e tocar nos resultados sem fechar o teclado.'],
    ['Recorrentes em ordem de dia', 'Cartão › Parcelas → Recorrentes no cartão agora vêm na ordem do dia da cobrança, como em Contas.'],
  ],
  '8.9.1': [
    ['Fechamento passo a passo', 'Menu ⋮ → Levar para o Claude mostra a ordem do fechamento (1. Carteira, 2. Caixa, 3. Plano), onde você está e o que importar de volta em cada passo, com o botão para o próximo.'],
    ['Plano sem perder o fechamento', 'Se o Claude devolver o plano em cima de uma carteira mais antiga (a do Drive), o app oferece copiar só o plano de aportes e a meta de dólar para a carteira atual.'],
  ],
  '8.9.0': [
    ['Dia do aporte', 'No Início, o cartão "Aporte do mês" mostra o que falta do plano de aportes e o primeiro dia em que dá para fazer sem a conta ficar abaixo da reserva até o começo do mês que vem. O dia muda sozinho a cada lançamento, e o celular lembra no dia.'],
  ],
  '8.8.0': [
    ['Orçamento por categoria', 'Cartão › Gastos → Definir: um limite por mês para cada categoria (com a média dos meses como sugestão). O app avisa em 80% e quando passar, e mostra no Início o que está apertado.'],
    ['Renda passiva × custo de vida', 'Carteira › Renda: quanto das despesas do mês os dividendos já pagam, mês a mês, e quanto investido seria preciso para pagar o mês inteiro.'],
    ['% em dólar mês a mês', 'Carteira › Evolução: a evolução da parte em dólar, com a linha da meta quando ela existir.'],
    ['Assinaturas que sobem', 'Cartão › Parcelas → Revisar assinaturas: o app avisa quando uma recorrente sobe de preço e lembra de revisar o que ninguém usa.'],
    ['Metas', 'Carteira › Visão → Metas: reserva, viagem, apê. Ligue os investimentos de cada meta e veja quanto falta por mês.'],
    ['Imposto de Renda', 'Menu ⋮ → Imposto de Renda (ou Carteira › Renda): dividendos, aportes, resgates e posição do ano num arquivo para o Claude ou o contador.'],
  ],
  '8.7.0': [
    ['Vários SMS de uma vez', 'No "+" → Colar SMS do Itaú, cole quantas mensagens quiser. O app separa, lembra a categoria de cada loja e desmarca as repetidas e as pré-autorizações; você confere e lança tudo num envio só.'],
    ['Extrato do mês', 'Caixa › Contas → Extrato do mês (ou menu ⋮): tudo o que entrou e saiu, com busca ("uber", "mercado", "45") e filtro por tipo.'],
    ['Busca rápida', 'A lupa no topo acha contas, lojas, investimentos e telas.'],
    ['Arraste o dedo no gráfico', 'No saldo do Caixa, arraste o dedo pelo gráfico para ver o saldo de cada dia.'],
    ['Início do seu jeito', 'Menu ⋮ → Organizar o Início: escolha a ordem dos cartões e o que aparece (vale para este celular).'],
    ['Esconder os valores', 'O olho no "Dá para gastar" (ou menu ⋮) troca todos os R$ por ••• neste celular — para mostrar o app a alguém ou usar em público.'],
    ['Aviso do token do GitHub', 'Em menu ⋮ → Avançado → Configurar publicação, informe a validade do token: o app avisa 7 dias antes de vencer (foi o que parou a publicação na v5).'],
    ['Análises com data', 'Quando os números mudaram depois de o Claude escrever uma análise, ela mostra "escrito com os dados de dd/mm".'],
    ['Mais fácil de ler e tocar', 'Textos cinza mais legíveis, botões pequenos maiores e o leitor de tela anuncia cada janela. Menu ⋮ → Como usar o Lastro mostra o essencial.'],
  ],
  '8.6.0': [
    ['Novidades a cada versão', 'Esta janela aparece uma vez quando o app atualiza. Para ver de novo: menu ⋮ → Novidades desta versão.'],
    ['Ideias e feedback', 'Menu ⋮ → Ideias e feedback: anote o que melhorar no app. Vai direto para a lista que o Claude lê antes de cada versão nova.'],
    ['Teclado só quando você quiser', 'Ao abrir Cartão, Pix, Entrada ou Investir, o teclado não sobe mais sozinho: toque no campo para digitar.'],
    ['Patrimônio igual no caixa e na carteira', 'A carteira manda no patrimônio: ao importar a carteira (ou um caixa novo), o app copia o patrimônio dela para o caixa e publica os dois juntos. Em Análises › Conferir há um botão para igualar agora.'],
  ],
};
