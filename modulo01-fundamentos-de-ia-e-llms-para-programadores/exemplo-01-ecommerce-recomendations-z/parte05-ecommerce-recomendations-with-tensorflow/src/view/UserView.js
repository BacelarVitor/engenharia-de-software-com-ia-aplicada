import { View } from './View.js';

// Card de usuário: o <select>, a idade e a lista de compras passadas.
export class UserView extends View {
    // O <select id="userSelect"> do index.html.
    #userSelect = document.querySelector('#userSelect');
    // Input desabilitado que só mostra a idade de quem foi escolhido.
    #userAge = document.querySelector('#userAge');
    // Onde os cards de "Past Purchases" entram.
    #pastPurchasesList = document.querySelector('#pastPurchasesList');

    // HTML de src/view/templates/past-purchase.html, carregado uma vez.
    #purchaseTemplate;
    // Função que o UserController registra: recebe o id escolhido.
    #onUserSelect;
    // Função que o UserController registra: recebe { element, userId, product }.
    #onPurchaseRemove;
    // Lista dos nós de compra. É preenchida e não é lida em outro método.
    #pastPurchaseElements = [];

    constructor() {
        super();
        this.init();
    }

    async init() {
        this.#purchaseTemplate = await this.loadTemplate('./src/view/templates/past-purchase.html');
        // O listener do select pode ser ligado já: ele não depende do template.
        this.attachUserSelectListener();
    }

    registerUserSelectCallback(callback) {
        this.#onUserSelect = callback;
    }

    registerPurchaseRemoveCallback(callback) {
        this.#onPurchaseRemove = callback;
    }

    // Acrescenta <option> sem apagar a opção vazia "-- Select a user --",
    // porque usa innerHTML += e não innerHTML =.
    renderUserOptions(users) {
        const options = users.map(user => {
            return `<option value="${user.id}">${user.name}</option>`;
        }).join('');

        this.#userSelect.innerHTML += options;
    }

    // A idade não é editável. O input só espelha o dado.
    renderUserDetails(user) {
        this.#userAge.value = user.age;
    }

    // Redesenha o histórico inteiro. Lista vazia vira o texto "No past purchases found."
    renderPastPurchases(pastPurchases) {
        if (!this.#purchaseTemplate) return;

        if (!pastPurchases || pastPurchases.length === 0) {
            this.#pastPurchasesList.innerHTML = '<p>No past purchases found.</p>';
            return;
        }

        const html = pastPurchases.map(product => {
            return this.replaceTemplate(this.#purchaseTemplate, {
                // name, price, color, category, id entram nos {{ }}.
                ...product,
                // O objeto inteiro vai no data-product, para o clique saber o que remover.
                product: JSON.stringify(product)
            });
        }).join('');

        this.#pastPurchasesList.innerHTML = html;
        this.attachPurchaseClickHandlers();
    }

    // Uma compra nova entra no TOPO, sem redesenhar as outras.
    addPastPurchase(product) {
        // O texto de "vazio" precisa sair antes de inserir o primeiro card.
        if (this.#pastPurchasesList.innerHTML.includes('No past purchases found')) {
            this.#pastPurchasesList.innerHTML = '';
        }

        const purchaseHtml = this.replaceTemplate(this.#purchaseTemplate, {
            ...product,
            product: JSON.stringify(product)
        });

        // afterbegin = primeiro filho. A compra mais recente fica em cima.
        this.#pastPurchasesList.insertAdjacentHTML('afterbegin', purchaseHtml);

        // O HTML inserido é um .col-md-6 que CONTÉM o .past-purchase.
        const newPurchase = this.#pastPurchasesList.firstElementChild.querySelector('.past-purchase');
        newPurchase.classList.add('past-purchase-highlight');

        // O verde dura 1 segundo e some. A classe está no style.css.
        setTimeout(() => {
            newPurchase.classList.remove('past-purchase-highlight');
        }, 1000);

        this.attachPurchaseClickHandlers();
    }

    attachUserSelectListener() {
        this.#userSelect.addEventListener('change', (event) => {
            // option value="" vira null. Option com id vira número.
            const userId = event.target.value ? Number(event.target.value) : null;

            if (userId) {
                if (this.#onUserSelect) {
                    this.#onUserSelect(userId);
                }
            } else {
                // Voltou para "-- Select a user --": limpa idade e histórico.
                this.#userAge.value = '';
                this.#pastPurchasesList.innerHTML = '';
            }
        });
    }

    // Religa o clique de TODOS os cards, porque innerHTML destrói os listeners antigos.
    // onclick = (em vez de addEventListener) substitui o handler, então religar
    // não empilha vários cliques no mesmo card.
    attachPurchaseClickHandlers() {
        this.#pastPurchaseElements = [];

        const purchaseElements = document.querySelectorAll('.past-purchase');

        purchaseElements.forEach(purchaseElement => {
            this.#pastPurchaseElements.push(purchaseElement);

            purchaseElement.onclick = (event) => {
                const product = JSON.parse(purchaseElement.dataset.product);
                const userId = this.getSelectedUserId();
                // O nó que sai da tela é a coluna (.col-md-6), não só a faixa interna.
                const element = purchaseElement.closest('.col-md-6');

                this.#onPurchaseRemove({ element, userId, product });

                element.style.transition = 'opacity 0.5s ease';
                element.style.opacity = '0';

                setTimeout(() => {
                    element.remove();

                    if (document.querySelectorAll('.past-purchase').length === 0) {
                        this.renderPastPurchases([]);
                    }
                }, 500);
            }
        });
    }

    getSelectedUserId() {
        return this.#userSelect.value ? Number(this.#userSelect.value) : null;
    }
}
