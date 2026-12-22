'use strict'

const { createClient } = require('@supabase/supabase-js')
const sharp = require('sharp')
const Config = use('Config')
const Env = use('Env')
const SettingsService = use('App/Services/SettingsService')
const axios = require('axios')
const { ObjectStorage, s3ConfigFromEnv } = require('./ObjectStorage')
const { mediaUrl } = require('../Helpers/MediaUrl')

// Adicione esta linha
global.Headers = require('node-fetch').Headers;

class LocalFilesService {
  constructor() {
    const supabaseConfig = Config.get('supabase')
    this.supabase = createClient(
      supabaseConfig.url,
      supabaseConfig.key,
      { auth: { persistSession: false } }
    )
    this.settingsService = new SettingsService()
    // Armazenamento novo (Backblaze B2 / S3). Sem variáveis S3_* fica tudo na Supabase.
    const s3 = s3ConfigFromEnv()
    this.s3 = s3 ? new ObjectStorage(s3) : null
  }

  /**
   * Grava no armazenamento ativo (S3 se configurado, senão Supabase)
   */
  async putObject(path, body, contentType, cacheControl = '3600', upsert = true) {
    if (this.s3) {
      await this.s3.put(path, body, contentType)
      await this.warmMediaCache(path, body, contentType)
      return
    }
    const { error } = await this.supabase.storage
      .from(this.getBucket())
      .upload(path, body, { contentType, cacheControl, upsert })
    if (error) throw new Error(error.message)
  }

  /**
   * Grava também no KV do Worker de media a foto acabada de enviar para a B2, para aparecer logo sem gastar
   * leituras da B2 (plano grátis: 2500/dia). Sem MEDIA_WRITE_TOKEN não faz nada; se falhar, o Worker lê da B2.
   */
  async warmMediaCache(path, body, contentType) {
    const token = (process.env.MEDIA_WRITE_TOKEN || '').trim()
    if (!token || !(process.env.MEDIA_PUBLIC_BASE_URL || '').trim()) return
    try {
      const res = await axios.put(mediaUrl(path), body, {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': contentType },
        timeout: 15000,
        maxBodyLength: 25 * 1024 * 1024,
        validateStatus: () => true
      })
      if (res.status >= 300) console.warn(`[media] KV ${res.status} para ${path}`)
    } catch (e) {
      console.warn(`[media] KV falhou para ${path}: ${e.message}`)
    }
  }

  /**
   * Apaga ficheiros do S3 (se configurado) e da Supabase. Nunca lança erro.
   */
  async removeObjects(paths) {
    const valid = (paths || []).filter((p) => p && String(p).trim() !== '')
    if (!valid.length) return
    if (this.s3) {
      for (const p of valid) {
        await this.s3.delete(p).catch((e) => console.error(`Erro ao apagar do S3: ${p}`, e.message))
      }
    }
    try {
      const { error } = await this.supabase.storage.from(this.getBucket()).remove(valid)
      if (error && !this.s3) console.error('Erro ao apagar da Supabase:', error.message)
    } catch (e) {
      if (!this.s3) console.error('Erro ao apagar da Supabase:', e.message)
    }
  }

  /**
   * Get bucket name from environment or default
   * @returns {string} Bucket name
   */
  getBucket() {
    return Env.get('SUPABASE_BUCKET', 'uploads')
  }

