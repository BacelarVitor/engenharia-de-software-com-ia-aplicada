// Nomes dos recados que circulam DENTRO da página (a thread principal).
// Os controllers não se chamam direto: um dispara o nome, outro escuta o mesmo nome.
// Assim a tela, o treino e a lista de produtos ficam desacoplados.
export const events = {
    // Alguém escolheu um usuário no <select>.
    userSelected: 'user:selected',
    // A lista de usuários mudou (compra nova, compra removida, usuário extra).
    usersUpdated: 'users:updated',
    // O botão "Buy Now" foi clicado.
    purchaseAdded: 'purchase:added',
    // Um item do histórico foi clicado para sair.
    purchaseRemoved: 'purchase:remove',
    // O botão "Train Model" pediu para treinar de novo.
    modelTrain: 'training:train',
    // O worker avisou que a rede terminou de estudar.
    trainingComplete: 'training:complete',
    // Barra/botão de progresso do treino (aqui só 1% no começo e 100% no fim).
    modelProgressUpdate: 'model:progress-update',
    // A lista ordenada de produtos já voltou do worker e pode ser desenhada.
    recommendationsReady: 'recommendations:ready',
    // Alguém pediu "calcula a recomendação deste usuário agora".
    recommend: 'recommend',
    // ATENÇÃO: o visor escuta `events.tfvisLogs` e `events.tfvisData`,
    // mas essas duas chaves NÃO existem neste objeto. Elas só existem em
    // `workerEvents` abaixo. O navegador transforma `undefined` na string
    // "undefined", e como os dois lados usam a mesma chave faltando, o gráfico
    // ainda funciona. É um furo do gabarito, não um recurso.
}

// Nomes dos recados que atravessam a fronteira página <-> worker.
// O worker não enxerga o `document`. A única conversa é postMessage,
// e o campo `type` / `action` carrega um destes textos.
export const workerEvents = {
    // Worker -> página: "terminei de treinar".
    trainingComplete: 'training:complete',
    // Página -> worker: "treina com esta lista de usuários".
    trainModel: 'train:model',
    // Página -> worker: "recomenda para este usuário".
    // Worker -> página: "aqui está a lista com nota".
    recommend: 'recommend',
    // Worker -> página: uma época acabou (erro e acerto daquela rodada).
    trainingLog: 'training:log',
    // Worker -> página: progresso grosso (1 ou 100).
    progressUpdate: 'progress:update',
    // Previsto para mandar os dados crus ao visor. Nenhum arquivo envia isto.
    tfVisData: 'tfvis:data',
    // Previsto para logs do visor. O worker manda `trainingLog`, não este nome.
    tfVisLogs: 'tfvis:logs',
}
