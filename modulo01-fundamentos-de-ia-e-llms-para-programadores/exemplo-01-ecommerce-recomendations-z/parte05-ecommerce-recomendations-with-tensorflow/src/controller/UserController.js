// Dono do perfil: select, idade, histórico e gravar/apagar compras.
export class UserController {
    #userService;
    #userView;
    #events;

    constructor({
        userView,
        userService,
        events,
    }) {
        this.#userView = userView;
        this.#userService = userService;
        this.#events = events;
    }

    static init(deps) {
        return new UserController(deps);
    }

    // Chamado uma vez pelo index.js com o usuário extra (Josézin).
    // Recarrega o JSON (isso APAGA compras da sessão, de propósito, no refresh),
    // coloca o usuário extra na frente e desenha o <select>.
    async renderUsers(nonTrainedUser) {
        const users = await this.#userService.getDefaultUsers();

        this.#userService.addUser(nonTrainedUser);
        const defaultAndNonTrained = [nonTrainedUser, ...users];

        this.#userView.renderUserOptions(defaultAndNonTrained);
        this.setupCallbacks();
        this.setupPurchaseObserver();

        // Faz o painel "All Users Purchase Data" aparecer já preenchido.
        this.#events.dispatchUsersUpdated({ users: defaultAndNonTrained });
    }

    setupCallbacks() {
        // Mudou o <select>.
        this.#userView.registerUserSelectCallback(this.handleUserSelect.bind(this));
        // Clicou num item do histórico para remover.
        this.#userView.registerPurchaseRemoveCallback(this.handlePurchaseRemove.bind(this));
    }

    setupPurchaseObserver() {
        // "Buy Now" chegou. Grava e atualiza o histórico da tela.
        this.#events.onPurchaseAdded(
            async (...data) => {
                return this.handlePurchaseAdded(...data);
            }
        );
    }

    // O <select> manda só o id. Aqui buscamos o objeto inteiro e avisamos
    // o resto da página (produtos, botão de recomendar, idade, histórico).
    async handleUserSelect(userId) {
        const user = await this.#userService.getUserById(userId);
        this.#events.dispatchUserSelected(user);
        return this.displayUserDetails(user);
    }

    // Acrescenta o produto nas compras do usuário, grava, desenha o item novo
    // no histórico e avisa o painel geral. Não retreina a rede.
    async handlePurchaseAdded({ user, product }) {
        const updatedUser = await this.#userService.getUserById(user.id);
        updatedUser.purchases.push({
            ...product
        })

        await this.#userService.updateUser(updatedUser);

        const lastPurchase = updatedUser.purchases[updatedUser.purchases.length - 1];
        this.#userView.addPastPurchase(lastPurchase);
        this.#events.dispatchUsersUpdated({ users: await this.#userService.getUsers() });
    }

    // Tira UMA ocorrência daquele produto do histórico e redesenha o painel geral.
    // A view já remove o card da tela por conta própria, antes deste await terminar.
    async handlePurchaseRemove({ userId, product }) {
        const user = await this.#userService.getUserById(userId);
        const index = user.purchases.findIndex(item => item.id === product.id);

        if (index !== -1) {
            // splice(posição, 1) remove só esse item, não todos os iguais.
            user.purchases.splice(index, 1);
            await this.#userService.updateUser(user);

            const updatedUsers = await this.#userService.getUsers();
            this.#events.dispatchUsersUpdated({ users: updatedUsers });
        }
    }

    // Idade no input e cards do histórico.
    async displayUserDetails(user) {
        this.#userView.renderUserDetails(user);
        this.#userView.renderPastPurchases(user.purchases);
    }

    // Ninguém chama este método no fluxo atual. A view já lê o select sozinha.
    getSelectedUserId() {
        return this.#userView.getSelectedUserId();
    }
}
