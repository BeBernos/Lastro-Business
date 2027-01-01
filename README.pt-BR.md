<p align="center"><img src="docs/img/capa-pt.png" alt="Lastro — caixa, cartão e investimentos da família num app só, explicado por IA e cifrado de ponta a ponta" width="100%"></p>

<p align="center">
  <a href="https://bebernos.github.io/Lastro-Business/"><b>▶ Experimente a demonstração</b></a> ·
  <a href="README.md">Read in English</a> ·
  <a href="docs/architecture.pt-BR.md">Arquitetura</a> ·
  <a href="SECURITY.md">Segurança</a> ·
  <a href="docs/case-study.pt-BR.md">Estudo de caso</a>
</p>

<p align="center">
  <img alt="versão" src="https://img.shields.io/badge/vers%C3%A3o-15.7-FFB08A?style=flat-square">
  <img alt="testes" src="https://img.shields.io/badge/testes-400%2B%20regress%C3%A3o%20%2B%2068%20ponta%20a%20ponta-FFB08A?style=flat-square">
  <img alt="dependências" src="https://img.shields.io/badge/depend%C3%AAncias-0-FFB08A?style=flat-square">
  <img alt="criptografia" src="https://img.shields.io/badge/criptografia-AES--256--GCM-FFB08A?style=flat-square">
  <img alt="PWA" src="https://img.shields.io/badge/PWA-funciona%20offline-FFB08A?style=flat-square">
</p>

# Lastro

**O Lastro é um app de finanças pessoais (PWA, feito para o celular) que junta num lugar só a conta, o cartão de crédito
e a carteira de investimentos de uma família. O próprio app fecha o mês e faz as contas; um analista de IA (o
Claude) revisa e escreve as análises; a criptografia de ponta a ponta garante que nenhum servidor veja um número.**

Foi feito para uma família de verdade e é usado todo dia desde outubro de 2026. Quem cuida das contas lança as compras do
cartão em dois toques (ou colando o SMS do banco), o resto da família acompanha tudo no próprio celular e, na virada do mês,
o app fecha as contas sozinho, e a IA revisa, confere o plano de investimentos e escreve as análises.

**Em números**
- **Mais de 150 versões** com notas de lançamento, uso diário desde out/2026
- **~20 mil linhas, zero dependências** — JavaScript puro, sem framework e sem etapa de build
- **Mais de 400 verificações de regressão e 68 de ponta a ponta** (Playwright) e mais de 100 arquivos de teste de unidade, em cada pull request
- **AES-256-GCM no celular**, chave selada pela digital (WebAuthn PRF) — o GitHub e o Cloudflare só veem texto cifrado

> A demonstração roda com uma **família fictícia** (Marina, Rafael, Theo e a gata Mia), gerada na hora, com datas que
> acompanham o calendário de hoje. Nada sai do seu navegador.

## Veja funcionando

<table>
  <tr>
    <td align="center" width="50%"><img src="docs/img/tour.gif" width="300" alt="Passeio pelas cinco abas: Hoje, Mês, Patrimônio, Plano e Mais, abrindo um número para ver o porquê"></td>
    <td align="center" width="50%"><img src="docs/img/lancar.gif" width="300" alt="Lançando uma compra no cartão: o livre para gastar cai na hora"></td>
  </tr>
  <tr>
    <td align="center"><b>As cinco abas</b><br><sub>Hoje → o porquê do número → Mês (conta e cartão) → Patrimônio (cada classe contra o alvo) → Plano (decisões) → Mais (ferramentas)</sub></td>
    <td align="center"><b>Lançar uma compra</b><br><sub>＋ → Cartão → valor e categoria → salvo. O "livre para gastar" cai de R$ 2.926 para R$ 2.871 na hora e depois vai, cifrado, para a família.</sub></td>
  </tr>
</table>

## O que ele faz

<p align="center"><img src="docs/img/abas-pt.png" alt="As cinco abas: Hoje, Mês, Patrimônio, Plano e Mais" width="100%"></p>

- **Hoje** — um resumo do dia. O número grande é o que está *de verdade* livre para gastar até a fatura fechar (já
  separadas as contas e os aportes do plano), uma frase sobre o mês, até três coisas para fazer hoje, o ritmo do gasto livre
  contra a linha que fecha no limite e os próximos dias, com as contas vencidas primeiro.
- **Mês** — conta e cartão juntos. O saldo dia a dia, que avisa os dias de cheque especial antes de acontecerem (e
  sugere mudar o vencimento da fatura quando é ele a causa), o que ainda vem (*paguei* num toque), o que já passou e os
  próximos 12 meses; e cada fatura, fechada, aberta ou futura, por dia, categoria ou loja.
- **Patrimônio** — onde está o dinheiro, cada classe contra o alvo, o que mudou no mês em degraus (resgates, aportes,
  mercado), quanto a carteira vale *hoje* pelas cotações públicas, a projeção com marcos que você liga e desliga,
  dividendos, metas e o aviso do come-cotas.
