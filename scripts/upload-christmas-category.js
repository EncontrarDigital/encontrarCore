#!/usr/bin/env node

'use strict'

const path = require('path')
const fs = require('fs')

// Polyfills para Supabase no Node.js
if (typeof global.fetch === 'undefined') {
  const nodeFetchModule = require('node-fetch')
  global.fetch = nodeFetchModule.default || nodeFetchModule
  global.Response = nodeFetchModule.Response
  global.Headers = nodeFetchModule.Headers
  global.Request = nodeFetchModule.Request
}

const { createClient } = require('@supabase/supabase-js')
const { Client } = require('pg')

async function uploadChristmasCategory() {
  console.log('\n📁 Fazendo upload da categoria Christmas Items...\n')

  // Configurações Supabase (mesmas do arquivo configs do ecommerce-api)
  const supabaseUrl = 'https://opfiripapiqozvbopcdc.supabase.co'
  const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9wZmlyaXBhcGlxb3p2Ym9wY2RjIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1NDY0Mjk3NSwiZXhwIjoyMDcwMjE4OTc1fQ.iJ1VBxqndgBJMHsrmL--l4I8tCft6puOgubjPeTsE-w'
  const bucket = 'uploads'

  // Configuração PostgreSQL Railway
  const dbConfig = {
    host: 'caboose.proxy.rlwy.net',
    port: 17780,
    user: 'postgres',
    password: 'thBxChNccOkKtJjjTFzStchXZRDXbSjI',
    database: 'railway'
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false },
    realtime: { enabled: false },
    global: { headers: { 'x-client-info': 'supabase-js-node' } }
  })

  const client = new Client(dbConfig)
  await client.connect()

  try {
    // Caminho da imagem
    const imagePath = path.join(__dirname, '../assets/categories_svg/christmas_Items.jpeg')
    
    if (!fs.existsSync(imagePath)) {
      console.error('❌ Imagem não encontrada:', imagePath)
      return
    }

    // Buscar categoria no banco
    const result = await client.query(
      'SELECT id, name, slug FROM categories WHERE slug = $1',
      ['christmas_items']
    )

    if (result.rows.length === 0) {
      console.error('❌ Categoria christmas_items não encontrada no banco')
      return
    }

    const category = result.rows[0]
    console.log(`✓ Categoria encontrada: #${category.id} - ${category.name}`)

    // Ler arquivo
    const fileBuffer = fs.readFileSync(imagePath)
    const uploadPath = `categories/${Date.now()}-christmas_items.jpeg`

    console.log('⏳ Fazendo upload para Supabase...')
    
    // Upload para Supabase
    const { error, data } = await supabase.storage
      .from(bucket)
      .upload(uploadPath, fileBuffer, {
        contentType: 'image/jpeg',
        cacheControl: '3600',
        upsert: true
      })

    if (error) {
      console.error('❌ Erro ao fazer upload:', error.message)
      return
    }

    console.log('✅ Upload concluído:', uploadPath)

    // Atualizar categoria no banco
    console.log('⏳ Atualizando banco de dados...')
    
    await client.query(
      'UPDATE categories SET icon_path = $1 WHERE id = $2',
      [uploadPath, category.id]
    )

    console.log('✅ Categoria atualizada com sucesso!')
    console.log('\n' + '='.repeat(60))
    console.log('✨ Concluído! A categoria Christmas Items está pronta.')
    console.log('   Path no Supabase:', uploadPath)
    console.log('='.repeat(60) + '\n')

  } catch (err) {
    console.error('❌ Erro:', err.message)
  } finally {
    await client.end()
  }
}

// Executar
uploadChristmasCategory().catch(console.error)
