#!/usr/bin/env node

'use strict'

const { Client } = require('pg')

async function fixChristmasSlug() {
  console.log('\n🔧 Corrigindo slug da categoria Christmas...\n')

  const dbConfig = {
    host: 'caboose.proxy.rlwy.net',
    port: 17780,
    user: 'postgres',
    password: 'thBxChNccOkKtJjjTFzStchXZRDXbSjI',
    database: 'railway'
  }

  const client = new Client(dbConfig)
  await client.connect()

  try {
    // Buscar categoria atual
    const result = await client.query(
      'SELECT id, name, slug FROM categories WHERE id = 122'
    )

    if (result.rows.length === 0) {
      console.error('❌ Categoria #122 não encontrada')
      return
    }

    const category = result.rows[0]
    console.log('📋 Categoria atual:', category)

    // Atualizar slug para christmas_items
    await client.query(
      'UPDATE categories SET slug = $1 WHERE id = $2',
      ['christmas_items', 122]
    )

    console.log('✅ Slug atualizado para: christmas_items')
    
    // Verificar
    const updated = await client.query(
      'SELECT id, name, slug FROM categories WHERE id = 122'
    )
    
    console.log('✨ Categoria atualizada:', updated.rows[0])
    console.log('\n' + '='.repeat(60))
    console.log('✅ Concluído! Slug corrigido com sucesso.')
    console.log('='.repeat(60) + '\n')

  } catch (err) {
    console.error('❌ Erro:', err.message)
  } finally {
    await client.end()
  }
}

// Executar
fixChristmasSlug().catch(console.error)
