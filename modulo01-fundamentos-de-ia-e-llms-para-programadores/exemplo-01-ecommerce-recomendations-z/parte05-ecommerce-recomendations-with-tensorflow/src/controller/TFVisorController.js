// Liga o gráfico (tfjs-vis) aos eventos de treino.
// Não treina nada e não recomenda nada. Só desenha erro e precisão.
export class TFVisorController {
    #tfVisorView;
    #events;

    constructor({
        tfVisorView,
        events,
    }) {
        this.#tfVisorView = tfVisorView;
        this.#events = events;

        this.init();
    }

    static init(deps) {
        return new TFVisorController(deps);
    }

    async init() {
        this.setupCallbacks();
    }

    setupCallbacks() {
        // Um treino novo zera os pontos do gráfico, senão a curva nova
        // continua em cima da curva antiga.
        this.#events.onTrainModel(() => {
            this.#tfVisorView.resetDashboard();
        });

        // Cada época vira um ponto a mais nas duas linhas (precisão e erro).
        this.#events.onTFVisLogs(
            (log) => {
                this.#tfVisorView.handleTrainingLog(log);
            }
        );
    }
}
