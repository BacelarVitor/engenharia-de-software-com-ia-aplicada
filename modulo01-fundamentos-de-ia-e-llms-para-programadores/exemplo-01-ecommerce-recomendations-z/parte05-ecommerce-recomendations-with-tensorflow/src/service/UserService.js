// Fonte dos usuários. O JSON é só a carga inicial.
// Tudo o que muda nesta sessão (compra, remoção, Josézin) mora no sessionStorage.
// Fechar a aba apaga. Dar refresh também apaga, porque getDefaultUsers
// sobrescreve o storage com o JSON de novo.
export class UserService {
    // Chave única desta aba. O prefixo evita colidir com outro exemplo aberto.
    #storageKey = 'ew-academy-users';

    // Lê data/users.json e GRAVA por cima do que já estava no storage.
    // Devolve a lista do arquivo, ainda sem o usuário extra.
    async getDefaultUsers() {
        const response = await fetch('./data/users.json');
        const users = await response.json();
        this.#setStorage(users);

        return users;
    }

    // Lista atual da sessão, já com compras feitas na tela.
    async getUsers() {
        const users = this.#getStorage();
        return users;
    }

    // `===` compara número com número. O id que vem do <select> precisa
    // ter sido convertido com Number(), senão "1" !== 1.
    async getUserById(userId) {
        const users = this.#getStorage();
        return users.find(user => user.id === userId);
    }

    // Substitui o usuário de mesmo id. O spread mantém campos antigos
    // e deixa os campos novos (purchases, por exemplo) ganharem.
    async updateUser(user) {
        const users = this.#getStorage();
        const userIndex = users.findIndex(u => u.id === user.id);

        users[userIndex] = { ...users[userIndex], ...user };
        this.#setStorage(users);

        return users[userIndex];
    }

    // Coloca o usuário novo na frente da lista (é assim que o Josézin aparece primeiro).
    async addUser(user) {
        const users = this.#getStorage();
        this.#setStorage([user, ...users]);
    }

    // sessionStorage só guarda string. Por isso o JSON.parse na leitura.
    #getStorage() {
        const data = sessionStorage.getItem(this.#storageKey);
        return data ? JSON.parse(data) : [];
    }

    #setStorage(data) {
        sessionStorage.setItem(this.#storageKey, JSON.stringify(data));
    }
}
