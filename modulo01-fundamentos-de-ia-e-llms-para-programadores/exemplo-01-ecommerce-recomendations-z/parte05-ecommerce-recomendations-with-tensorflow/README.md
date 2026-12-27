# Sistema de recomendação de e-commerce

Este é o **exemplo 01, parte 05**: o gabarito completo da loja que recomenda **produto para uma pessoa**.

Pasta:

`modulo01-fundamentos-de-ia-e-llms-para-programadores/exemplo-01-ecommerce-recomendations-z/parte05-ecommerce-recomendations-with-tensorflow`

A loja tem 10 produtos e alguns usuários com idade e histórico de compras. Ao escolher uma pessoa, a rede dá uma nota de 0 a 1 para cada produto ("qual a chance de esta pessoa comprar isto?") e a grade é reordenada da maior nota para a menor.

## Como rodar

```
npm install
npm start
```

Abre em `http://localhost:3000`. O README antigo deste gabarito dizia porta 8080 e tratava o TensorFlow como "melhoria futura". As duas coisas estão desatualizadas: o script sobe na 3000 e a rede já está implementada.

Para ver a recomendação: espere o treino (o painel do tfjs-vis abre sozinho), escolha um usuário no select. A grade de baixo muda de ordem. "Run Recommendation" repete essa conta. "Train Model" estuda de novo, agora com as compras feitas nesta aba.

---

## Comparação: não existe outra cópia completa fora da pasta `-z`

Procurei na pasta do módulo, no upstream do curso e no disco. O projeto de mesmo nome **não tem** um irmão completo fora do `-z`. O que fica fora, na mesma pasta do módulo, é o exercício:

`exemplo-01-ecommerce-recomendations-template`

As partes 01 a 04, dentro do `-z`, são o mesmo projeto crescendo. A parte 05 é o fim dessa escada.

| Onde | O que tem | O que falta em relação à parte 05 |
|---|---|---|
| Template (fora do `-z`) | A tela inteira, os controllers, os services e o correio de eventos | O cérebro. O worker só finge progresso e a função `recommend` está comentada. Sem isso a grade nunca reordena. |
| Parte 04 | Tudo da parte 05, inclusive treino, vetor e rede | O corpo de `recommend`. Treina e não chuta. |
| Parte 05 | Treino e recomendação | É o gabarito. Os furos abaixo são do próprio gabarito, não de uma parte anterior. |

Diferenças pequenas que não mudam a recomendação:

- No template o visor abre no load e tem um `renderData` (pesos, catálogo, usuários) que ninguém preenche. A parte 05 abre o visor só na primeira época e apagou esse método morto.
- O texto do botão, no fim do treino, volta como "Train Model" na parte 05 e como "Train Recommendation Model" no template.

### Furos que continuam na parte 05

Nada disso quebra a demo. São coisas que o gabarito deixou pela metade.

1. **A nota não aparece no card.** O worker manda `score`, o card guarda o produto inteiro no `data-product`, e o HTML não tem `{{score}}`. Você vê a ordem mudar e não vê o número.
2. **Quem já comprou o item continua vendo esse item no topo.** O gabarito da ficha é 1 para "comprou". A rede aprende a devolver nota alta justamente para o que a pessoa já levou. Não há um filtro "tira o que já está no histórico".
3. **`events.tfvisLogs` e `events.tfvisData` não existem** em `constants.js`. Só existem em `workerEvents`. O gráfico funciona por acidente: os dois lados leem a mesma chave `undefined`, e o navegador vira isso na string `"undefined"`.
4. **`onProgressUpdate` está declarado duas vezes** em `events.js`. A segunda definição substitui a primeira. O corpo é igual.
5. **`index.js` passa `productService` para o `UserController` e `userService` para o `ProductController`.** Os construtores ignoram esses campos.
6. **O worker nunca manda `tfvis:data`.** O `WorkerController` escuta esse recado à toa.
7. **Tensores não são liberados** (`tf.tidy` / `dispose`). Numa loja de 10 produtos não estoura. Numa sessão longa a memória da conta vai crescendo.
8. **O nome `dimentions` está escrito errado** de propósito do gabarito. Trocar só num lugar quebra o shape.

---

## Versão "como se tivesse 5 anos"

Tem uma lojinha de brinquedos com 10 prateleiras. Cada cliente tem um caderninho do que já levou para casa.

