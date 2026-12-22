'use strict'

module.exports = function (ApiRoute, Route) {
  // Média e número de avaliações de vários produtos num só pedido (cartões das listas do website)
  Route.get('/api/ratings/summary', 'ProductRatingController.summary')
    .namespace('App/Modules/Catalog/Controllers')

  // Buscar avaliações de um produto (público)
  Route.get('/api/products/:id/ratings', 'ProductRatingController.index')
    .namespace('App/Modules/Catalog/Controllers')
  
  // Buscar média de rating (público)
  Route.get('/api/products/:id/ratings/average', 'ProductRatingController.average')
    .namespace('App/Modules/Catalog/Controllers')
  
  // Criar avaliação (autenticado ou anônimo)
  Route.post('/api/products/:id/ratings', 'ProductRatingController.store').middleware(['auth'])
    .namespace('App/Modules/Catalog/Controllers')
  
  // Atualizar avaliação (autenticado)
  Route.put('/api/ratings/:id', 'ProductRatingController.update')
    .middleware(['auth'])
    .namespace('App/Modules/Catalog/Controllers')
  
  // Deletar avaliação (autenticado)
  Route.delete('/api/ratings/:id', 'ProductRatingController.destroy')
    .middleware(['auth'])
    .namespace('App/Modules/Catalog/Controllers')
}
