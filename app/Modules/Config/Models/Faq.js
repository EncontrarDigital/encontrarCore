'use strict'

/** @type {typeof import('@adonisjs/lucid/src/Lucid/Model')} */
const Model = use('Model')

class Faq extends Model {
  static get table() {
    return 'faqs'
  }

  // A tabela foi criada pelo Nest (TypeORM): colunas created/updated
  static get createdAtColumn() {
    return 'created'
  }

  static get updatedAtColumn() {
    return 'updated'
  }

  static get fillable() {
    return [
      'question',
      'answer',
      'question_en',
      'answer_en',
      'category',
      'order',
      'is_active',
      'visible'
    ]
  }

  static get casts() {
    return {
      is_active: 'boolean',
      order: 'integer'
    }
  }
}

module.exports = Faq
