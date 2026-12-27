// TensorFlow.js dentro do worker. Vira a global `tf`.
// A página não usa `tf` para treinar: só esta thread usa.
import 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js';
import { workerEvents } from '../events/constants.js';

// Memória do worker. Sobrevive entre o pedido de treino e o de recomendação
// porque estas variáveis estão fora das funções.
// _globalCtx = a régua da loja (mínimos, máximos, dicionários, vetores dos produtos).
// _model = a rede já treinada.
let _globalCtx = {};
let _model = null

// Quanto cada pista "fala alto" antes de entrar na rede.
// Não é aprendizado: é uma escolha fixa do exemplo.
// Categoria pesa mais, idade pesa menos.
const WEIGHTS = {
    category: 0.4,
    color: 0.3,
    price: 0.2,
    age: 0.1,
};

// Leva qualquer número para o intervalo 0..1, usando o mínimo e o máximo da loja.
// (valor - mínimo) / (máximo - mínimo).
// O `|| 1` evita divisão por zero quando todo mundo tem o mesmo preço ou a mesma idade.
const normalize = (value, min, max) => (value - min) / ((max - min) || 1)

// Mede a loja inteira ANTES de converter qualquer produto.
// Não devolve tensores. Devolve os números e dicionários que o encode vai usar.
function makeContext(products, users) {
    // Todas as idades e todos os preços, para achar as pontas da régua.
    const ages = users.map(u => u.age)
    const prices = products.map(p => p.price)

    const minAge = Math.min(...ages)
    const maxAge = Math.max(...ages)

    const minPrice = Math.min(...prices)
    const maxPrice = Math.max(...prices)

    // Set tira repetido. O spread volta a ser array.
    // A ordem vira o índice: a primeira cor única é 0, a segunda é 1...
    const colors = [...new Set(products.map(p => p.color))]
    const categories = [...new Set(products.map(p => p.category))]

    // { preto: 0, prata: 1, ... } e o mesmo para categoria.
    const colorsIndex = Object.fromEntries(
        colors.map((color, index) => {
            return [color, index]
        }))
    const categoriesIndex = Object.fromEntries(
        categories.map((category, index) => {
            return [category, index]
        }))

    // Idade média de quem comprou cada produto, para o produto "carregar"
    // uma pista de faixa etária mesmo sem olhar o usuário.
    const midAge = (minAge + maxAge) / 2
    const ageSums = {}
    const ageCounts = {}

    users.forEach(user => {
        user.purchases.forEach(p => {
            ageSums[p.name] = (ageSums[p.name] || 0) + user.age
            ageCounts[p.name] = (ageCounts[p.name] || 0) + 1
        })
    })

    // Um número 0..1 por produto. Produto sem comprador usa a idade do meio.
    const productAvgAgeNorm = Object.fromEntries(
        products.map(product => {
            const avg = ageCounts[product.name] ?
                ageSums[product.name] / ageCounts[product.name] :
                midAge

            return [product.name, normalize(avg, minAge, maxAge)]
        })
    )

    return {
        products,
        users,
        colorsIndex,
        categoriesIndex,
        productAvgAgeNorm,
        minAge,
        maxAge,
        minPrice,
        maxPrice,
        numCategories: categories.length,
        numColors: colors.length,
        // Tamanho do vetor de UM produto: preço + idade + uma casa por categoria + uma casa por cor.
        // Neste JSON: 2 + 4 + 8 = 14. O nome no código está escrito "dimentions" (typo do gabarito).
        dimentions: 2 + categories.length + colors.length
    }
}

// Liga UMA casa de um vetor e multiplica pelo peso.
// oneHot(2, 4) => [0, 0, 1, 0]. Com peso 0.4 => [0, 0, 0.4, 0].
// cast('float32') porque oneHot nasce inteiro e mul com decimal pede float.
const oneHotWeighted = (index, length, weight) =>
    tf.oneHot(index, length).cast('float32').mul(weight)

