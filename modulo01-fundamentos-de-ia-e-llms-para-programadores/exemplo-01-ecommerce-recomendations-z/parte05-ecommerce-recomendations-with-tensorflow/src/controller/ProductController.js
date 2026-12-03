// Dono da grade de produtos: desenha o catálogo, liga "Buy Now"
// e redesenha a grade quando a recomendação volta ordenada.
export class ProductController {
    #productView;
    // Quem está selecionado. Sem isso, "Buy Now" não sabe em quem gravar a compra.
    #currentUser = null;
    #events;
    #productService;

    constructor({
        productView,
        events,
        productService
    }) {
        this.#productView = productView;
        this.#productService = productService;
        this.#events = events;
        this.init();
    }

    static init(deps) {
        return new ProductController(deps);
    }

    async init() {
        this.setupCallbacks();
        this.setupEventListeners();
        // Catálogo inicial, na ordem do products.json.
        // O segundo argumento `true` deixa "Buy Now" desabilitado
        // até alguém escolher um usuário.
        const products = await this.#productService.getProducts();
        this.#productView.render(products, true);
    }

    setupEventListeners() {
        // Trocar o usuário habilita a compra e já pede recomendação.
        // Se o treino ainda não acabou, o WorkerController joga esse pedido fora.
        this.#events.onUserSelected((user) => {
            this.#currentUser = user;
            this.#productView.onUserSelected(user);
            this.#events.dispatchRecommend(user)
        })

        // A lista veio ordenada pela nota (maior primeiro).
        // `false` habilita os botões, porque já existe usuário selecionado.
        // A nota em si NÃO aparece no card: o template não tem o campo score.
        this.#events.onRecommendationsReady(({ recommendations }) => {
            this.#productView.render(recommendations, false);
        });
    }

    setupCallbacks() {
        this.#productView.registerBuyProductCallback(this.handleBuyProduct.bind(this));
    }

    // Não grava a compra aqui. Só avisa o UserController, que é quem mexe no storage.
    async handleBuyProduct(product) {
        const user = this.#currentUser;
        this.#events.dispatchPurchaseAdded({ user, product });
    }
}