- **Plano** — a revisão do mês (poupança, patrimônio líquido, reserva em meses, uso do cartão, ritmo do gasto), para onde
  vai a sobra e se ela cabe no caixa do mês seguinte, metas como "potes" (a que sai da conta já
  entra na projeção), os passos do plano numa linha do tempo (Agora · Esta semana · Depois) — pagar a conta marca o passo —
  e o que vale olhar.
- **Resumo · Detalhes** — Patrimônio e Plano têm uma chave no topo: o resumo para decidir, os detalhes para entender.
- **Mais** — as ferramentas para agir: a meta para o salário pagar o mês sozinho (com onde cortar), onde pôr a sobra
  pela estratégia (ou de onde resgatar), um "e se" que refaz a projeção na hora (trocar de emprego, sem bônus, aportar a
  mais), o resumo do mês que acabou com uma ação só, a retrospectiva do ano e a meta do cartão, que desce um degrau por mês
  da sua média até o limite saudável — o ＋ mostra antes de cada compra. Também a compra do imóvel, do contrato ao
  financiamento, e o Imposto de Renda do ano: o que falta juntar, quanto vai dar e as fichas prontas para copiar.
- **Lançar** — dois toques no ＋, ou cole um ou vários SMS do banco de uma vez (parcelado, estorno e repetido são
  reconhecidos). O que se repete pergunta *de quando vale* a mudança; tudo tem desfazer.
- **Dois celulares, uma verdade** — quem cuida publica; o celular da família recebe um aviso vazio ("3 lançamentos novos") e
  decifra no próprio aparelho.
- **Feito para o polegar e para a tela grande** — deslize de lado num gráfico para ler cada ponto, ou em cima do número do mês
  para trocar de mês. No computador, o gráfico e as listas enchem a janela inteira, de 960 px ao ultrawide.

### Cada número se explica

<p align="center"><img src="docs/img/detalhes-pt.png" alt="Gavetas: ritmo do gasto, um dia do mês, a fatura por dentro e uma classe contra o alvo" width="100%"></p>

Toque em qualquer número e abre uma gaveta com a conta por trás dele — sem tela nova, sem jargão.

## Como funciona

<p align="center"><img src="docs/img/arquitetura-pt.png" alt="Arquitetura: o PWA, o motor de cálculo, o GitHub, o Worker do Cloudflare, o Claude e os dados públicos de mercado" width="100%"></p>

O Lastro gira em torno de uma divisão — **a IA escreve os dados, o app faz as contas** — e de uma regra dura: **nenhum servidor
pode ver dado financeiro**. Todo o resto sai dessas duas.

- **No aparelho** — JavaScript puro (módulos ES), sem framework. Cada ação financeira é uma função pura `JSON → JSON`
  (lançar uma compra, marcar como pago, investir, resgatar) que mantém os totais coerentes, deixa rastro e guarda o estado
  anterior cifrado para um desfazer exato.
- **O motor** — uma função pura dentro do app (`app/motor.js`) transforma o JSON do mês em todos os números da tela: saldo dia
  a dia, os próximos 12 meses, os próximos 5 anos, os alertas. Antes esse código vinha dentro do painel HTML que a IA gerava
  todo mês e rodava num iframe escondido; a v13 trouxe o motor para casa depois de comparar 33 mil valores com o antigo, sem
  nenhuma diferença. A IA agora manda só dados, e dado que o motor não consegue calcular é recusado na chegada.
- **Ele se confere** — o app refaz as próprias contas por outro caminho (a fatura bate com as categorias? o salário de cada mês
  futuro está certo? o conselho de investir deixaria a conta no vermelho?) e avisa quando algo não fecha.
- **Criptografia** — os dados são cifrados no celular com AES-256-GCM (chave do PBKDF2-SHA256, 600 mil iterações); no
  celular de quem cuida, a chave fica selada pela digital pela extensão PRF do WebAuthn.
- **Armazenamento e borda** — um repositório privado no GitHub é o banco de dados: caixa e carteira saem juntos num commit
  só pela API Git Data, numa fila de 3 segundos, com um título neutro que não diz o que mudou. Um Worker do Cloudflare com um Durable Object observa os arquivos
  publicados, manda os avisos vazios, guarda as cotações públicas e hospeda o servidor MCP.
- **O ciclo com a IA** — o mês vira sozinho no app; a IA recebe um pedido só: revisar o mês que fechou e escrever a análise da carteira. No dia a dia, o
  Claude lê um resumo ou campos inteiros e grava análises e planos pelo conector MCP — sempre com um ensaio antes e o ok de
  quem usa.

### O caminho de uma compra

<p align="center"><img src="docs/img/fluxo-pt.png" alt="Uma compra de ponta a ponta: lança, recalcula, cifra e junta, guarda, avisa, decifra e mostra" width="100%"></p>

### Decisões de projeto