A página é o balcão. Ela precisa continuar atendendo enquanto alguém estuda. Por isso o estudo acontece numa **sala ao lado** (o worker). O balcão e a sala só trocam bilhete.

O estudo é uma brincadeira de "combina ou não combina":

1. A sala mede a loja. Qual o brinquedo mais barato, qual o mais caro, quais cores existem, quais tipos existem. Isso é a régua. Sem a régua, "R$ 129" e "25 anos" não cabem na mesma conta.
2. Cada brinquedo vira uma fileira de números. Tipo acende uma luz, cor acende outra, preço vira um número entre 0 e 1, e a idade de quem costuma levar aquele brinquedo vira outro número.
3. Cada cliente vira a **média** das fileiras do que já levou. Isso é o gosto dele. Quem nunca levou nada fica quase todo apagado, só com a idade acesa.
4. A sala escreve fichas: "gosto da Ana + fone" com a resposta "ela comprou" ou "ela não comprou".
5. Uma máquina olha as fichas muitas vezes e ajusta uns botões internos até errar menos.
6. Quando você escolhe a Ana de novo, a máquina cola o gosto dela em cada brinquedo, dá uma nota, e o balcão coloca a nota mais alta na frente.

A máquina não lê "Fones de Ouvido". Ela lê a fileira de números. O nome só volta na hora de desenhar o card.

---

## Versão a fundo

### As peças

```
index.html
  └─ src/index.js                 monta tudo e dispara o primeiro treino
       ├─ view/                   só mexe no HTML
       ├─ controller/             liga clique, dado e recado
       ├─ service/                JSON + sessionStorage
       ├─ events/                 correio da página (CustomEvent no document)
       └─ workers/modelTrainingWorker.js
                                  a única parte que cria tensor e treina
```

A página e o worker não compartilham variável. A conversa é `postMessage`.

| Direção | `action` / `type` | O que vai no bilhete |
|---|---|---|
| Página → worker | `train:model` | a lista de usuários |
| Worker → página | `progress:update` | `{ progress: 1 }` ou `{ progress: 100 }` |
| Worker → página | `training:log` | época, erro, precisão |
| Worker → página | `training:complete` | acabou |
| Página → worker | `recommend` | um usuário |
| Worker → página | `recommend` | o mesmo usuário e a lista ordenada, cada item com `score` |

Dentro da página o mesmo assunto vira `CustomEvent`. O `WorkerController` é o tradutor.

### O que acontece ao abrir a aba

1. `index.js` lê `data/users.json`, grava no `sessionStorage` e manda treinar. Isso é automático. O Josézin ainda não existe.
2. Os controllers ligam os botões e desenham os 10 produtos na ordem do arquivo, com "Buy Now" desligado.
3. `renderUsers` lê o JSON de novo (apaga o storage e regrava), coloca o Josézin (id 99, sem compras) na frente do select e avisa o painel de compras.
4. O worker, na outra thread, busca `products.json`, mede a loja, monta as fichas e treina 100 épocas. Cada época manda um ponto para o gráfico.
5. No fim, o botão "Run Recommendation" continua desligado até você escolher alguém. Escolher alguém já pede a recomendação. Se o treino ainda não acabou, esse pedido é jogado fora e você usa o botão verde depois.

Comprar ou apagar **não retreina**. Atualiza o storage e o histórico. "Run Recommendation" busca o usuário de novo, então a compra nova entra no vetor da pessoa, mas os pesos da rede continuam os do último "Train Model".

### `makeContext` não normaliza o produto

Ele só mede:

- menor e maior preço (39,99 e 199,99 neste JSON);
- menor e maior idade;
- um índice por categoria (`eletrônicos`, `vestuário`, `calçados`, `acessórios`);
- um índice por cor (8 cores);
- a idade média de quem comprou cada produto, essa sim já normalizada;
- `dimentions = 2 + 4 + 8 = 14`.

`normalize` é a regra de três `(valor - min) / (max - min)`. Quem chama isso no preço e na idade, e quem cria tensor, é o `encode`.

### O que o encode faz

`encodeProduct` produz um tensor **1D** de 14 números, nesta ordem:

1. preço normalizado × 0,2
2. idade média normalizada de quem compra aquele produto × 0,1
3. one-hot da categoria × 0,4 (4 casas, uma acesa)
4. one-hot da cor × 0,3 (8 casas, uma acesa)

Exemplo do fone, R$ 129,99, preto, eletrônicos, com preço entre 39,99 e 199,99:

