
'use strict'

/** @typedef {import('@adonisjs/framework/src/Request')} Request */
/** @typedef {import('@adonisjs/framework/src/Response')} Response */
/** @typedef {import('@adonisjs/framework/src/View')} View */
const ProductsService = use('App/Modules/Catalog/Services/ProductsService')
const ShopService = use('App/Modules/Catalog/Services/ShopService')
const ShopOrderService = use('App/Modules/Sales/Services/ShopOrderService')
const OrderService = use('App/Modules/Sales/Services/OrderService')
const AuthenticatedRepository = use('App/Modules/Security/Auth/Repositories/AuthenticatedRepository')
const User = use('App/Modules/Security/Users/Models/User')
const NotFoundException = use("App/Exceptions/NotFoundException");
const NotificationService = use('App/Modules/Notification/Services/NotificationService')
const UsersService = use('App/Modules/Authentication/Services/UsersService')


/**
 * Resourceful controller for interacting with icttrunkouts
 */
class AdminController{
 
  async getProductsByShop ({ request, response, auth  }) {
    try {
      const filters = request;
      const UserId = auth.user.id;
      const shop = await new ShopService().findShopByUserId(UserId)
      const shopId = shop.id;
      // é a loja do próprio lojista: vê também os produtos por aprovar e rejeitados (com o estado)
      const data = await new ProductsService().getProductsByShop(filters, shopId, true);
      
      // Converter lastPage para número de forma robusta
      let lastPageValue = data.lastPage || data.pages?.total || 1;
      if (typeof lastPageValue === 'string') {
        lastPageValue = Number(lastPageValue);
      }
      
      // Converter para objeto simples para evitar erro toObject
      const responseData = {
        total: data.total || data.rows?.length || data.data?.length || 0,
        perPage: data.perPage || data.rows?.length || data.data?.length || 0,
        page: data.page || 1,
        lastPage: lastPageValue,
        data: data.data || data.rows || []
      };
      
      return response.ok(responseData);
    } catch (error) {
      console.error('❌ [AdminController] getProductsByShop - Error:', error.message);
      return response.status(500).json({
        success: false,
        message: 'Error fetching products',
        error: error.message
      });
    }
  }

  async getShopInfo ({ response, auth  }) {
    const UserId = auth.user.id;
    const shop = await new ShopService().findShopByUserId(UserId)
    return response.ok(shop);
  }

  async getClientInfo ({ response, auth  }) {
    const UserId = auth.user.id;
    const shop = await new UsersService().getClientInfo(UserId)
    return response.ok(shop);
  }

  async getAllOrdersByShop ({ request, response, auth  }) {
    const filters = request;
    const UserId = auth.user.id;
    const shop = await new ShopService().findShopByUserId(UserId)
    const shopId = shop.id;

    const data = await new ShopOrderService().getAllOrdersByShop(filters,shopId)
    return response.ok(data);
  }

  async getOrderByShop ({ params, request, response, auth  }) {
    const filters = request;
    const UserId = auth.user.id;
    const OrderId = params.id
    
    const shop = await new ShopService().findShopByUserId(UserId)
    const shopId = shop.id;
    
    const data = await new ShopOrderService().getOrderByShop(OrderId, filters,shopId)
    return response.ok(data);
  }
  
  
  async findAllOrderByClient ({ request, response, auth  }) {
    const filters = request;
    const UserId = auth.user.id;
    const UserEmail = auth.user.email;
    const order = await new OrderService().findAllOrderByClient(filters,UserEmail)
    return response.ok(order);
  }
  
  async acceptOrderByShop ({ params, response, auth }) {
    const UserId = auth.user.id;
    const OrderId = params.id
    const data = await new ShopOrderService().acceptOrderByShop(OrderId, UserId);
    return response.created(data, {message: "Pedido Aceite com sucesso"});
  }
  
  async cancelOrderByShop ({ params, response, auth }) {
    const UserId = auth.user.id;
    const OrderId = params.id
    const data = await new ShopOrderService().cancelOrderByShop(OrderId, UserId);
    return response.created(data, {message: "Pedido Cancelado com sucesso"});
  }
  
  async authenticateAsPartner({ request, response, auth }) {
    const requestAndRole = {
      request,
      role: 'sales'
    }
    
    const { email } = request.all();
    
    // Garantir que o utilizador existe
    const user = await User.findBy('email', email);
    if (!user) {
      return response.unauthorized({
        message: 'Credenciais inválidas',
      });
    }
    
    // Verificar se o utilizador tem a role "sales"
    const role = await user.role;
    if ( role !='sales') {
      return response.forbidden('Credenciais inválidas');
    }
    
    // Se passou na validação de role, segue o fluxo normal de autenticação
    const data = await new AuthenticatedRepository().authenticate(requestAndRole, auth, response);
    return data;
  }
  
  async getNotificationsByShop ({ request, response, auth  }) {
  const filters = request;
  const UserId = auth.user.id;
  
  const shop = await new ShopService().findShopByUserId(UserId)

  if(!shop){
    throw new NotFoundException("Loja não encontrada");
  }
  
  const data = await new NotificationService().findNotificationByUserId(filters, UserId);
  return response.ok(data);
  }

  async getNotificationsByUser ({ request, response, auth  }) {
  const filters = request;
  const UserId = auth.user.id;
  const data = await new NotificationService().findNotificationByUserId(filters, UserId);
  return response.ok(data);
  }
  
}

module.exports = AdminController
    