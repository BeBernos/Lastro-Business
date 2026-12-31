---
name: Lastro
description: O hub de patrimônio da família — caixa, cartão e carteira num app escuro, sem quadros, com um número fino por tela.
colors:
  fundo: "#100C12"
  elevado: "#1B151E"
  campo: "#241C27"
  texto: "#F5EFEA"
  texto2: "#C6BBC0"
  apagado: "#9C9097"
  fio: "rgba(245, 239, 234, .15)"
  pessego: "#FFB08A"
  alerta: "#FF8279"
  dado: "#F5EFEA"
  dado-medio: "#A2969D"
  dado-fraco: "#62575E"
typography:
  numero:
    fontFamily: "Hanken Grotesk, sans-serif"
    fontSize: "80px"
    fontWeight: 300
    lineHeight: 0.95
    letterSpacing: "-0.045em"
  digitado:
    fontFamily: "Hanken Grotesk, sans-serif"
    fontSize: "40px"
    fontWeight: 300
  titulo:
    fontFamily: "Hanken Grotesk, sans-serif"
    fontSize: "20px"
    fontWeight: 500
  secao:
    fontFamily: "Hanken Grotesk, sans-serif"
    fontSize: "17px"
    fontWeight: 500
  corpo:
    fontFamily: "Hanken Grotesk, sans-serif"
    fontSize: "15px"
    fontWeight: 400
  apoio:
    fontFamily: "Hanken Grotesk, sans-serif"
    fontSize: "13px"
    fontWeight: 400
  eixo:
    fontFamily: "Hanken Grotesk, sans-serif"
    fontSize: "12px"
    fontWeight: 400
rounded:
  nenhum: "0"
  campo: "12px"
  folha: "24px"
  redondo: "999px"
spacing:
  lado: "24px"
  secao: "28px"
components:
  botao-principal:
    backgroundColor: "{colors.texto}"
    textColor: "{colors.fundo}"
    rounded: "{rounded.folha}"
  botao-secundario:
    backgroundColor: "{colors.campo}"
    textColor: "{colors.texto}"
    rounded: "{rounded.folha}"
  campo:
    backgroundColor: "{colors.campo}"
    textColor: "{colors.texto}"
    rounded: "{rounded.campo}"
  folha:
    backgroundColor: "{colors.elevado}"
    rounded: "{rounded.folha}"
---

# A regra do visual: "Régua" (v15.0, 31/12/2026)

O Bruno cansou do visual e disse por quê: **"Não temos regra, precisamos criar uma regra."** Pediu **"um visual premium"**, viu três
direções e escolheu esta: **sem quadros, número fino**. Esta página é a regra. O teste `testes/unidade/teste-v150.mjs` recusa o que
sair dela, no estilo e nas telas. Precisa de algo que não está aqui? Mude a regra primeiro (aqui, no `:root` do `app/estilo.css` e no
teste), e só com o Bruno sabendo.

## 1. Toda tela é igual

De cima para baixo, sempre nesta ordem e nas mesmas alturas:

1. **Topo**: o nome da tela (ou as vistas dela: `Conta | Cartão`, `Patrimônio | Detalhes`), uma linha embaixo, e busca, olho e menu.
2. **Um número**: a resposta da tela. O rótulo em cima diz o que é. Cada tela tem **um** só.
3. **Uma frase**: o que fazer com o número, ou por que ele é assim.
4. **Um gráfico**, com a régua embaixo e a agulha em hoje.
5. **Até três fatos**: os outros números que importam. Tocar leva ao porquê.
6. **Listas**. Tudo o que vem depois é lista, com título de seção.

Quem monta os cinco primeiros é `cabecaDaTela` (`app/cabeca.js`); quem desenha é `htmlTopoCarvao` (`app/v10.js`). As listas são de
`app/telas.js`, `app/telaCartao.js`, `app/hoje.js`, `app/detalhes.js` e `app/v12.js`.

## 2. Sem quadros

O que separa as coisas é **espaço e um fio de 1 px**. Fundo próprio só em: barra de baixo, folha, aviso, campo e botão. Nenhuma lista,
seção ou bloco tem fundo, borda em volta, canto redondo ou sombra. Quadro dentro de quadro não existe.

## 3. Letra

**Hanken Grotesk**, só estes tamanhos (`--t1` a `--t6` e `--num`):

| Tamanho | Uso |
|---|---|
| 12 | eixo do gráfico, rótulo dos fatos, dia da semana |
| 13 | texto de apoio, a segunda linha de uma lista |
| 15 | corpo, título de uma linha, valores |
| 17 | título de seção, valor dos fatos |
| 20 | título da tela, dia (fino) |
| 40 | valor que se digita, número de uma folha |
| 80 (88 no computador) | o número da tela; encolhe se não couber, sem mudar a altura do lugar |

Pesos: **300** (o número, os dias e o que se digita), **400**, **500** e **600** (só o que está marcado no gráfico e na barra). Nada menor
que 12 px.

## 4. Cor

Só estas, sempre pelo nome (nunca o código solto numa regra ou no HTML):

