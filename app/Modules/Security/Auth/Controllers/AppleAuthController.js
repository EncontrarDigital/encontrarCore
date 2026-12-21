'use strict'

const UsersService = use('App/Modules/Authentication/Services/UsersService');
const { isBlockedUser, sendBlocked } = use('App/Helpers/AccountStatus');
const DeviceTokenService = use('App/Modules/Authentication/Services/DeviceTokenService');
const Env = use('Env');
const Hash = use('Hash');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const https = require('https');


const APPLE_ISSUER = 'https://appleid.apple.com';
const APPLE_KEYS_URL = 'https://appleid.apple.com/auth/keys';
let appleKeysCache = { keys: [], fetchedAt: 0 };

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, { timeout: 5000 }, (res) => {
        let body = '';
        res.on('data', (c) => (body += c));
        res.on('end', () => {
          try {
            resolve(JSON.parse(body));
          } catch (e) {
            reject(e);
          }
        });
      })
      .on('error', reject)
      .on('timeout', function () {
        this.destroy(new Error('timeout'));
      });
  });
}

async function appleKey(kid) {
  const fresh = Date.now() - appleKeysCache.fetchedAt < 60 * 60 * 1000;
  let key = fresh && appleKeysCache.keys.find((k) => k.kid === kid);
  if (!key) {
    const data = await fetchJson(APPLE_KEYS_URL);
    appleKeysCache = { keys: (data && data.keys) || [], fetchedAt: Date.now() };
    key = appleKeysCache.keys.find((k) => k.kid === kid);
  }
  if (!key) throw new Error('chave da Apple desconhecida');
  return crypto.createPublicKey({ key, format: 'jwk' }).export({ type: 'spki', format: 'pem' });
}