```
preço     (129.99 - 39.99) / (199.99 - 39.99) = 0.5625 × 0.2 = 0.1125
categoria eletrônicos aceso → [0.4, 0, 0, 0]
cor       preto aceso       → [0.3, 0, 0, 0, 0, 0, 0, 0]
```

`encodeUser`, para quem já comprou, faz esse encode em cada compra, empilha (`stack` → 2D) e tira a média das linhas (volta a 1D). Para quem nunca comprou, devolve zeros e só a idade da própria pessoa.

Logo em seguida o código chama `.dataSync()` e volta a ser um array JavaScript. O tensor existe durante a conta. A ficha guardada é um array, porque colar pessoa + produto com `[...a, ...b]` é mais simples assim. `tf.tensor2d` recria o tensor na hora de treinar e na hora de prever.

### Quando é 1D e quando é 2D

Um item é uma fileira: **1D**, shape `[14]`.

Uma pilha de itens é uma tabela: **2D**, shape `[linhas, colunas]`.

A rede sempre quer 2D na entrada, no formato `[quantidade de exemplos, tamanho da ficha]`. Um exemplo sozinho vai como `[1, 14]`. Esse primeiro eixo é o lote (batch). Por isso o `encodeUser` termina com `.reshape([1, 14])`, e os rótulos são `[nFichas, 1]` para casar com a saída de um neurônio.

`createTrainingData` não decide chance. Ele escreve a prova:

```
[14 números da pessoa][14 números do produto]  →  1 se o nome está nas compras, senão 0
```

São 10 fichas por usuário que tem histórico. `xs` tem shape `[n, 28]`. `ys` tem shape `[n, 1]`.

### A rede

Quatro camadas `dense` em fila (`sequential`). Cada neurônio faz `ativação(soma dos pesos × entradas + viés)`. Treinar é ajustar esses pesos. Nada além disso.

| Camada | Neurônios | Ativação | Papel |
|---|---|---|---|
| entrada | os 28 números da ficha | — | `inputShape`, não é camada |
| 1ª escondida | 128 | ReLU | muitos olhos em cima dos 28 números |
| 2ª escondida | 64 | ReLU | comprime |
| 3ª escondida | 32 | ReLU | comprime de novo |
| saída | 1 | sigmoid | uma nota entre 0 e 1 |

128, 64 e 32 não saem de uma fórmula. É o formato de funil escolhido para o exemplo. Para 10 produtos isso é rede demais: ela consegue decorar as fichas (overfitting). Uma menor aprenderia o mesmo aqui. Potência de 2 é costume, não regra.

**ReLU** é `max(0, x)`. Sem alguma ativação, empilhar camadas não muda nada: soma de somas continua sendo uma soma só, e a rede só aprenderia reta. ReLU é a escolha padrão porque é barata e o sinal de correção não desaparece nas camadas de cima. Sigmoid nas camadas escondidas achataria esse sinal.

**Sigmoid** é `1 / (1 + e^(-x))`. Qualquer número vira algo entre 0 e 1. Cabe na saída porque a pergunta é "compraria?" e a resposta é uma probabilidade. Não cabe nas camadas do meio.

**binaryCrossentropy** mede o erro de uma resposta sim/não. Dizer 0,9 quando a pessoa comprou custa pouco. Dizer 0,01 quando ela comprou custa muito. O `loss` do gráfico é a média desse erro e deve cair ao longo das 100 épocas.

**Adam** é quem mexe nos pesos depois que o erro é medido. Ele lembra a direção das correções recentes (embalo) e dá um passo de tamanho diferente para cada peso. `0.01` é o passo base, dez vezes o padrão (`0.001`), para esta base pequena aprender rápido. Passo grande demais faz o erro pular. Passo pequeno demais deixa o treino lento.

Uma época: embaralha, pega 32 fichas, a rede chuta, o erro é medido, o Adam mexe nos pesos, repete até o baralho acabar. Isso acontece 100 vezes. `predict`, na recomendação, só chuta. Não mexe em peso.

### O que você deve olhar primeiro no código

1. `src/index.js` — a ordem em que a página nasce.
2. `src/controller/WorkerController.js` — a tradução página ↔ worker.
3. `src/workers/modelTrainingWorker.js` — régua, vetor, ficha, rede e nota.

Os comentários nesses arquivos foram escritos para ler junto com este README. A lógica do gabarito não foi alterada.
