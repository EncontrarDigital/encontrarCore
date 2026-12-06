'use strict';

/**
 * Rotas de FAQs (Perguntas Frequentes)
 */
module.exports = (ApiRoute, Route) => {
  ApiRoute(() => {
    // Rotas públicas
    Route.get('/', 'FaqController.index')
    Route.get('/categories/list', 'FaqController.getCategories')
    Route.get('/category/:category', 'FaqController.getByCategory')
    
    // Rotas administrativas (requerem autenticação e role admin/manager)
    Route.get('/admin/list', 'FaqController.adminIndex').middleware(['auth', 'role:admin,manager'])
    Route.post('/', 'FaqController.store').middleware(['auth', 'role:admin,manager'])
    Route.put('/:id', 'FaqController.update').middleware(['auth', 'role:admin,manager'])
    Route.delete('/:id', 'FaqController.destroy').middleware(['auth', 'role:admin,manager'])
  }, 'faqs').namespace('App/Modules/Config/Controllers')
}
