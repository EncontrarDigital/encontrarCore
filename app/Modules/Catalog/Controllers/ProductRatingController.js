'use strict'

const ProductRatingService = use('App/Modules/Catalog/Services/ProductRatingService')

class ProductRatingController {
  
  /**
   * GET /api/products/:id/ratings
   * Buscar avaliações de um produto
   */
  /**
   * GET /api/ratings/summary?ids=1,2,3 → { data: { "1": { avg: 4.5, count: 2 }, ... } }
   * Antes cada cartão de produto pedia as suas avaliações (dezenas de pedidos por página).
   */
  async summary({ request, response }) {
    const ids = String(request.input('ids') || '')
      .split(',')
      .map((x) => parseInt(x, 10))
      .filter((x) => Number.isInteger(x) && x > 0)
      .slice(0, 200)
    if (!ids.length) return response.status(200).json({ data: {} })
    const Database = use('Database')
    const rows = await Database.table('product_ratings')
      .whereIn('productId', ids)
      .groupBy('productId')
      .select('productId')
      .avg('rating as avg')
      .count('* as count')
    const data = {}
    rows.forEach((r) => { data[r.productId] = { avg: Math.round(Number(r.avg) * 10) / 10, count: Number(r.count) } })
    response.header('Cache-Control', 'public, max-age=300')
    return response.status(200).json({ data })
  }

  async index({ params, response }) {
    try {
      const service = new ProductRatingService()
      const ratings = await service.getProductRatings(params.id)
      
      return response.status(200).json(ratings)
    } catch (error) {
      console.error('Error fetching ratings:', error)
      return response.status(500).json({
        message: 'Erro ao buscar avaliações',
        error: error.message
      })
    }
  }

  /**
   * GET /api/products/:id/ratings/average
   * Buscar média de rating de um produto
   */
  async average({ params, response }) {
    try {
      const service = new ProductRatingService()
      const average = await service.getProductAverageRating(params.id)
      
      return response.status(200).json(average)
    } catch (error) {
      console.error('Error calculating average:', error)
      return response.status(500).json({
        message: 'Erro ao calcular média',
        error: error.message
      })
    }
  }

  /**
   * POST /api/products/:id/ratings
   * Criar nova avaliação
   */
  async store({ params, request, auth, response }) {
    try {
      const data = request.only(['rating', 'comment'])
      const service = new ProductRatingService()
      const rating = await service.createRating(params.id, data, auth)
      
      return response.status(201).json({
        message: 'Avaliação criada com sucesso',
        data: rating
      })
    } catch (error) {
      console.error('Error creating rating:', error)
      return response.status(400).json({
        message: error.message
      })
    }
  }

  /**
   * PUT /api/ratings/:id
   * Atualizar avaliação
   */
  async update({ params, request, auth, response }) {
    try {
      const data = request.only(['rating', 'comment'])
      const service = new ProductRatingService()
      const rating = await service.updateRating(params.id, data, auth)
      
      return response.status(200).json({
        message: 'Avaliação atualizada com sucesso',
        data: rating
      })
    } catch (error) {
      console.error('Error updating rating:', error)
      return response.status(400).json({
        message: error.message
      })
    }
  }

  /**
   * DELETE /api/ratings/:id
   * Deletar avaliação
   */
  async destroy({ params, auth, response }) {
    try {
      const service = new ProductRatingService()
      const result = await service.deleteRating(params.id, auth)
      
      return response.status(200).json(result)
    } catch (error) {
      console.error('Error deleting rating:', error)
      return response.status(400).json({
        message: error.message
      })
    }
  }
}

module.exports = ProductRatingController
