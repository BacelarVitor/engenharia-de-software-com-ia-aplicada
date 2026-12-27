// Carrega o TensorFlow.js dentro do worker (thread separada da tela do jogo).
// importScripts só existe em worker clássico, não em <script type="module">.
importScripts('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@latest');

// O webpack copia esta pasta para a raiz do site (veja copy-webpack-plugin).
const MODEL_PATH = `yolov5n_web_model/model.json`;
const LABELS_PATH = `yolov5n_web_model/labels.json`;
// O YOLO deste exemplo foi exportado para olhar uma foto de 640 por 640.
const INPUT_MODEL_DIMENSIONS = [640, 640];

// Ficam fora das funções para sobreviver entre um frame e o próximo.
let _labels = [];
let _model = null;

// Baixa os nomes das classes (person, kite, ...) e o modelo.
// O "warmup" roda uma vez com uma imagem falsa: a primeira execução de verdade
// é bem mais lenta, e a gente prefere pagar esse custo agora, fora do jogo.
async function loadModelAndLabels() {
    await tf.ready();

    _labels = await (await fetch(LABELS_PATH)).json();
    _model = await tf.loadGraphModel(MODEL_PATH);

    const dummyInput = tf.ones(_model.inputs[0].shape);
    await _model.executeAsync(dummyInput);
    tf.dispose(dummyInput);
    postMessage({ type: 'model_loaded', labels: _labels });
}

// A foto do canvas vira o tensor que o modelo aceita: [1, 640, 640, 3], pixels de 0 a 1.
// tf.tidy joga fora os tensores temporários (a imagem crua, o resize) e devolve só o resultado.
function preprocessImage(imageData) {
    return tf.tidy(() => {
        const image = tf.browser.fromPixels(imageData);

        return tf.image
            .resizeBilinear(image, INPUT_MODEL_DIMENSIONS)
            .div(255)
            .expandDims(0);
    })
}

// Roda o modelo e devolve três listas paralelas, já como números de JavaScript:
// boxes[i] ocupa 4 números, scores[i] é a confiança, classes[i] é o índice do rótulo.
async function runInference(tensor) {
    const predictions = await _model.executeAsync(tensor);
    tf.dispose(tensor);

    const [boxes, scores, classes] = predictions;
    const [boxesData, scoresData, classesData] = await Promise.all([
        boxes.data(),
        scores.data(),
        classes.data()
    ]);

    predictions.forEach(t => t.dispose());

    return {
        boxes: boxesData,
        scores: scoresData,
        classes: classesData
    }
}

// function* cria um gerador. Ela não devolve a lista pronta.
// Cada yield pausa a função e entrega UM objeto para quem está no for...of.
// O próximo yield só acontece quando o for pede o próximo item.
// Assim a gente não monta um array só para, em seguida, percorrer esse array de novo.
function * processPredictions({ boxes, scores, classes }, originalWidth, originalHeight) {
    const threshold = 0.4;
    for (let index = 0; index < scores.length; index++) {
        // Confiança baixa: ignora e segue para a próxima caixa.
        if (scores[index] < threshold) continue;

        // A classe chega como 33.0. Math.round evita _labels[33.2] === undefined.
        const label = _labels[Math.round(classes[index])];
        // O pato do desenho é parecido com uma pipa. O COCO não tem classe "duck",
        // então o exercício filtra a classe "kite".
        if (label !== 'kite') continue;

        // Cada caixa são 4 números entre 0 e 1, nesta ordem: [x1, y1, x2, y2].
        // x é a horizontal (multiplica a largura). y é a vertical (multiplica a altura).
        // Tratar o primeiro número como ymin manda a mira para o chão e gasta a munição.
        let [x1, y1, x2, y2] = boxes.slice(index * 4, (index + 1) * 4);
        x1 *= originalWidth;
        x2 *= originalWidth;
        y1 *= originalHeight;
        y2 *= originalHeight;

        const x = x1 + (x2 - x1) / 2;
        const y = y1 + (y2 - y1) / 2;

        // Entrega o centro da caixa e pausa até o for...of pedir o próximo.
        yield { x, y, score: scores[index].toFixed(2), label };
    }
}

// Sem await na frente. O webpack deste projeto empacota o worker como script
// clássico, e script clássico não aceita await solto no topo do arquivo.
// A função segue rodando em paralelo. Enquanto _model for null, o onmessage
// de baixo ignora os frames.
loadModelAndLabels();

self.onmessage = async ({ data }) => {
    if (data.type !== 'predict') return
    if (!_model) return;

    const input = preprocessImage(data.image);
    const { width, height } = data.image;
    const inferenceResults = await runInference(input);

    // for...of em um gerador pede um yield de cada vez.
    // Cada pausa vira uma mensagem para a tela do jogo.
    for (const prediction of processPredictions(inferenceResults, width, height)) {
        postMessage({
            type: 'prediction',
            ...prediction
        });
    }
};
