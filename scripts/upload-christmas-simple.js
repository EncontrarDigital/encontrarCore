#!/usr/bin/env node

'use strict'

const path = require('path')
const fs = require('fs')
const https = require('https')
const { Client } = require('pg')

async function uploadChristmasCategory() {
  console.log('\n📁 Fazendo upload da categoria Christmas Items...\n')

  // Configurações
  const supabaseUrl = 'https://opfiripapiqozvbopcdc.supabase.co'
  const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9wZmlyaXBhcGlxb3p2Ym9wY2RjIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1NDY0Mjk3NSwiZXhwIjoyMDcwMjE4OTc1fQ.iJ1VBxqndgBJMHsrmL--l4I8tCft6puOgubjPeTsE-w'
  const bucket = 'uploads'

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
    // Caminho da imagem
    const imagePath = path.join(__dirname, '../assets/categories_svg/christmas_Items.jpeg')
    
    if (!fs.existsSync(imagePath)) {
      console.error('❌ Imagem não encontrada:', imagePath)
      return
    }

    // Buscar categoria no banco (tentar múltiplos slugs possíveis)
    const slugs = ['christmas_items', 'christmas_Items', 'natal', 'Christmas_Items']
    let result = null
    let category = null
    
    for (const slug of slugs) {
      result = await client.query(
        'SELECT id, name, slug FROM categories WHERE slug = $1',
        [slug]
      )
      if (result.rows.length > 0) {
        category = result.rows[0]
        break
      }
    }

    if (!category) {
      console.error('❌ Categoria Christmas não encontrada com nenhum dos slugs:', slugs.join(', '))
      console.log('\n⏳ Listando categorias disponíveis...')
      const allCats = await client.query('SELECT id, name, slug FROM categories ORDER BY id DESC LIMIT 20')
      console.table(allCats.rows)
      return
    }
    console.log(`✓ Categoria encontrada: #${category.id} - ${category.name}`)

    // Ler arquivo
    const fileBuffer = fs.readFileSync(imagePath)
    const uploadPath = `categories/${Date.now()}-christmas_items.jpeg`

    console.log('⏳ Fazendo upload para Supabase via REST API...')
    
    // Upload via REST API do Supabase Storage
    const uploadUrl = `${supabaseUrl}/storage/v1/object/${bucket}/${uploadPath}`
    
    const options = {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${supabaseKey}`,
        'Content-Type': 'image/jpeg',
        'Content-Length': fileBuffer.length,
        'x-upsert': 'true',
        'cache-control': '3600'
      }
    }

    await new Promise((resolve, reject) => {
      const req = https.request(uploadUrl, options, (res) => {
        let data = ''
        res.on('data', chunk => data += chunk)
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            console.log('✅ Upload concluído:', uploadPath)
            resolve()
          } else {
            console.error('❌ Erro no upload:', res.statusCode, data)
            reject(new Error(`Upload failed: ${res.statusCode}`))
          }
        })
      })

      req.on('error', reject)
      req.write(fileBuffer)
      req.end()
    })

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
