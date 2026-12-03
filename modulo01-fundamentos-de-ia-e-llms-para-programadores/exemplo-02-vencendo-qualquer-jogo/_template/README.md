# Vencendo o Duck Hunt com YOLO

O jogo é o Duck Hunt em JavaScript (PixiJS). A parte deste módulo é a pasta `machine-learning`: a cada 200 ms a tela vira uma foto, um worker roda o YOLOv5 nano, e a mira atira no centro do que o modelo chamou de `kite`. O pato desenhado não existe no COCO. A classe mais parecida que esse modelo enxerga é a pipa (`kite`).

## Como rodar

Na pasta `_template`:

```
npm install
npm start
```

O jogo abre em `http://localhost:8080`. Precisa ser por um servidor. Abrir o `index.html` com `file://` quebra o carregamento do modelo.

O modelo já está em `machine-learning/yolov5n_web_model`. O webpack copia essa pasta para o site no build.

## O que o worker faz

`machine-learning/main.js` tira um print do canvas e manda para `machine-learning/worker.js`. O worker devolve `{ x, y, score }` e o jogo move a mira e chama o mesmo clique de um tiro.

A ordem dentro do worker:

1. `loadModelAndLabels` baixa `labels.json` e `model.json`, e esquenta o modelo com uma imagem falsa.
2. `preprocessImage` converte o print em um tensor `[1, 640, 640, 3]` com pixels entre 0 e 1.
3. `runInference` devolve três listas paralelas: caixas, confiança e classe.
4. `processPredictions` é um gerador. Ela entrega uma caixa de cada vez, só se a confiança passa de 0,5 e a classe é `kite`.
5. O `for...of` manda cada entrega para a tela com `postMessage`.

## `function*` e `yield`

Uma função normal calcula tudo e devolve um valor no `return`. Acabou.

`function*` é uma função geradora. O `*` avisa isso. Em vez de devolver a lista inteira, ela **pausa** em cada `yield` e entrega um item. Quem está do outro lado pede o próximo, e ela continua de onde parou. As variáveis locais (`index`, `threshold`) continuam vivas entre uma pausa e outra.

Um exemplo mínimo, fora do jogo:

```js
function* contar() {
    yield 1; // pausa e entrega 1
    yield 2; // quando pedirem o próximo, entrega 2
    yield 3;
}

const gerador = contar();
gerador.next(); // { value: 1, done: false }
gerador.next(); // { value: 2, done: false }
gerador.next(); // { value: 3, done: false }
gerador.next(); // { value: undefined, done: true }
```

`next()` é o botão de "me dá o próximo". `value` é o que estava no `yield`. `done: true` significa que a função chegou no fim.

O `for...of` é esse botão automático:

```js
for (const n of contar()) {
    console.log(n); // 1, depois 2, depois 3
}
```

Chamar `contar()` não roda o miolo na hora. Só cria o gerador. O miolo começa no primeiro `next()` ou no `for...of`.

No worker isso está aqui:

```js
function* processPredictions(...) {
    for (let index = 0; index < scores.length; index++) {
        if (scores[index] < 0.5) continue;
        if (_labels[classes[index]] !== 'kite') continue;
        yield { x, y, score, label }; // entrega esta caixa e espera
    }
}

for (const prediction of processPredictions(inferenceResults, width, height)) {
    postMessage({ type: 'prediction', ...prediction });
}
```

O modelo pode devolver dezenas de caixas. Quase todas são ignoradas pelo `continue` (confiança baixa ou classe errada). Cada `kite` que sobra pausa a função, o `for` manda o tiro, e só então a função olha a caixa seguinte. Não precisa de um array intermediário só para guardar o que já vai ser percorrido na hora.

`yield` não é `return`. `return` encerra. `yield` entrega e fica esperando o próximo pedido. Vários `yield` no mesmo gerador são várias entregas.

## Avaliação do que foi escrito

A estrutura está certa e acompanha o fluxo do gabarito: carregar, pré-processar com `tf.tidy`, inferir, filtrar `kite`, mandar o centro da caixa. O limiar 0,5 é uma escolha válida (o gabarito usa 0,4, um pouco mais solto). A memória dos tensores é liberada depois da inferência.

Dois problemas impediam o projeto de compilar e rodar. Os dois foram ajustados no `worker.js`:

1. **`await loadModelAndLabels()` no topo do arquivo.** O webpack empacota esse worker como script clássico. Script clássico não tem `await` solto fora de uma função. O build parava com `Top-level-await is only supported in EcmaScript Modules`. A chamada agora é `loadModelAndLabels()` sem `await`, igual ao restante do exemplo. O `onmessage` já ignora o frame enquanto `_model` ainda é `null`, então os primeiros 200 ms não quebram nada.
2. **Um `np` no fim do arquivo.** Era um texto sobrando. O arquivo até parseava, mas na hora de executar virava `ReferenceError: np is not defined` dentro do worker.

Um ponto para testar jogando, não no build: a ordem dos 4 números da caixa. O código trata como `[ymin, xmin, ymax, xmax]`, que é o formato do NMS do TensorFlow (o `model.json` tem `agnostic_nms`). O gabarito da parte 02 trata o primeiro número como X e multiplica pela largura. Se a mira acertar o eixo trocado, inverta: o primeiro número multiplica `originalWidth`, o segundo multiplica `originalHeight`.

O HUD mostra `Score:` com a confiança do modelo (`0.73`), não com os pontos do Duck Hunt. Isso vem do `layout.js`, que usa `data.score` nesse texto.