  /**
   * Download a photo from Supabase storage
   * @param {string} path - File path in storage
   * @returns {Promise<Buffer|null>} File buffer or null if error
   */
  async getPhoto(path) {
    // Ler pelo domínio público (Cloudflare: cache + cópia permanente). Ir direto ao B2 a cada
    // visualização esgota o limite diário de leituras do plano.
    if (String(process.env.MEDIA_PUBLIC_BASE_URL || '').trim()) {
      try {
        const res = await axios.get(mediaUrl(path), { responseType: 'arraybuffer', timeout: 10000, validateStatus: () => true })
        if (res.status === 200) return res.data
        if (res.status === 404) return null
        console.warn(`Imagem ${path}: ${res.status} no domínio de media`)
      } catch (error) {
        console.warn(`Imagem ${path}: ${error.message}`)
      }
    }
    if (this.s3) {
      try {
        const data = await this.s3.get(path)
        if (data) return data
      } catch (error) {
        console.warn(`Falha ao ler do S3 (${path}): ${error.message}`)
      }
      // Ficheiros antigos ainda podem estar só na Supabase
    }
    try {
      // Get Supabase configuration
      const supabaseConfig = Config.get('supabase');

      // Construct the public URL manually
      const publicUrl = `${supabaseConfig.url}/storage/v1/object/public/${this.getBucket()}/${path}`;

      // Download the file using axios with a timeout
      const response = await axios({
        method: 'GET',
        url: publicUrl,
        responseType: 'arraybuffer',
        timeout: 10000, // 10 seconds timeout
        headers: {
          'apikey': supabaseConfig.key,
          'Authorization': `Bearer ${supabaseConfig.key}`
        }
      });

      if (!response.data) {
        console.error('No data received from Supabase storage');
        return null;
      }

      // Return the raw buffer
      return response.data;
    } catch (error) {
      console.error('Error downloading photo:', error)
      return null
    }
  }

  /**
   * List all files from specified folders
   * @returns {Promise<string[]>} Array of file paths
   */
  async listAllFiles() {
    const foldersToScan = ['uploads', 'thumbnails'] // Adicione aqui outras pastas se necessário
    const allFiles = []

    for (const folder of foldersToScan) {
      try {
        const { data, error } = await this.supabase.storage
          .from(this.getBucket())
          .list(folder, { limit: 1000 })

        if (error || !data) {
          console.error(`Erro ao listar arquivos da pasta ${folder}:`, error?.message)
          continue
        }

        const fileNames = data
          .filter((item) => item.name && !item.name.endsWith('/'))
          .map((item) => `${folder}/${item.name}`)

        allFiles.push(...fileNames)
      } catch (error) {
        console.error(`Error listing files from ${folder}:`, error)
      }
    }

    return allFiles
  }

  /**
   * Save photo to Supabase storage
   * @param {Object} file - File object (AdonisJS File object or object with buffer and originalname/clientName)
   * @param {Buffer} file.buffer - File buffer (if AdonisJS file, use file.tmpPath to read)
   * @param {string} file.originalname - Original file name (or file.clientName for AdonisJS)
   * @returns {Promise<{path: string, mimeType: string}>} Uploaded file info
   */
  async savePhoto(file) {
    const extension = 'jpg'
    // Support both AdonisJS File object and plain object
    const originalName = file.clientName || file.originalname || 'photo'
    const safeName = originalName.replace(/\.[^/.]+$/, '').replace(/\s+/g, '-')
    const filePath = `uploads/${Date.now()}-${safeName}.${extension}`

    try {
      // Get buffer from AdonisJS file or use provided buffer
      let fileBuffer
      if (file.tmpPath) {
        // AdonisJS file object - read from tmpPath
        const fs = require('fs')
        fileBuffer = fs.readFileSync(file.tmpPath)
      } else if (file.buffer) {
        // Plain buffer
        fileBuffer = file.buffer
      } else {
        throw new Error('File buffer not found')
      }

      // Convert to high-quality JPEG
      const jpegBuffer = await sharp(fileBuffer)
        .flatten({ background: '#ffffff' })
        .jpeg({ quality: 100, mozjpeg: true })
        .rotate() // auto-rotate based on EXIF
        .toBuffer()

      try {
        await this.putObject(filePath, jpegBuffer, 'image/jpeg', '3600', true)
      } catch (error) {
        throw new Error(`Upload failed: ${error.message}`)
      }

      return { path: filePath, mimeType: 'image/jpeg' }
    } catch (error) {
      console.error('Error saving photo:', error)
      throw error
    }
  }

