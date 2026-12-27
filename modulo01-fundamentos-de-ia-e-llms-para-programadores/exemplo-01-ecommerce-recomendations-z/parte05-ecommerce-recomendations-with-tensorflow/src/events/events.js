import { events } from "./constants.js";

// Barramento de eventos da página.
// Cada par é igual: `onX` assina um listener no `document`,
// `dispatchX` cria um CustomEvent com o payload em `event.detail` e dispara.
// O `document` faz o papel de correio: quem dispara não precisa conhecer quem escuta.
export default class Events {

    // Assina "o treino acabou".
    static onTrainingComplete(callback) {
        document.addEventListener(events.trainingComplete, (event) => {
            return callback(event.detail);
        });
    }
    // Publica "o treino acabou". `data` vira event.detail.
    static dispatchTrainingComplete(data) {
        const event = new CustomEvent(events.trainingComplete, {
            detail: data
        });
        document.dispatchEvent(event);
    }

    // Assina "quero uma recomendação". Quem escuta é o WorkerController.
    static onRecommend(callback) {
        document.addEventListener(events.recommend, (event) => {
            return callback(event.detail);
        });
    }
    // Publica o usuário para o qual a recomendação deve ser calculada.
    static dispatchRecommend(data) {
        const event = new CustomEvent(events.recommend, {
            detail: data
        });
        document.dispatchEvent(event);
    }

    // Assina "a lista ordenada chegou". Quem escuta é o ProductController.
    static onRecommendationsReady(callback) {
        document.addEventListener(events.recommendationsReady, (event) => {
            return callback(event.detail);
        });
    }
    // Publica a lista que o worker devolveu, para a tela redesenhar os cards.
    static dispatchRecommendationsReady(data) {
        const event = new CustomEvent(events.recommendationsReady, {
            detail: data
        });
        document.dispatchEvent(event);
    }

    // Assina o clique em "Train Model".
    static onTrainModel(callback) {
        document.addEventListener(events.modelTrain, (event) => {
            return callback(event.detail);
        });
    }
    // Publica a lista de usuários que deve entrar no treino.
    static dispatchTrainModel(data) {
        const event = new CustomEvent(events.modelTrain, {
            detail: data
        });
        document.dispatchEvent(event);
    }

    // Assina cada época do treino, para desenhar o gráfico.
    // `events.tfvisLogs` é undefined (a chave não está em constants.js).
    static onTFVisLogs(callback) {
        document.addEventListener(events.tfvisLogs, (event) => {
            return callback(event.detail);
        });
    }

    // Publica { epoch, loss, accuracy } para o visor.
    static dispatchTFVisLogs(data) {
        const event = new CustomEvent(events.tfvisLogs, {
            detail: data
        });
        document.dispatchEvent(event);
    }

    // Assina um pacote de dados do visor que o worker nunca envia.
    static onTFVisorData(callback) {
        document.addEventListener(events.tfvisData, (event) => {
            return callback(event.detail);
        });
    }
    // Publicaria esse pacote. Ninguém chama este método no fluxo atual.
    static dispatchTFVisorData(data) {
        const event = new CustomEvent(events.tfvisData, {
            detail: data
        });
        document.dispatchEvent(event);
    }

    // Assina a atualização de progresso (o botão "Training...").
    static onProgressUpdate(callback) {
        document.addEventListener(events.modelProgressUpdate, (event) => {
            return callback(event.detail);
        });
    }

    // Publica { progress: 1 } ou { progress: 100 }.
    static dispatchProgressUpdate(progressData) {
        const event = new CustomEvent(events.modelProgressUpdate, {
            detail: progressData
        });
        document.dispatchEvent(event);
    }

    // Assina a troca de usuário no select.
    static onUserSelected(callback) {
        document.addEventListener(events.userSelected, (event) => {
            return callback(event.detail);
        });
    }
    // Publica o objeto do usuário escolhido.
    static dispatchUserSelected(data) {
        const event = new CustomEvent(events.userSelected, {
            detail: data
        });
        document.dispatchEvent(event);
    }

    // Assina qualquer mudança na base de usuários (compra, remoção, carga inicial).
    static onUsersUpdated(callback) {
        document.addEventListener(events.usersUpdated, (event) => {
            return callback(event.detail);
        });
    }
    // Publica { users: [...] } para o painel "All Users Purchase Data".
    static dispatchUsersUpdated(data) {
        const event = new CustomEvent(events.usersUpdated, {
            detail: data
        });
        document.dispatchEvent(event);
    }

    // Assina "comprei este produto".
    static onPurchaseAdded(callback) {
        document.addEventListener(events.purchaseAdded, (event) => {
            return callback(event.detail);
        });
    }
    // Publica { user, product }.
    static dispatchPurchaseAdded(data) {
        const event = new CustomEvent(events.purchaseAdded, {
            detail: data
        });
        document.dispatchEvent(event);
    }

    // Este listener existe, mas nenhum controller chama `onPurchaseRemoved`.
    // A remoção é um callback direto da view para o UserController.
    static onPurchaseRemoved(callback) {
        document.addEventListener(events.purchaseRemoved, (event) => {
            return callback(event.detail);
        });
    }

    // Também ninguém chama este dispatch no fluxo atual.
    static dispatchEventPurchaseRemoved(data) {
        const event = new CustomEvent(events.purchaseRemoved, {
            detail: data
        });
        document.dispatchEvent(event);
    }

    // Segunda definição do mesmo método. Em uma classe, a de baixo substitui a de cima.
    // O corpo é idêntico, então o comportamento não muda. É código repetido.
    static onProgressUpdate(callback) {
        document.addEventListener(events.modelProgressUpdate, (event) => {
            return callback(event.detail);
        });
    }
}
