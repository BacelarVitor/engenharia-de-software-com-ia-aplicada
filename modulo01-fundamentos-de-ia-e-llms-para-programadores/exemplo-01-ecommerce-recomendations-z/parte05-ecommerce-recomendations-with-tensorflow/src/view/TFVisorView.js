import { View } from './View.js';

// Desenha as duas curvas do tfjs-vis: precisão e erro, uma por época.
// O visor é um painel flutuante que a lib injeta na página. Não é um div nosso.
export class TFVisorView extends View {
    // Guarda os logs crus. O gráfico em si usa os pontos abaixo, não este array.
    #logs = [];
    // { x: época, y: erro } de cada rodada.
    #lossPoints = [];
    // { x: época, y: precisão } de cada rodada.
    #accPoints = [];
    // Abre o painel só na primeira época, para ele não aparecer vazio no load.
    #isVisOpen = false;

    constructor() {
        super();
    }

    // Treino novo: esquece a curva anterior.
    // Não fecha o painel. Os arrays vazios fazem o próximo render começar do zero.
    resetDashboard() {
        this.#logs = [];
        this.#lossPoints = [];
        this.#accPoints = [];
    }

    handleTrainingLog(log) {
        if (!this.#isVisOpen) {
            // tfvis é global, carregado pelo <script> do index.html antes do module.
            tfvis.visor().open();
            this.#isVisOpen = true;
        }

        const { epoch, loss, accuracy } = log;
        this.#lossPoints.push({ x: epoch, y: loss });
        this.#accPoints.push({ x: epoch, y: accuracy });
        this.#logs.push(log);

        // Redesenha a linha inteira a cada época. Por isso os pontos ficam acumulados.
        tfvis.render.linechart(
            {
                name: 'Precisão do Modelo',
                tab: 'Treinamento',
                style: { display: 'inline-block', width: '49%' }
            },
            { values: this.#accPoints, series: ['precisão'] },
            {
                xLabel: 'Época (Ciclos de Treinamento)',
                yLabel: 'Precisão (%)',
                height: 300
            }
        );

        tfvis.render.linechart(
            {
                name: 'Erro de Treinamento',
                tab: 'Treinamento',
                style: { display: 'inline-block', width: '49%' }
            },
            { values: this.#lossPoints, series: ['erros'] },
            {
                xLabel: 'Época (Ciclos de Treinamento)',
                yLabel: 'Valor do Erro',
                height: 300
            }
        );
    }
}