  /**
   * Create photo thumbnail
   * @param {Object} file - File object (AdonisJS File object or object with buffer and originalname/clientName)
   * @param {Buffer} file.buffer - File buffer (if AdonisJS file, use file.tmpPath to read)
   * @param {string} file.originalname - Original file name (or file.clientName for AdonisJS)
   * @returns {Promise<string>} Thumbnail path
   */
  async createPhotoThumbnail(file) {
    const extension = 'jpg' // Sempre jpg para a thumbnail
    // Support both AdonisJS File object and plain object
    const originalName = file.clientName || file.originalname || 'photo'
    const safeName = originalName.replace(/\.[^/.]+$/, '').replace(/\s+/g, '-')
    const thumbnailPath = `thumbnails/${Date.now()}-${safeName}-thumbnail.${extension}`

    try {
      // Get buffer from AdonisJS file or use provided buffer
      let fileBuffer
      if (file.tmpPath) {
        // AdonisJS file object - read from tmpPath
        const fs = require('fs')
        fileBuffer = fs.readFileSync(file.tmpPath)
      } else if (file.buffer) {
        // Plain buffer
        fileBuffer = file.buffer
      } else {
        throw new Error('File buffer not found')
      }

      // Get thumbnail size from settings
      const thumbnailSizeSetting = await this.settingsService.getSettingValueByName('Thumbnail size')
      const size = Math.abs(parseInt(thumbnailSizeSetting) || 200) // Default 200 if not found

      // Generate thumbnail with Sharp directly from memory
      const thumbnailBuffer = await sharp(fileBuffer)
        .resize(size, size, {
          fit: 'contain',
          background: '#ffffff',
        })
        .flatten({ background: '#ffffff' })
        .jpeg({ quality: 80, mozjpeg: true })
        .toBuffer()

      try {
        await this.putObject(thumbnailPath, thumbnailBuffer, 'image/jpeg', '3600', true)
      } catch (error) {
        throw new Error(`Thumbnail upload failed: ${error.message}`)
      }

      return thumbnailPath
    } catch (error) {
      console.error('Error creating thumbnail:', error)
      throw error
    }
  }

  /**
   * Create photo placeholder (base64 encoded)
   * @param {Object} file - File object (AdonisJS File object or object with buffer and originalname/clientName)
   * @param {Buffer} file.buffer - File buffer (if AdonisJS file, use file.tmpPath to read)
   * @param {string} file.originalname - Original file name (or file.clientName for AdonisJS)
   * @returns {Promise<string>} Base64 data URL
   */
  async createPhotoPlaceholder(file) {
    try {
      // Support both AdonisJS File object and plain object
      const originalName = file.clientName || file.originalname || 'photo'
      let extension = originalName.split('.').pop() || 'png'
      const filePath = `originals/${Date.now()}-${originalName.replace(/\.[^/.]+$/, '')}.${extension}`

      // Download from Supabase (if exists)
      const { data, error } = await this.supabase.storage
        .from(this.getBucket())
        .download(filePath)

      if (error || !data) {
        // If file doesn't exist in Supabase, use the provided buffer
        let buffer
        if (file.tmpPath) {
          const fs = require('fs')
          buffer = fs.readFileSync(file.tmpPath)
        } else if (file.buffer) {
          buffer = file.buffer
        } else {
          throw new Error('File buffer not found')
        }
        return `data:image/png;base64,${buffer.toString('base64')}`
      }

      // Convert blob to buffer if needed
      const buffer = Buffer.from(await data.arrayBuffer())
      return `data:image/png;base64,${buffer.toString('base64')}`
    } catch (error) {
      console.error('Error creating placeholder:', error)
      // Fallback: use file buffer directly
      let buffer
      if (file.tmpPath) {
        const fs = require('fs')
        buffer = fs.readFileSync(file.tmpPath)
      } else if (file.buffer) {
        buffer = file.buffer
      } else {
        throw new Error('File buffer not found')
      }
      return `data:image/png;base64,${buffer.toString('base64')}`
    }
  }
}

module.exports = LocalFilesService

