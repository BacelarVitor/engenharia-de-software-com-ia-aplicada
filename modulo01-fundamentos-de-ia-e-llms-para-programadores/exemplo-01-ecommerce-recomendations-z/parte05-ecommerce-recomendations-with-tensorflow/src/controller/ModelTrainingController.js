// Dono dos botões "Train Model" e "Run Recommendation"
// e do painel "All Users Purchase Data".
export class ModelController {
    #modelView;
    #userService;
    #events;
    // Usuário que está no select. null até alguém escolher.
    #currentUser = null;
    // Espelho local da trava do WorkerController.
    // Serve para só liberar o botão verde quando treino E usuário existem.
    #alreadyTrained = false;

    constructor({
        modelView,
        userService,
        events,
    }) {
        this.#modelView = modelView;
        this.#userService = userService;
        this.#events = events;

        this.init();
    }

    static init(deps) {
        return new ModelController(deps);
    }

    async init() {
        this.setupCallbacks();
    }

    setupCallbacks() {
        // O clique no botão azul chama handleTrainModel.
        this.#modelView.registerTrainModelCallback(this.handleTrainModel.bind(this));
        // O clique no botão verde chama handleRunRecommendation.
        this.#modelView.registerRunRecommendationCallback(this.handleRunRecommendation.bind(this));

        // Guardou quem foi selecionado. Se o treino já acabou, libera o botão.
        this.#events.onUserSelected((user) => {
            this.#currentUser = user;
            if (!this.#alreadyTrained) return
            this.#modelView.enableRecommendButton();
        });

        // Treino acabou. Se já tem usuário no select, libera o botão.
        this.#events.onTrainingComplete(() => {
            this.#alreadyTrained = true;
            if (!this.#currentUser) return
            this.#modelView.enableRecommendButton();
        })

        // Qualquer compra/remoção redesenha o painel de todas as compras.
        // Não retreina sozinho: a rede só muda quando você clica em Train Model.
        this.#events.onUsersUpdated(
            async (...data) => {
                return this.refreshUsersPurchaseData(...data);
            }
        );

        // 1% ou 100% viram o texto do botão ("Training..." / "Train Model").
        this.#events.onProgressUpdate(
            (progress) => {
                this.handleTrainingProgressUpdate(progress);
            }
        );
    }

    // Lê os usuários COMO ESTÃO agora (incluindo compras feitas nesta sessão)
    // e pede um treino novo. O worker joga o modelo anterior fora e estuda de novo.
    async handleTrainModel() {
        const users = await this.#userService.getUsers();

        this.#events.dispatchTrainModel(users);
    }

    handleTrainingProgressUpdate(progress) {
        this.#modelView.updateTrainingProgress(progress);
    }

    // Busca o usuário de novo no storage para pegar compras feitas
    // DEPOIS do treino. A rede não é retreinada aqui: só o vetor da pessoa muda.
    async handleRunRecommendation() {
        const currentUser = this.#currentUser;
        const updatedUser = await this.#userService.getUserById(currentUser.id);
        this.#events.dispatchRecommend(updatedUser);
    }

    // `data` chega como { users }. O `...data` acima embrulha isso num array,
    // e a desestruturação { users } abre o primeiro argumento.
    async refreshUsersPurchaseData({ users }) {
        this.#modelView.renderAllUsersPurchases(users);
    }
}
