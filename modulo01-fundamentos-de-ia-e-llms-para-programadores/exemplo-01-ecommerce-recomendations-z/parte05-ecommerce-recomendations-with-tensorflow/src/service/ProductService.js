// Fonte dos produtos. Diferente dos usuários, o catálogo não muda na sessão:
// cada leitura busca o JSON de novo. Quem compra não altera este arquivo.
export class ProductService {
    // Devolve o array de data/products.json (10 produtos neste exemplo).
    async getProducts() {
        const response = await fetch('./data/products.json');
        return await response.json();
    }

    // Procura um produto pelo id. Não é usado no fluxo da tela.
    async getProductById(id) {
        const products = await this.getProducts();
        return products.find(product => product.id === id);
    }

    // Filtra vários ids de uma vez. Também não é usado no fluxo da tela.
    // Ficou como utilitário, no mesmo estilo de um repositório.
    async getProductsByIds(ids) {
        const products = await this.getProducts();
        return products.filter(product => ids.includes(product.id));
    }
}
