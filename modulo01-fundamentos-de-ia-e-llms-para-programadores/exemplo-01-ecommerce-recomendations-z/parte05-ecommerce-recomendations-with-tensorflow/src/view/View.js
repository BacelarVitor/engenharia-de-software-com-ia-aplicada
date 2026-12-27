// Classe mãe das views. Não desenha nada sozinha.
// Entrega duas ferramentas: buscar um HTML de template e trocar {{campo}} por valor.
export class View {
    constructor() {
        // Garante que `this` continue sendo a view mesmo se alguém
        // passar loadTemplate como callback solto.
        this.loadTemplate = this.loadTemplate.bind(this);
    }

    // Busca o arquivo HTML (product-card.html, past-purchase.html) como texto.
    async loadTemplate(templatePath) {
        const response = await fetch(templatePath);
        return await response.text();
    }

    // Troca cada {{chave}} pelo valor correspondente.
    // A flag `g` troca TODAS as ocorrências daquela chave, não só a primeira.
    // Não escapa HTML: os dados daqui são do nosso JSON, não de um usuário da internet.
    replaceTemplate(template, data) {
        let result = template;
        for (const [key, value] of Object.entries(data)) {
            result = result.replace(new RegExp(`{{${key}}}`, 'g'), value);
        }
        return result;
    }
}
