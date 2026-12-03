import { workerEvents } from "../events/constants.js";

// Ponte entre a thread da página e a thread do worker.
// A página fala por Events (document). O worker fala por postMessage.
// Esta classe traduz um idioma no outro.
export class WorkerController {
    // A instância do Worker criada em index.js.
    #worker;
    // A classe Events, usada como correio da página.
    #events;
    // Trava: recomendação antes do fim do treino é ignorada.
    #alreadyTrained = false;

    constructor({ worker, events }) {
        this.#worker = worker;
        this.#events = events;
        this.#alreadyTrained = false;
        this.init();
    }

    async init() {
        this.setupCallbacks();
    }

    // Atalho usado pelo index.js: cria e devolve o controller.
    static init(deps) {
        return new WorkerController(deps);
    }

    setupCallbacks() {
        // Botão "Train Model" (ou qualquer dispatchTrainModel) chega aqui.
        // Zera a trava e manda os usuários para o worker.
        this.#events.onTrainModel((data) => {
            this.#alreadyTrained = false;
            this.triggerTrain(data);
        });

        // O worker terminou. A partir daqui recomendação é aceita.
        this.#events.onTrainingComplete(() => {
            this.#alreadyTrained = true;
        });

        // Alguém pediu recomendação (select de usuário ou botão verde).
        // `data` aqui é o objeto do usuário, não um envelope.
        this.#events.onRecommend((data) => {
            if (!this.#alreadyTrained) return

            this.triggerRecommend(data);
        });

        // Estes recados disparam dezenas de vezes (uma por época).
        // Não poluem o console.
        const eventsToIgnoreLogs = [
            workerEvents.progressUpdate,
            workerEvents.trainingLog,
            workerEvents.tfVisData,
            workerEvents.tfVisLogs,
            workerEvents.trainingComplete,
        ]

        // Tudo o que o worker manda cai nesta função.
        this.#worker.onmessage = (event) => {
            if (!eventsToIgnoreLogs.includes(event.data.type))
                console.log(event.data);

            // Progresso grosso: 1 no começo, 100 no fim. Atualiza o botão.
            if (event.data.type === workerEvents.progressUpdate) {
                this.#events.dispatchProgressUpdate(event.data.progress);
            }

            // Fim do treino. O ModelController libera o botão verde
            // se já houver um usuário selecionado.
            if (event.data.type === workerEvents.trainingComplete) {
                this.#events.dispatchTrainingComplete(event.data);
            }

            // Caminho morto: o worker nunca manda `tfvis:data`.
            if (event.data.type === workerEvents.tfVisData) {
                this.#events.dispatchTFVisorData(event.data.data);
            }

            // Cada época vira um ponto no gráfico de erro e de precisão.
            if (event.data.type === workerEvents.trainingLog) {
                this.#events.dispatchTFVisLogs(event.data);
            }

            // Lista ordenada pronta. O ProductController redesenha os cards.
            if (event.data.type === workerEvents.recommend) {
                this.#events.dispatchRecommendationsReady(event.data);
            }
        };
    }

    // Página -> worker. `users` é o array cru vindo do service.
    triggerTrain(users) {
        this.#worker.postMessage({ action: workerEvents.trainModel, users });
    }

    // Página -> worker. `user` é um usuário só, com as compras atuais.
    triggerRecommend(user) {
        this.#worker.postMessage({ action: workerEvents.recommend, user });
    }
}