/** Valida o identityToken: assinatura RS256 da Apple, emissor, audiência (bundle id da app) e validade */
async function verifyAppleIdentityToken(identityToken) {
  const decoded = jwt.decode(identityToken, { complete: true });
  if (!decoded || !decoded.header || !decoded.header.kid) throw new Error('token mal formado');
  const pem = await appleKey(decoded.header.kid);
  const audiences = (Env.get('APPLE_CLIENT_IDS', 'co.ao.encontrarMobileApp') || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return jwt.verify(identityToken, pem, { algorithms: ['RS256'], issuer: APPLE_ISSUER, audience: audiences });
}

/**
 * Controller para autenticação com Apple
 * Endpoint: POST /api/auth/apple
 */
class AppleAuthController {
  
  /**
   * Autenticar com Apple usando identityToken
   * @param {Object} ctx - context
   * @param {Request} ctx.request - request
   * @param {Response} ctx.response - response
   * @param {Auth} ctx.auth - auth
   */
  async appleLogin({ request, response, auth }) {
    const { identityToken, authorizationCode, userId, email, givenName, familyName, fcm_token, device_name, device_type } = request.all();

    console.log('🔐 [APPLE AUTH] Iniciando login com Apple...', {
      hasIdentityToken: !!identityToken,
      hasAuthorizationCode: !!authorizationCode,
      hasUserId: !!userId,
      hasEmail: !!email,
      deviceName: device_name,
      deviceType: device_type
    });

    // Só o identityToken (JWT assinado pela Apple) prova a identidade; o email do corpo do pedido não conta
    if (!identityToken) {
      return response.badRequest({ message: 'identityToken é obrigatório' });
    }

    if (!userId) {
      return response.badRequest({
        message: 'userId é obrigatório'
      });
    }

    try {
      // 1. Verificar a assinatura do token com as chaves públicas da Apple (iss, aud, exp)
      let claims;
      try {
        claims = await verifyAppleIdentityToken(identityToken);
      } catch (verifyError) {
        console.warn('⚠️  [APPLE AUTH] Token da Apple rejeitado:', verifyError.message);
        return response.unauthorized({ message: 'Token da Apple inválido ou expirado' });
      }

      if (claims.sub !== userId) {
        return response.unauthorized({ message: 'Token inválido: userId não corresponde ao token' });
      }

      // Email só do token verificado (a Apple inclui-o em cada login quando o utilizador o partilhou)
      const tokenEmailVerified = claims.email_verified === true || claims.email_verified === 'true';
      if (!claims.email || !tokenEmailVerified) {
        return response.badRequest({ message: 'A conta Apple não partilhou um email verificado' });
      }
      const userEmail = String(claims.email).toLowerCase();
      const userGivenName = givenName;
      const userFamilyName = familyName;

      // 2. Verificar se usuário existe pelo email (se disponível)
      let user = null;
      
      if (userEmail) {
        console.log('🔍 [APPLE AUTH] Buscando usuário por email:', userEmail);
        user = await new UsersService().findUsersByEmail(userEmail, null, true);
      }

      // Se não encontrou por email, buscar por Apple ID (precisamos armazenar isso)
      // Por enquanto, vamos criar um campo para armazenar o Apple ID
      if (!user) {
        console.log('🔍 [APPLE AUTH] Usuário não encontrado por email, verificando se existe pelo Apple ID...');
        
        // Aqui você poderia implementar uma busca por Apple ID se tiver uma tabela separada
        // Por enquanto, vamos assumir que é um novo usuário
      }

      // Conta bloqueada pelo admin: não entra nem reativa
      if (isBlockedUser(user)) {
        console.log('⛔ [APPLE AUTH] Conta bloqueada:', user.id);
        return sendBlocked(response);
      }

      if (user) {
        // Se a conta foi deletada, reativar
        if (user.is_deleted) {
          console.log('♻️  [APPLE AUTH] Reativando conta deletada:', user.id);
          
          const Database = use('Database');
          await Database
            .table('users')
            .where('id', user.id)
            .update({
              is_deleted: false,
              firstName: userGivenName || user.firstName || 'User',
              lastName: userFamilyName || user.lastName || ''
            });
          
          // Buscar usuário atualizado
          user = await new UsersService().findUsersByEmail(user.email, null, false);
          console.log('✅ [APPLE AUTH] Conta reativada:', user.id);
        } else {
          console.log('👤 [APPLE AUTH] Usuário existente:', user.id);
        }
      } else {
        // 3. Criar novo usuário se não existir
        if (!userEmail) {
          console.error('❌ [APPLE AUTH] Email não disponível e usuário não existe');
          return response.badRequest({
            message: 'Email é obrigatório para novos usuários Apple'
          });
        }

        console.log('📝 [APPLE AUTH] Criando novo usuário...');
        
        // Gerar senha aleatória para usuários Apple
        const randomPassword = crypto.randomBytes(32).toString('hex');
        const hashedPassword = await Hash.make(randomPassword);

        user = await new UsersService().createUser({
          email: userEmail,
          firstName: userGivenName || 'User',
          lastName: userFamilyName || '',
          password: hashedPassword,
          role: 'customer',
          profile_photo_url: null // Apple não fornece foto por padrão
        });

        console.log('✅ [APPLE AUTH] Novo usuário criado:', user.id);
      }

      // 4. Gerar JWT token usando o sistema de autenticação do AdonisJS
      console.log('🔑 [APPLE AUTH] Gerando JWT token...');
      
      // Buscar o usuário completo do banco (instância do modelo User)
      const User = use('App/Modules/Security/Users/Models/User');
      const userModel = await User.find(user.id);
      
      if (!userModel) {
        throw new Error('Usuário não encontrado após criação');
      }
      
      // Usar o método generate do auth para criar token
      const token = await auth
        .withRefreshToken()
        .generate(userModel);

      console.log('✅ [APPLE AUTH] Token gerado com sucesso');

      // 5. Registrar FCM token se fornecido
      if (fcm_token && user.id) {
        console.log('📱 [APPLE AUTH] Registrando FCM token...');
        try {
          await new DeviceTokenService().registerToken(
            user.id,
            fcm_token,
            device_name || 'Mobile Device',
            device_type || 'mobile'
          );
          console.log('✅ [APPLE AUTH] FCM token registrado');
        } catch (tokenError) {
          console.error('❌ [APPLE AUTH] Erro ao registrar FCM token:', tokenError.message);
          // Não bloqueia o login se falhar o registro do token
        }
      }

      // 6. Preparar resposta no formato esperado pela app mobile
      const responseData = {
        user: {
          id: user.id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          default_phone: user.default_phone,
          default_payment: user.default_payment,
          default_city: user.default_city,
          default_address: user.default_address,
          profile_photo_url: user.profile_photo_url
        },
        token: token
      };

      console.log('📦 [APPLE AUTH] Dados do usuário:', {
        id: user.id,
        email: user.email,
        profile_photo_url: user.profile_photo_url || 'NULL/UNDEFINED'
      });
      console.log('🎉 [APPLE AUTH] Login com Apple concluído com sucesso!');

      return response.ok(responseData, {
        message: 'Login com Apple realizado com sucesso'
      });

    } catch (error) {
      console.error('❌ [APPLE AUTH] Erro:', error.message);
      console.error('Stack:', error.stack);

      if (error.message?.includes('Token') || error.message?.includes('jwt')) {
        return response.unauthorized({
          message: 'Token da Apple inválido ou expirado'
        });
      }

      return response.internalServerError({
        message: 'Erro ao processar login com Apple',
        error: error.message
      });
    }
  }
}

module.exports = AppleAuthController;