| Nome | Cor | Uso |
|---|---|---|
| `--fundo` | `#100C12` | a tela |
| `--elevado` | `#1B151E` | barra, folha, aviso |
| `--campo` | `#241C27` | campo e botão |
| `--texto` | `#F5EFEA` | títulos e valores |
| `--texto2` | `#C6BBC0` | frases |
| `--apagado` | `#9C9097` | apoio |
| `--pessego` | `#FFB08A` | **o que se toca, hoje e o alvo**. Nada mais |
| `--alerta` | `#FF8279` | o que passou, venceu ou caiu |
| `--dado` | `#F5EFEA` | a parte do gráfico que importa |
| `--dado-medio` | `#A2969D` | a segunda parte |
| `--dado-fraco` | `#62575E` | a terceira parte e os outros meses |

O fio é o texto a 15%. Sem verde, sempre escuro. As cores das categorias só aparecem no editor de categorias. Estado nunca é só cor:
vai com palavra ou ícone.

## 5. Canto e espaço

Cantos: **0** (gráfico), **12** (campo), **24** (folha e botão) e **redondo**. Lado da tela: 24. Entre seções: 28. Nada encosta em nada
(8 px no mínimo; a bateria confere em R36 e R36b).

## 6. Lista

Uma linha só para tudo (`linhaCv`, `app/carvao.js`): à esquerda, quando há, o dia (número fino, semana embaixo) ou o círculo de marcar;
no meio o nome e, embaixo, o apoio; à direita o valor, **sem "R$"** (`semRS`: a tela inteira é dinheiro; o "R$" fica no número, nas frases
e nas folhas). Entrada leva `+`. Lista longa mostra o começo e "Ver tudo (n)". Barra (`barrasAlvoCv`) é um fio com a parte cheia e um
risco pêssego no alvo.

## 7. Gráfico

`linhaRegua` e `colunasRegua` (`app/regua.js`): o eixo é uma **régua** de tracinhos de ponta a ponta, com a **agulha** pêssego em hoje.
Linha de 1,75 px; o que ainda não aconteceu é tracejado. Colunas retas de 10 px; a escolhida clara, as outras apagadas. Um eixo só. Escrito,
só o ponto que importa. Todo gráfico tem `aria-label` com a conclusão.

**Com o dedo (v15.2, `ligarDicas`)**: deslizar de lado lê o gráfico inteiro, sempre no ponto mais perto; o valor fica parado em cima do gráfico,
onde o dedo não tapa. Para cima e para baixo, a tela rola e nada aparece. Ponto mais estreito que o dedo (32 px, um dia do mês) não abre no toque:
a bolha traz "Ver o dia". Coluna larga (um mês) abre no toque. Gráfico que não cabe rola de lado.

## 8. Computador (a partir de 960 px)

A janela inteira, sempre (o Bruno, 31/12: "preencha toda a tela e não fique cortado"). Menu à esquerda e duas partes: o número, o gráfico e os
fatos, parados, com o **gráfico crescendo até encher a altura**; e as listas, rolando, em **uma, duas ou três colunas** de pelo menos 328 px,
conforme a largura. Encher não é esticar: linha nenhuma atravessa a tela. Cada seção fica inteira numa coluna. A partir de 1560 px as listas
cortadas mostram 12 linhas. O Hoje, que é curto, ganha as últimas compras e as categorias do cartão. Conferir em 960, 1280, 1920 e 2560 px (R42).

## 9. Dedo

Tudo o que se toca tem pelo menos **44 px de altura**, mesmo que o desenho seja menor (a área cresce com `::after`). Deslizar de lado em cima do
número do Mês troca o mês. A bateria mede (R42b).

## 10. Movimento

O que se mexe explica: o destaque escorre até a aba tocada, a barra encolhe ao rolar, o ＋ abre a pilha de opções, a folha segue o dedo.
Tudo desliga com "reduzir movimento".

## 11. Ícone

O anel e o pássaro (o Bruno mandou manter), lisos: fundo `--fundo`, anel `--texto` sobre `--dado-fraco`, pássaro `--pessego` e `--texto`. O
desenho é `app/icons/logo.svg` (`marca.svg` sem o fundo); os PNGs saem dele. PNG novo ganha nome novo (`-v3`…), senão o Android não troca.

## Tela a tela

| Tela | Número | Gráfico | Fatos |
|---|---|---|---|
| Hoje | livre até a fatura fechar | gasto do mês × o ritmo da meta | Na conta · Fatura · Investido |
| Mês, Conta | na conta hoje | saldo dia a dia (tocar abre o dia) | Falta entrar · Falta pagar · Fecha com |
| Mês, Cartão | a fatura | todas as faturas e a meta (tocar troca o mês) | Ainda cabe · No ritmo · Meta |
| Patrimônio | investido | 12 meses | Renda · Aporte · Daqui a 5 anos |
| Plano | passos feitos | a sobra dos próximos 12 meses | Reserva · Dólar · Próximo passo |
| Mais | sobra só com o salário | os últimos meses | Gasto · Teto · Por dia |

Os visuais anteriores (Brasa, Carvão, Meia-noite) estão em `docs/HISTORICO.md` e `docs/repaginacao/`: não valem mais. Os nomes
`-cv`, `v10` e `carvao` ficaram no código (é só nome).