// Um produto vira um tensor 1D de `dimentions` números.
// 1D porque é UMA fileira. Várias fileiras juntas é que viram 2D.
function encodeProduct(product, context) {
    // Preço normalizado e já multiplicado pelo peso 0.2. Shape [1].
    const price = tf.tensor1d([
        normalize(
            product.price,
            context.minPrice,
            context.maxPrice
        ) * WEIGHTS.price
    ])

    // Idade média de quem compra ESTE produto, peso 0.1.
    // `?? 0.5` cobre um nome que não esteja no mapa.
    const age = tf.tensor1d([
        (
            context.productAvgAgeNorm[product.name] ?? 0.5
        ) * WEIGHTS.age
    ])

    // Uma luz acesa na categoria, com volume 0.4. Shape [numCategories].
    const category = oneHotWeighted(
        context.categoriesIndex[product.category],
        context.numCategories,
        WEIGHTS.category
    )

    // Uma luz acesa na cor, com volume 0.3. Shape [numColors].
    const color = oneHotWeighted(
        context.colorsIndex[product.color],
        context.numColors,
        WEIGHTS.color
    )

    // Cola os quatro pedaços numa fileira só: [preço, idade, categorias..., cores...].
    return tf.concat1d(
        [price, age, category, color]
    )
}

// Uma pessoa vira a MESMA fileira de 14 números, para poder ser colada num produto.
function encodeUser(user, context) {
    if (user.purchases.length) {
        // Cada compra vira um encodeProduct. stack empilha: shape [nCompras, 14].
        // mean(0) tira a média das linhas e volta para [14]: o "gosto médio".
        // reshape([1, 14]) deixa no formato de tabela com uma linha (um lote de 1).
        return tf.stack(
            user.purchases.map(
                product => encodeProduct(product, context)
            )
        )
            .mean(0)
            .reshape([
                1,
                context.dimentions
            ])
    }

    // Sem compras não existe gosto. Quase tudo zero.
    // Só a idade da própria pessoa fica acesa. Preço, categoria e cor ficam mudos.
    return tf.concat1d(
        [
            tf.zeros([1]),
            tf.tensor1d([
                normalize(user.age, context.minAge, context.maxAge)
                * WEIGHTS.age
            ]),
            tf.zeros([context.numCategories]),
            tf.zeros([context.numColors]),
        ]
    ).reshape([1, context.dimentions])
}

// Monta a prova com gabarito. Não calcula chance nenhuma: só escreve as fichas.
// Quem estuda as fichas é o model.fit, mais abaixo.
function createTrainingData(context) {
    const inputs = []
    const labels = []
    // Quem nunca comprou não tem gabarito, então fica de fora.
    context.users
        .filter(u => u.purchases.length)
        .forEach(user => {
            // dataSync() tira o tensor e devolve um array normal de números.
            // O reshape [1, 14] faz este array ter 14 posições.
            const userVector = encodeUser(user, context).dataSync()
            context.products.forEach(product => {
                const productVector = encodeProduct(product, context).dataSync()

                // some() devolve true/false, não 1/0.
                // O ternário interno vira a condição do some (1 é verdade, 0 é mentira).
                // true/false entra no tensor como 1/0: comprou / não comprou.
                const label = user.purchases.some(
                    purchase => purchase.name === product.name ?
                        1 :
                        0
                )
                // A pergunta da rede é a fileira da pessoa COLADA na fileira do produto.
                // 14 + 14 = 28 números.
                inputs.push([...userVector, ...productVector])
                labels.push(label)
            })
        })

    return {
        // Tabela: uma ficha por linha, 28 colunas. Por isso tensor 2D.
        xs: tf.tensor2d(inputs),
        // Uma coluna de respostas, uma por ficha. Shape [nFichas, 1], igual à saída da rede.
        ys: tf.tensor2d(labels, [labels.length, 1]),
        inputDimention: context.dimentions * 2
    }
}