| Decisão | Por quê |
|---|---|
| **A IA escreve os dados, o app calcula** | Um motor só, versionado e testado junto com o app; mês novo nunca traz código novo. |
| **O app audita os próprios números** | Quem pega um total errado é uma segunda conta, não a família. |
| **GitHub como banco de dados cifrado** | Grátis, versionado e auditável; um commit por sincronização. |
| **Chave selada pela digital (WebAuthn PRF)** | Nada legível nos servidores — nem guardado no aparelho. |
| **Avisos vazios** | O serviço de push nunca vê conteúdo; o celular decifra e escreve o texto. |
| **Uma pergunta por tela** | Cinco abas, cada uma responde uma coisa; todo número abre uma gaveta com o porquê. |
| **Um sistema visual, escrito** | "Régua": toda tela é um número, uma frase, um gráfico, até três fatos e as listas; sem quadros, uma cor de destaque, tamanhos e cores contados, e um teste que recusa o que sair da regra. Ver [DESIGN.md](DESIGN.md). |
| **Quem usa manda** | Passado, presente e futuro editáveis; o incomum ganha um aviso, nunca uma trava. |

Em detalhe: [docs/architecture.pt-BR.md](docs/architecture.pt-BR.md).

## Segurança

<p align="center"><img src="docs/img/seguranca-pt.png" alt="Modelo de segurança: no celular, no caminho e no servidor, e a única exceção opcional" width="100%"></p>

Os dados financeiros são cifrados no celular antes de sair dele; o GitHub e o Cloudflare só veem texto cifrado e os avisos
não levam conteúdo. No celular de quem cuida, a chave fica selada pela digital — nada legível fica guardado no aparelho — e
o app tranca sozinho depois de um minuto fora. A única exceção, opcional — o conector da IA — e o modelo de ameaça
completo estão em [SECURITY.md](SECURITY.md).

## Destaques de engenharia

- **Zero dependências.** ~20 mil linhas de JavaScript, CSS e HTML puros — incluindo um gerador de `.xlsx` feito à mão,
  gráficos em SVG e o envio de Web Push (VAPID/ES256).
- **Sem servidor, no plano grátis.** Um app estático e um Worker do Cloudflare com um Durable Object (SQLite) para as
  inscrições de aviso, o cache de cotações e o servidor MCP. O GitHub é o banco de dados.
- **Testado como produto.** Mais de 400 verificações de regressão em Playwright, 68 de ponta a ponta (quem cuida lança e publica,
  o celular da família recebe, os dois batem), mais de 100 arquivos de teste de unidade, tudo rodado pelo CI com uma
  família fictícia, e uma comparação de telas pixel a pixel,
  antes × depois, nas mudanças de visual.
- **Funções puras para toda operação financeira** (`JSON → JSON`): o desfazer é exato e toda mudança é auditável.
- **PWA que funciona offline** — cache no service worker, compartilhar para o app (arquivos e texto de SMS), atalhos,
  instalável no iPhone, no Android e no computador.
- **Acessibilidade e cuidado com movimento** — alvos de toque de 44 px (medidos pelos testes com toques de verdade), letras ≥ 12 px, contraste ≥ 4,5:1, `prefers-reduced-motion`, rótulos nos
  botões de ícone.

<p align="center"><img src="docs/img/computador-pt.png" alt="O mesmo app no computador" width="100%"></p>

## Tecnologias

JavaScript (ES2023, sem framework) · HTML/CSS · Service Worker · Web Crypto (AES-GCM, PBKDF2, HKDF) · WebAuthn PRF ·
Web Push (VAPID) · IndexedDB · Cloudflare Workers + Durable Objects · API do GitHub (Git Data) · Model Context Protocol (MCP) ·
Claude · Playwright · Node.js

## Para ler mais

- [Estudo de caso](docs/case-study.pt-BR.md) — o problema, as decisões e o que saiu delas.
- [Arquitetura](docs/architecture.pt-BR.md) — fluxo dos dados, o motor de cálculo, sincronização e o conector MCP.
- [Segurança](SECURITY.md) — modelo de ameaça e como cada camada funciona.
- [Design](DESIGN.md) — o sistema visual.

## O conjunto

| | |
|---|---|
| [**Lastro**](https://github.com/BeBernos/Lastro-Business) | Finanças da família — caixa, cartão e investimentos, com criptografia de ponta a ponta |
| [**Mesa**](https://github.com/BeBernos/Mesa-Business) | Plano alimentar da família, montado por IA |
| [**Pulse**](https://github.com/BeBernos/Pulse-Business) | Treino de força com programas montados por IA e animações 2D/3D dos exercícios |
| [**Cesta**](https://github.com/BeBernos/Cesta-Business) | Pesquisa de preços de mercado, rota de compra e conferência da nota |

## Sobre

Desenhado e construído por **Bruno Bernos** — produto, UX e engenharia — com o Claude Code como par de programação.
Contato: [github.com/BeBernos](https://github.com/BeBernos).

## Licença

Copyright © 2026 Bruno Bernos. **Todos os direitos reservados.** O código está publicado só para avaliação; não há
permissão para usar, copiar, modificar ou distribuir. Veja [LICENSE](LICENSE). Interesse comercial: entre em contato.
