import tf from '@tensorflow/tfjs-node';
import {
    CATEGORIAS,
    QUANTIDADE_PESSOAS,
    gerarPessoas,
    vetorDaCategoria,
    vetorDaPessoa,
} from './pessoas.js'

async function trainModel(inputXs, outputYs) {
    const model = tf.sequential()

    // Primeira camada da rede:
    // idade normalizada + cores do arco-íris + cidades

    // 80 neuronios = aqui coloquei tudo isso, pq tem pouca base de treino
    // quanto mais neuronios, mais complexidade a rede pode aprender
    // e consequentemente, mais processamento ela vai usar

    // A ReLU age como um filtro:
    // É como se ela deixasse somente os dados interessantes seguirem viagem na rede
    /// Se a informação chegou nesse neuronio é positiva, passa para frente!
    // se for zero ou negativa, pode jogar fora, nao vai servir para nada
    const tamanhoEntrada = inputXs.shape[1]
    model.add(tf.layers.dense({ inputShape: [tamanhoEntrada], units: 150000, activation: 'relu' }))

    // Saída: 3 neuronios
    // um para cada categoria (premium, medium, basic)

    // activation: softmax normaliza a saida em probabilidades
    model.add(tf.layers.dense({ units: 3, activation: 'softmax' }))

    // Compilando o modelo
    // optimizer Adam ( Adaptive Moment Estimation)
    // é um treinador pessoal moderno para redes neurais: s
    // ajusta os pesos de forma eficiente e inteligente
    // aprender com historico de erros e acertos

    // loss: categoricalCrossentropy
    // Ele compara o que o modelo "acha" (os scores de cada categoria)
    // com a resposta certa
    // a categoria premium será sempre [1, 0, 0]

    // quanto mais distante da previsão do modelo da resposta correta
    // maior o erro (loss)
    // Exemplo classico: classificação de imagens, recomendação, categorização de
    // usuário
    // qualquer coisa em que a resposta certa é "apenas uma entre várias possíveis"

    model.compile({
        optimizer: 'adam',
        loss: 'categoricalCrossentropy',
        metrics: ['accuracy']
    })

    // Treinamento do modelo
    // verbose: desabilita o log interno (e usa só callback)
    // epochs: quantidade de veses que vai rodar no dataset
    // shuffle: embaralha os dados, para evitar viés
    await model.fit(
        inputXs,
        outputYs,
        {
            verbose: 0,
            epochs: 500,
            shuffle: true,
            callbacks: {
                onEpochEnd: (epoch, log) => console.log(
                   `Epoch: ${epoch}: loss = ${log.loss}`
                )
            }
        }
    )

    return model
}

async function predict(model, pessoa) {
    // transformar o array js para o tensor (tfjs)
    const tfInput = tf.tensor2d(pessoa)

    // Faz a predição (output será um vetor de 3 probabilidades)
    const pred = model.predict(tfInput)
    const predArray = await pred.array()
    return predArray[0].map((prob, index) => ({ prob, index }))
}

const pessoas = gerarPessoas(QUANTIDADE_PESSOAS)
const tensorPessoasNormalizado = pessoas.map(vetorDaPessoa)
const tensorLabels = pessoas.map(pessoa => vetorDaCategoria(pessoa.categoria))

// Criamos tensores de entrada (xs) e saída (ys) para treinar o modelo
const inputXs = tf.tensor2d(tensorPessoasNormalizado)
const outputYs = tf.tensor2d(tensorLabels)

// quanto mais dado melhor!
// assim o algoritmo consegue entender melhor os padrões complexos
// dos dados
const model = await trainModel(inputXs, outputYs)

// const pessoa = { nome: 'Gabriel', idade: 40, cor: 'Vermelho', localizacao: 'Florianopolis' }
const pessoa = { nome: 'Auris', idade: 61, cor: 'Preto', localizacao: 'São Paulo' }
const pessoaTensorNormalizado = [vetorDaPessoa(pessoa)]

const predictions = await predict(model, pessoaTensorNormalizado)
const results = predictions
    .sort((a, b) => b.prob - a.prob)
    .map(p => `${CATEGORIAS[p.index]} (${(p.prob * 100).toFixed(2)}%)`)
    .join('\n')
console.log(`${pessoa.nome}, ${pessoa.idade} anos, ${pessoa.cor}, ${pessoa.localizacao}`)
console.log(results)