// Cria a rede, estuda as fichas e devolve o modelo com os pesos ajustados.
async function configureNeuralNetAndTrain(trainData) {
    // sequential = as camadas em fila. A saída de uma é a entrada da próxima.
    const model = tf.sequential()

    // Primeira camada escondida. inputShape é a entrada (28 números), não é uma camada.
    // 128 neurônios, cada um olhando os 28 números com pesos próprios.
    // relu zera o que é negativo e deixa passar o que é positivo.
    model.add(
        tf.layers.dense({
            inputShape: [trainData.inputDimention],
            units: 128,
            activation: 'relu'
        })
    )
    // Segunda camada escondida. 64 neurônios olhando os 128 de cima.
    // O funil (128, 64, 32) vai comprimindo até sobrar o que ajuda a decidir.
    model.add(
        tf.layers.dense({
            units: 64,
            activation: 'relu'
        })
    )

    // Terceira camada escondida. 32 neurônios.
    model.add(
        tf.layers.dense({
            units: 32,
            activation: 'relu'
        })
    )
    // Saída: UM número. sigmoid espreme esse número para o intervalo 0..1.
    // Perto de 1 = "provavelmente compraria". Perto de 0 = "provavelmente não".
    model.add(
        tf.layers.dense({ units: 1, activation: 'sigmoid' })
    )

    // compile escolhe COMO estudar, ainda não estuda.
    // adam(0.01): quem mexe nos pesos. 0.01 é o tamanho do passo (o padrão do Adam é 0.001).
    // binaryCrossentropy: a nota de erro para resposta sim/não. Errar com confiança custa caro.
    // accuracy: fração de fichas em que o chute arredondado bate com o gabarito. Só para o gráfico.
    model.compile({
        optimizer: tf.train.adam(0.01),
        loss: 'binaryCrossentropy',
        metrics: ['accuracy']
    })

    // fit é a aula.
    // epochs: 100 passadas pelo baralho inteiro.
    // batchSize: corrige os pesos a cada 32 fichas, não a cada ficha e nem só no fim.
    // shuffle: embaralha para a rede não decorar a ordem das fichas.
    await model.fit(trainData.xs, trainData.ys, {
        epochs: 100,
        batchSize: 32,
        shuffle: true,
        callbacks: {
            // Roda no fim de cada época e manda erro/acerto para a página desenhar o gráfico.
            onEpochEnd: (epoch, logs) => {
                postMessage({
                    type: workerEvents.trainingLog,
                    epoch: epoch,
                    loss: logs.loss,
                    accuracy: logs.acc
                });
            }
        }
    })

    return model
}

// Maestro do treino. Chamado quando a página manda action: 'train:model'.
async function trainModel({ users }) {
    console.log('Training model with users:', users);
    // Avisa a página para o botão mostrar "Training...".
    postMessage({ type: workerEvents.progressUpdate, progress: { progress: 1 } });
    // Os usuários vieram na mensagem. Os produtos moram no arquivo.
    const products = await (await fetch('/data/products.json')).json()

    const context = makeContext(products, users)
    // Pré-calcula o vetor de cada produto uma vez.
    // Na recomendação a gente reutiliza, em vez de chamar encodeProduct de novo.
    context.productVectors = products.map(product => {
        return {
            name: product.name,
            meta: { ...product },
            vector: encodeProduct(product, context).dataSync()
        }
    })

    // Guarda para o recommend() usar depois, sem treinar outra vez.
    _globalCtx = context

    const trainData = createTrainingData(context)
    _model = await configureNeuralNetAndTrain(trainData)

    postMessage({ type: workerEvents.progressUpdate, progress: { progress: 100 } });
    postMessage({ type: workerEvents.trainingComplete });
}

// Dá uma nota 0..1 para cada produto deste usuário e devolve a lista ordenada.
// Não ensina a rede. Só usa os pesos que o fit já ajustou.
function recommend({ user }) {
    // Sem aula não há chute.
    if (!_model) return;
    const context = _globalCtx

    // A pessoa no mesmo formato numérico do treino. dataSync() => array de 14 números.
    const userVector = encodeUser(user, context).dataSync()

    // Uma linha por produto: [14 da pessoa + 14 do produto] = 28.
    const inputs = context.productVectors.map(({ vector }) => {
        return [...userVector, ...vector]
    })

    // Tabela [numProdutos, 28]. A rede exige 2D mesmo quando são poucos produtos.
    const inputTensor = tf.tensor2d(inputs)

    // Uma nota por produto, de uma vez. Shape [numProdutos, 1].
    const predictions = _model.predict(inputTensor)

    // Volta para array normal. scores[i] é a nota do produto i.
    const scores = predictions.dataSync()
    const recommendations = context.productVectors.map((item, index) => {
        return {
            ...item.meta,
            name: item.name,
            score: scores[index]
        }
    })

    // Maior nota primeiro. A tela desenha nesta ordem e não mostra o número.
    // Itens que a pessoa JÁ comprou costumam ficar no topo, porque o gabarito deles era 1.
    const sortedItems = recommendations
        .sort((a, b) => b.score - a.score)

    postMessage({
        type: workerEvents.recommend,
        user,
        recommendations: sortedItems
    });
}

// Correio do worker. A chave é o texto da action, o valor é a função.
const handlers = {
    [workerEvents.trainModel]: trainModel,
    [workerEvents.recommend]: recommend,
};

// Toda mensagem da página chega aqui.
// { action, ...data } separa o tipo do pedido do resto (users ou user).
self.onmessage = e => {
    const { action, ...data } = e.data;
    if (handlers[action]) handlers[action](data);
};
