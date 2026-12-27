import { View } from './View.js';

// Grade de produtos. Não sabe o que é recomendação:
// recebe um array e desenha na ordem em que ele chegou.
// Quem ordena é o worker.
export class ProductView extends View {
    #productList = document.querySelector('#productList');

    // NodeList dos botões "Buy Now". É refeita toda vez que a grade é redesenhada.
    #buttons;
    #productTemplate;
    // Função do ProductController: recebe o produto clicado.
    #onBuyProduct;

    constructor() {
        super();
        this.init();
    }

    async init() {
        this.#productTemplate = await this.loadTemplate('./src/view/templates/product-card.html');
    }

    // `user.id` ausente (ninguém selecionado) desabilita os botões.
    // Com usuário, habilita.
    onUserSelected(user) {
        this.setButtonsState(user.id ? false : true);
    }

    registerBuyProductCallback(callback) {
        this.#onBuyProduct = callback;
    }

    // `disableButtons` default true: a primeira pintura, sem usuário, não deixa comprar.
    // Na recomendação o controller passa false.
    render(products, disableButtons = true) {
        // O init() é async. Se render rodar antes do template chegar, não desenha.
        if (!this.#productTemplate) return;
        const html = products.map(product => {
            return this.replaceTemplate(this.#productTemplate, {
                id: product.id,
                name: product.name,
                category: product.category,
                price: product.price,
                color: product.color,
                // O card guarda o produto inteiro (inclusive score, se existir)
                // no atributo data-product. A tela não mostra o score.
                product: JSON.stringify(product)
            });
        }).join('');

        this.#productList.innerHTML = html;
        this.attachBuyButtonListeners();

        this.setButtonsState(disableButtons);
    }

    setButtonsState(disabled) {
        // Se ainda não há NodeList, busca uma vez. attachBuyButtonListeners
        // sempre reatribui #buttons antes desta chamada vinda do render.
        if (!this.#buttons) {
            this.#buttons = document.querySelectorAll('.buy-now-btn');
        }
        this.#buttons.forEach(button => {
            button.disabled = disabled;
        });
    }

    attachBuyButtonListeners() {
        this.#buttons = document.querySelectorAll('.buy-now-btn');
        this.#buttons.forEach(button => {
            button.addEventListener('click', (event) => {
                // data-product é o JSON colocado no template.
                const product = JSON.parse(button.dataset.product);
                const originalText = button.innerHTML;

                // Feedback de meio segundo: o botão fica verde com "Added".
                button.innerHTML = '<i class="bi bi-check-circle-fill"></i> Added';
                button.classList.remove('btn-primary');
                button.classList.add('btn-success');
                setTimeout(() => {
                    button.innerHTML = originalText;
                    button.classList.remove('btn-success');
                    button.classList.add('btn-primary');
                }, 500);
                this.#onBuyProduct(product, button);
            });
        });
    }
}
