'use strict'

/** @type {typeof import('@adonisjs/lucid/src/Lucid/Model')} */
const Model = use('Model')
const { mediaUrl } = require('../../../Helpers/MediaUrl')

class Photo extends Model {
  static boot() {
    super.boot()
    this.addTrait('@provider:Auditable')
  }

  product() {
    return this.belongsTo(
      'App/Modules/Catalog/Models/Product',
      'productId',  // foreign key in product_photos table
      'id'          // id in products table
    )
  }

  static get table() {
    return 'photos'
  }

  /** Endereços completos (os clientes usam estes, nunca montam o endereço) */
  static get computed() {
    return ['url', 'thumbnailUrl']
  }

  getUrl({ path }) {
    return mediaUrl(path)
  }

  getThumbnailUrl({ path, thumbnailPath }) {
    return mediaUrl(thumbnailPath) || mediaUrl(path)
  }

  static get createdAtColumn() {
    return 'created'
  }

  static get updatedAtColumn() {
    return 'updated'
  }
}

module.exports = Photo

