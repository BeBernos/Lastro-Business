# Arquitetura

*[Read in English](architecture.md)*

![Arquitetura](img/arquitetura-pt.png)

![Uma compra, de ponta a ponta](img/fluxo-pt.png)

## Restrições que deram a forma

1. **Nenhum servidor para manter** e nenhuma conta mensal — uma pessoa constrói e opera.
2. **Nenhum servidor pode ver dado financeiro** (veja [SECURITY.md](../SECURITY.md)).
3. **A análise é da IA** (o Claude), mas **a conta não é**: número sai de código testado, nunca de um modelo.
4. **Dois celulares** mostram sempre os mesmos números, inclusive sem internet.

## Peças

| Peça | Onde | Papel |
|---|---|---|
| PWA (`app/`) | Arquivos estáticos na Cloudflare | Telas, lançamentos, criptografia, sincronização, cache offline |
| Motor (`app/motor.js`) | Dentro do PWA | JSON do mês → todos os números da tela (função pura) |
| Armazenamento cifrado | Repositório privado no GitHub (`data/*.enc`) | Fonte da verdade, versionada pelo Git; as mudanças antigas ficam num arquivo cifrado à parte |
| Worker (`worker/`) | Cloudflare Workers + Durable Object (SQLite) | Notificações, cache de cotações, repasse de APIs só de leitura, servidor MCP |
| Claude | Projeto no claude.ai + conector MCP | Fechamento do mês, revisão do plano, análises |

## O motor

`rodarMotor(dados)` (`app/motor.js`) é uma função pura: entra o JSON do mês; saem os totais, o saldo dia a dia, os próximos 12
meses, os próximos 5 anos e os alertas. As telas só leem o resultado; nenhuma refaz projeção. A mesma função roda no
navegador, nos testes em Node e na conferência do Worker.

**Nem sempre foi assim.** Até a v12 o motor era o próprio painel mensal da IA: um HTML completo (código e dados) aberto num
iframe escondido, com o app chamando as funções dele. Foi o começo certo — uma fonte só, sem reescrever nada —, mas
envelheceu mal: o app tinha de remendar o texto do código do painel para acertar projeções, todo arquivo carregava uma cópia
inteira do código e um painel diferente podia mudar a conta. A v13 trouxe o motor para o app depois de rodar os dois lado a
lado em meses reais e fictícios: **33.569 valores comparados, 0 diferentes**. Esses números viraram testes de referência, e o
arquivo da IA leva só dados (`<script type="application/json" id="cashflow-data">`).

## O app confere as próprias contas

- **Na porta** (`errosDosDados`, em `app/parcial.js`): todo caminho por onde um dado entra — um toque, um arquivo importado, o
  conector da IA — passa por uma conferência só. Ela recusa apenas o que a própria mudança quebrou e o que o motor não calcula.
- **Na tela** (`conferirNumeros`, em `app/conferencia.js`): o app refaz os resultados importantes por outro caminho — fatura ×
  categorias, salário de cada mês projetado, classes × total da carteira, "invista tanto" × o menor saldo à frente — e avisa
  quando não batem.

## Gravar: funções puras

Toda ação é uma função pura `JSON → JSON` (`app/lancamentos.js`, `app/investimentos.js`): compra no cartão (parcelada,
estorno, assinatura, próxima fatura), marcar pago, editar com alcance ("só este mês / este e os próximos / só os
próximos"), aporte, resgate, dividendo. Cada uma mantém os totais coerentes (fatura = soma das categorias,
agendado × gasto livre), deixa rastro e guarda o estado anterior cifrado para um **desfazer exato**. Caixa e carteira
andam juntos por `sincronizar(antes, depois, carteira)`: um aporte no caixa mexe no ativo (quantidade, preço médio).

## Sincronização

- As ações esperam 3 segundos numa fila e publicam **caixa e carteira num commit só** pela API Git Data
  (ref → tree → commit → atualiza a ref, refaz uma vez em conflito). O título do commit é sempre a mesma frase neutra: o
  conteúdo vai cifrado, então o título não pode contar o que mudou.
- A lista de mudanças dos meses fechados — metade do arquivo, que ninguém lê no dia a dia — vai para um arquivo cifrado à
  parte: primeiro ele é guardado, só depois as linhas saem do arquivo do mês. A IA continua podendo ler, se pedirem.
- Falha de rede → tenta de novo sozinho (30 s … 10 min) com uma faixa discreta "aguardando envio"; o que só o usuário
  resolve (token vencido) vira aviso fixo com **Corrigir**.
- Um cron no Worker confere os arquivos publicados a cada minuto e, se mudaram, manda um **Web Push vazio**. O celular
  que recebe baixa, decifra e escreve "Marina lançou 3 coisas" ali mesmo.
- O lembrete da véspera das contas usa o mesmo aviso vazio: o celular conta ao Worker só **em que dias** há conta, nunca o
  nome nem o valor, e escreve o texto sozinho.

## Estimativa ao vivo

A rota `/cotacoes` do Worker busca cotações da B3, CDI/PTAX do Banco Central e preços de cripto, com cache no Durable
Object (15 min no pregão). O app manda só os códigos e a data de referência e calcula a "estimativa de hoje" no próprio
aparelho: valor oficial × variação desde a data da posição.

## O ciclo com a IA

- **Fechamento do mês**: no dia 1 o app fecha o mês e abre o seguinte sozinho (`app/virada.js`, função pura, um desfazer só). Se
  algo ficou aberto, pergunta uma vez, com a lista. Depois a IA revisa o mês fechado e deixa as correções em rascunho para aplicar.
- **Dia a dia**: com o **conector MCP** ligado, o Claude lê um resumo ou campos inteiros (`ler_resumo`, `ler_dados`) e
  grava análises, plano e metas de alocação (`gravar`, com validação antes). O Worker decifra, junta com o mesmo código de
  junção parcial que o app usa (`app/parcial.js`), cifra de novo e faz o commit. O resto que ela quiser mudar (um valor, uma
  conta, o fechamento do mês) fica como rascunho e só vale quando o dono toca em **Aplicar** no app.

## Modo demonstração

`app/modo.js` exporta uma única chave. Nesta versão pública ela vale `true`: o app pula a tela de senha, gera uma
família fictícia a partir da data de hoje (`app/demo/gerar.js`), e nunca publica.
O resto é o mesmo código que a família usa.

## Testes

- **Unidade** (Node, mais de 100 arquivos): funções puras; o motor é preso por valores de referência tirados do que ele substituiu.
- **Regressão** (Playwright, mais de 400 verificações): todas as abas, gavetas e folhas, celular e computador (escuro sempre), sem
  rolagem lateral, sem `undefined/NaN` na tela.
- **Ponta a ponta** (68 verificações): roda o Worker de verdade com `wrangler dev`, um GitHub falso que entende a API
  Git Data e um serviço de push falso que valida o JWT VAPID; quem lança publica, fecha e reabre o app, e o segundo
  celular recebe o push e tem de mostrar os mesmos números.
