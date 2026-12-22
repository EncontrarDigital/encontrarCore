
'use strict'

/** @typedef {import('@adonisjs/framework/src/Request')} Request */
/** @typedef {import('@adonisjs/framework/src/Response')} Response */
/** @typedef {import('@adonisjs/framework/src/View')} View */
const UsersService = use('App/Modules/Authentication/Services/UsersService')
/**
 * Resourceful controller for interacting with icttrunkouts
 */
class UsersController{
  /**
   * Show a list of all icttrunkouts.
   * GET icttrunkouts
   *
   * @param {object} ctx
   * @param {Request} ctx.request
   * @param {Response} ctx.response
   
   */
  async index ({ request, response,  }) { 
    const filters = request;
    const data = await new UsersService().findAllUserss(filters);
    return response.ok(data);
  } 
  /**
   * Create/save a new icttrunkout.
   * POST icttrunkouts
   *
   * @param {object} ctx
   * @param {Request} ctx.request
   * @param {Response} ctx.response
   */
  async store ({ request, response, auth }) {
    const ModelPayload = request.all();
    const data = await new UsersService().createUser({...ModelPayload});
    return response.created(data, {message: "Registo efectuado com sucesso"});
  }

  /**
   * Display a single icttrunkout.
   * GET icttrunkouts/:id
   *
   * @param {object} ctx
   * @param {Request} ctx.request
   * @param {Response} ctx.response
   
   */
  async show ({ params, response, auth }) {
    const Id = params.id;
    // só a própria conta (ou a equipa admin)
    if (!auth.user || (String(auth.user.id) !== String(Id) && auth.user.role !== 'admin')) {
      return response.forbidden({ message: 'Sem permissão' })
    }
    const data = await new UsersService().findUsersById(Id);
    return response.ok(data);
  }

  /**
   * Update icttrunkout details.
   * PUT or PATCH icttrunkouts/:id
   *
   * @param {object} ctx
   * @param {Request} ctx.request
   * @param {Response} ctx.response
   */
  async update ({ params, request, response, auth }) {
    const Id = params.id;
    // só a própria conta (ou um admin) e só estes campos: nunca perfil, password, bloqueio ou eliminação
    if (!auth.user || (String(auth.user.id) !== String(Id) && auth.user.role !== 'admin')) {
      return response.forbidden({ message: 'Sem permissão' })
    }
    const ModelPayload = request.only(['firstName', 'lastName', 'email', 'default_phone', 'default_payment', 'default_city', 'default_address']);
    Object.keys(ModelPayload).forEach((k) => ModelPayload[k] === undefined && delete ModelPayload[k]);
    const data = await new UsersService().updatedUsers(Id, ModelPayload);
    return response.ok(data, {message: "Registo actualizado com sucesso"});
  }

  /**
   * Delete a icttrunkout with id.
   * DELETE icttrunkouts/:id
   *
   * @param {object} ctx
   * @param {Request} ctx.request
   * @param {Response} ctx.response
   */
  async destroy ({ params, response }) { 
    const Id = params.id;
    const data = await new UsersService().deleteTemporarilyUsers(Id);
    return response.ok(data, {message: "Registo excluido com sucesso"});
  }

  /**
   * Upload profile photo for user
   * POST /api/users/:id/profile-photo
   *
   * @param {object} ctx
   * @param {Request} ctx.request
   * @param {Response} ctx.response
   * @param {Auth} ctx.auth
   */
  async uploadProfilePhoto ({ params, request, response, auth }) {
    try {
      const userId = params.id;

      console.log('📸 [PROFILE PHOTO] Upload iniciado para usuário:', userId);

      // Validar que o usuário está autenticado e é o dono do perfil
      if (!auth.user || auth.user.id !== parseInt(userId)) {
        console.error('❌ [PROFILE PHOTO] Usuário não autorizado');
        return response.unauthorized({
          message: 'Você não tem permissão para atualizar este perfil'
        });
      }

      // Get uploaded file (mesmo padrão do ProductPhotosController)
      const photo = request.file('photo', {
        types: ['image'],
        size: '5mb'
      });

      if (!photo) {
        console.error('❌ [PROFILE PHOTO] Nenhum arquivo recebido');
        return response.badRequest({
          message: 'Nenhuma foto foi enviada'
        });
      }

      console.log('📁 [PROFILE PHOTO] Arquivo recebido:', {
        clientName: photo.clientName,
        size: photo.size,
        type: photo.type,
        subtype: photo.subtype,
        extname: photo.extname
      });

      // Buscar foto antiga do usuário para deletar depois
      const Database = use('Database');
      const oldUser = await Database
        .table('users')
        .where('id', userId)
        .first();

      const oldPhotoUrl = oldUser?.profile_photo_url;

      console.log('🔍 [PROFILE PHOTO] Foto antiga:', oldPhotoUrl || 'nenhuma');

      // Upload para o armazenamento ativo (B2/S3 ou Supabase)
      const LocalFilesService = use('App/Services/LocalFilesService');
      const { mediaUrl } = require('../../../Helpers/MediaUrl');
      const localFiles = new LocalFilesService();

      // Generate unique filename
      const timestamp = Date.now();
      const extension = photo.extname || 'jpg';
      const fileName = `profile_${userId}_${timestamp}.${extension}`;
      const filePath = `profile-photos/${fileName}`;

      // Read file buffer
      const fs = require('fs');
      const fileBuffer = fs.readFileSync(photo.tmpPath);

      await localFiles.putObject(filePath, fileBuffer, photo.type + '/' + photo.subtype, '3600', true);

      const photoUrl = mediaUrl(filePath);

      // Update user record
      const updatedUser = await new UsersService().updatedUsers(userId, {
        profile_photo_url: photoUrl
      });

      console.log('✅ [PROFILE PHOTO] Registro atualizado com sucesso');

      // Apagar a foto antiga (se for nossa)
      if (oldPhotoUrl && oldPhotoUrl.includes('profile-photos/')) {
        let oldFilePath = oldPhotoUrl.slice(oldPhotoUrl.indexOf('profile-photos/')).split('?')[0];
        try { oldFilePath = decodeURIComponent(oldFilePath); } catch (e) { /* fica como está */ }
        await localFiles.removeObjects([oldFilePath]);
      }

      return response.ok({
        profile_photo_url: photoUrl,
        user: updatedUser
      }, {
        message: 'Foto de perfil atualizada com sucesso'
      });

    } catch (error) {
      console.error('❌ [PROFILE PHOTO] Erro:', error.message);
      console.error('Stack:', error.stack);
      
      return response.internalServerError({
        message: 'Erro ao atualizar foto de perfil',
        error: error.message
      });
    }
  }
}

module.exports = UsersController
    