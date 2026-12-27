// Ponto de entrada da página. O index.html carrega este arquivo como module.
// A ordem aqui importa: primeiro cria as peças, depois liga os ouvintes,
// e só então pede o primeiro treino e desenha os usuários.

import { UserController } from './controller/UserController.js';
import { ProductController } from './controller/ProductController.js';
import { ModelController } from './controller/ModelTrainingController.js';
import { TFVisorController } from './controller/TFVisorController.js';
import { TFVisorView } from './view/TFVisorView.js';
import { UserService } from './service/UserService.js';
import { ProductService } from './service/ProductService.js';
import { UserView } from './view/UserView.js';
import { ProductView } from './view/ProductView.js';
import { ModelView } from './view/ModelTrainingView.js';
import Events from './events/events.js';
import { WorkerController } from './controller/WorkerController.js';

// Services guardam e leem dados (JSON + sessionStorage). São compartilhados
// porque usuário e compra precisam da mesma cópia da lista.
const userService = new UserService();
const productService = new ProductService();

// Views só mexem no HTML. Cada uma acha os elementos do seu pedaço da tela.
const userView = new UserView();
const productView = new ProductView();
const modelView = new ModelView();
const tfVisorView = new TFVisorView();

// Sobe o worker numa thread separada. `type: 'module'` permite o `import`
// do TensorFlow dentro de modelTrainingWorker.js.
// O caminho é absoluto a partir da raiz do servidor (browser-sync).
const mlWorker = new Worker('/src/workers/modelTrainingWorker.js', { type: 'module' });

// Tradutor entre a página e o worker. `w` fica com o worker e com o correio Events.
const w = WorkerController.init({
    worker: mlWorker,
    events: Events
});

// Lê data/users.json, grava no sessionStorage e já manda treinar.
// Isso acontece sozinho ao abrir a página, antes de qualquer clique.
// Este treino NÃO inclui o "Josézin": ele é acrescentado mais abaixo.
const users = await userService.getDefaultUsers();
w.triggerTrain(users);

// Liga o botão de treinar, o botão de recomendar e a lista de compras de todo mundo.
ModelController.init({
    modelView,
    userService,
    events: Events,
});

// Liga os logs de cada época ao gráfico do tfjs-vis.
TFVisorController.init({
    tfVisorView,
    events: Events,
});

// Desenha o catálogo e liga "Buy Now" + a reordenação quando a recomendação chega.
// `userService` é passado, mas o ProductController não usa esse campo.
ProductController.init({
    productView,
    userService,
    productService,
    events: Events,
});

// Liga o select de usuário, o histórico e o gravar/apagar de compras.
// `productService` também é passado e ignorado: o construtor não declara esse campo.
const userController = UserController.init({
    userView,
    userService,
    productService,
    events: Events,
});

// Coloca um usuário extra, sem nenhuma compra, para você ver o caso
// "não tenho histórico, só tenho idade". O id 99 não existe no JSON.
userController.renderUsers({
    "id": 99,
    "name": "Josézin da Silva",
    "age": 30,
    "purchases": []
});
