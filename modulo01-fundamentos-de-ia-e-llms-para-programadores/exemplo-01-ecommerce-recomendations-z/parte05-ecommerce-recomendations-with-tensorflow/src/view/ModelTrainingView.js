import { View } from './View.js';

// Painel do meio: treinar, recomendar e ver a compra de todo mundo.
export class ModelView extends View {
    #trainModelBtn = document.querySelector('#trainModelBtn');
    // A setinha ao lado de "All Users Purchase Data".
    #purchasesArrow = document.querySelector('#purchasesArrow');
    // O título clicável que abre e fecha a lista.
    #purchasesDiv = document.querySelector('#purchasesDiv');
    #allUsersPurchasesList = document.querySelector('#allUsersPurchasesList');
    // Começa disabled no HTML. Só é liberado depois do treino E de um usuário.
    #runRecommendationBtn = document.querySelector('#runRecommendationBtn');
    #onTrainModel;
    #onRunRecommendation;

    constructor() {
        super();
        this.attachEventListeners();
    }

    registerTrainModelCallback(callback) {
        this.#onTrainModel = callback;
    }
    registerRunRecommendationCallback(callback) {
        this.#onRunRecommendation = callback;
    }

    attachEventListeners() {
        this.#trainModelBtn.addEventListener('click', () => {
            this.#onTrainModel();
        });
        this.#runRecommendationBtn.addEventListener('click', () => {
            this.#onRunRecommendation();
        });

        // Abre/fecha a lista. display:none está no style inline do HTML,
        // então getComputedStyle enxerga esse "none" inicial.
        this.#purchasesDiv.addEventListener('click', () => {
            const purchasesList = this.#allUsersPurchasesList;

            const isHidden = window.getComputedStyle(purchasesList).display === 'none';

            if (isHidden) {
                purchasesList.style.display = 'block';
                this.#purchasesArrow.classList.remove('bi-chevron-down');
                this.#purchasesArrow.classList.add('bi-chevron-up');
            } else {
                purchasesList.style.display = 'none';
                this.#purchasesArrow.classList.remove('bi-chevron-up');
                this.#purchasesArrow.classList.add('bi-chevron-down');
            }
        });
    }

    // Não escolhe quando habilitar. O ModelController chama isto
    // só quando treino terminou e já existe usuário.
    enableRecommendButton() {
        this.#runRecommendationBtn.disabled = false;
    }

    // progress.progress é 1 no começo e 100 no fim.
    // Não existe barra intermediária: o botão só mostra "Training..." e depois volta.
    updateTrainingProgress(progress) {
        this.#trainModelBtn.disabled = true;
        this.#trainModelBtn.innerHTML = '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Training...';

        if (progress.progress === 100) {
            this.#trainModelBtn.disabled = false;
            this.#trainModelBtn.innerHTML = '<i class="bi bi-cpu"></i> Train Model';
        }
    }

    // Um bloco por usuário: nome, idade e uma badge por produto comprado.
    renderAllUsersPurchases(users) {
        const html = users.map(user => {
            const purchasesHtml = user.purchases.map(purchase => {
                return `<span class="badge bg-light text-dark me-1 mb-1">${purchase.name}</span>`;
            }).join('');

            return `
                <div class="user-purchase-summary">
                    <h6>${user.name} (Age: ${user.age})</h6>
                    <div class="purchases-badges">
                        ${purchasesHtml || '<span class="text-muted">No purchases</span>'}
                    </div>
                </div>
            `;
        }).join('');

        this.#allUsersPurchasesList.innerHTML = html;
    }
}
