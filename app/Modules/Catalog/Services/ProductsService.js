
    'use strict'
    const Database = use("Database");
    const ProductsRepository = use("App/Modules/Catalog/Repositories/ProductsRepository");
    const ShopService = use('App/Modules/Catalog/Services/ShopService')
    const TranslationHelper = use('App/Helpers/TranslationHelper')
    const CatalogVisibility = use('App/Helpers/CatalogVisibility')

    class ProductsService{
        
    constructor(){}

    async findAllProductss(filters) {
      const search = filters.input("search");
      const locale = filters.locale || 'pt';
      
      const options = {
        page: filters.input("page") || 1,
        perPage: filters.input("perPage") || 6,
        orderBy: filters.input("orderBy") || "id",
        typeOrderBy: filters.input("typeOrderBy") || "DESC",
        searchBy: ["name", "description"],
        isPaginate: true,
        withRalationships: ["photos"],
        isVisible: filters.input("isVisible") !== undefined ? filters.input("isVisible") : true
      };
      
      let query = new ProductsRepository()
      .findAll(search, options) 
      // público: só produtos visíveis E aprovados (o parâmetro isVisible deixou de permitir ver ocultos)
      .where('visible', true)
      .where('approval_status', 'approved')
      .where('is_deleted', 0)
      .whereNotIn('products.id', await CatalogVisibility.hiddenProductIds())
      .with('photos')
      
      const result = await query.paginate(options.page, options.perPage || 10);
      
      // AdonisJS pode usar 'rows' ou 'data' dependendo da versão
      const products = result.rows || result.data || [];
      
      // Apply translations to products
      if (products && products.length > 0) {
        const translatedProducts = products.map(product => {
          const productJson = product.toJSON ? product.toJSON() : product;
          
          return {
            ...productJson,
            name: TranslationHelper.translateField(productJson, 'name', locale),
            description: TranslationHelper.translateField(productJson, 'description', locale),
            unit: productJson.unit || 'unidade' // ✅ Default unit if not set
          };
        });
        
        // Update both rows and data for compatibility
        result.rows = translatedProducts;
        result.data = translatedProducts;
      }
      
      // ✅ FIX: Garantir que campos de paginação sempre existam (compatibilidade com apps mobile/partner)
      // AdonisJS Lucid retorna paginação em result.pages quando usa paginate()
      const paginationData = result.pages || result;
      
      return {
        rows: result.rows || result.data || [],
        data: result.data || result.rows || [],
        page: paginationData.page ?? parseInt(options.page),
        perPage: paginationData.perPage ?? parseInt(options.perPage),
        total: paginationData.total ? parseInt(paginationData.total) : 0,
        lastPage: paginationData.lastPage ?? 1
      };
    }
    
    async getProductsByCategory(filters, CategoryId) {
      const search = filters.input("search");
      const locale = filters.locale || 'pt';
      
      const options = {
        page: filters.input("page") || 1,
        perPage: filters.input("perPage") || 6,
        orderBy: filters.input("orderBy") || "id",
        typeOrderBy: filters.input("typeOrderBy") || "DESC",
        searchBy: ["name", "description"],
        withRalationships: ["photos"],
        isPaginate: true,
        isVisible: filters.input("isVisible") !== undefined ? filters.input("isVisible") : true
      };
       // Verificar se é categoria V2 com v1_category_id
      const categoryInfo = await Database.table('categories')
        .where('id', CategoryId)
        .first();
      
      let targetCategoryIds = [CategoryId];
      const inactiveCategoryIds = await CatalogVisibility.inactiveCategoryIds();
      const hiddenProductIds = await CatalogVisibility.hiddenProductIds();
      
      if (categoryInfo) {
        // Se for V2 e tiver v1_category_id, buscar produtos na categoria V1 e suas subcategorias
        if (categoryInfo.category_version === 'v2' && categoryInfo.v1_category_id) {
          
          // Buscar todas as subcategorias V1
          const v1Subcategories = await Database.table('categories')
            .where('parentCategoryId', categoryInfo.v1_category_id)
            .where('category_version', 'v1')
            .select('id');
          
          // Incluir a categoria pai V1 + todas as subcategorias V1
          targetCategoryIds = [
            categoryInfo.v1_category_id,
            ...v1Subcategories.map(cat => cat.id)
          ];
          
        } else {
          // Para qualquer categoria (V1 ou V2), incluir suas subcategorias
          const subcategories = await Database.table('categories')
            .where('parentCategoryId', CategoryId)
            .select('id');
          
          if (subcategories.length > 0) {
            targetCategoryIds = [
              CategoryId,
              ...subcategories.map(cat => cat.id)
            ];
          }
        }
      }
          
      // Use DISTINCT para evitar duplicatas causadas pelo innerJoin
      let query = new ProductsRepository()
      .findAll(search, options) 
      .distinct('products.*')  // ← FIX: DISTINCT para evitar duplicatas
      .innerJoin('categories_products_products', 'categories_products_products.productsId', 'products.id')
      .where(function () {
        // categoria desativada (ou subcategoria de uma desativada): sem produtos
        this.whereIn('categories_products_products.categoriesId', targetCategoryIds.filter((id) => !inactiveCategoryIds.includes(Number(id))))
        this.where('products.is_deleted', 0)
        this.where('products.visible', true)
        this.where('products.approval_status', 'approved')
        this.whereNotIn('products.id', hiddenProductIds)
      })
      .with('photos')
      
      // 🔍 DEBUG - Ver SQL gerada
      
      const result = await query.paginate(options.page, options.perPage || 10);
      
      // AdonisJS pode usar 'rows' ou 'data'
      const products = result.rows || result.data || [];
         
      // Apply translations to products - PADRÃO FAQ
      if (products && products.length > 0) {
        
        const translatedProducts = products.map(product => {
          const productJson = product.toJSON ? product.toJSON() : product;
          
          const translated = {
            ...productJson,
            name: TranslationHelper.translateField(productJson, 'name', locale),
            description: TranslationHelper.translateField(productJson, 'description', locale),
            unit: productJson.unit || 'unidade' // ✅ Default unit if not set
          };
          
          return translated;
        });
        
        result.rows = translatedProducts;
        result.data = translatedProducts;
        
      } else {
        console.log('⚠️ [NO PRODUCTS] No products to translate for CategoryId:', CategoryId);
      }
      
      // ✅ FIX: Garantir que campos de paginação sempre existam (compatibilidade com apps mobile/partner)
      // AdonisJS Lucid retorna paginação em result.pages quando usa paginate()
      const paginationData = result.pages || result;
      
      const finalResult = {
        rows: result.rows || result.data || [],
        data: result.data || result.rows || [],
        page: paginationData.page ?? parseInt(options.page),
        perPage: paginationData.perPage ?? parseInt(options.perPage),
        total: paginationData.total ? parseInt(paginationData.total) : 0,
        lastPage: paginationData.lastPage ?? 1
      };
      
      
      return finalResult;
    }
    /**
     *
     * @param {*} Payload
     * @returns
    */
   async createdProduct(ModelPayload, UserId) {
     const shop = await new ShopService().findShopByUserId(UserId)
     const ShopId = shop.id;
     const purchasePrice = ModelPayload.purchasePrice;
     // o preço de venda é sempre compra + margem da loja (ou a global): a margem é decidida pela plataforma
     const price = purchasePrice > 0
       ? await this.calculatePrice(purchasePrice, ShopId)
       : Math.round(ModelPayload.price) || 0
     
     // Tratar description vazia - converter para string com valor padrão
     const description = ModelPayload.description && ModelPayload.description.trim() !== '' 
       ? ModelPayload.description 
       : '-';
     
     const { approval_status, rejection_reason, approved_by_id, approved_at, approvalStatus, ...payload } = ModelPayload || {};
     return await new ProductsRepository().create({
       ...payload,
       description: description,
       price: price,
       shopId: ShopId,
       // produtos criados pelos lojistas (Partner) ficam à espera de aprovação no admin
       approval_status: 'pending',
      });  
    }
    
    /**
     * Margem em vigor: a da loja (shops.commission_pct) ou, se vazia, o setting global "Comissão" (10% se faltar).
     * A mesma fórmula existe no Nest (catalog/shops/margin/shop-margin.ts): manter as duas iguais.
     */
    async marginFor(ShopId) {
      if (ShopId) {
        const shop = await Database.table('shops').where('id', ShopId).select('commission_pct').first();
        if (shop && shop.commission_pct !== null && shop.commission_pct !== undefined) {
          return Number(shop.commission_pct);
        }
      }
      const comissao = await Database.table('settings').where('name', 'Comissão').first();
      const value = comissao ? Number(comissao.value) : NaN;
      return Number.isFinite(value) && value >= 0 ? value : 10;
    }

    async calculatePrice(purchasePrice, ShopId = null) {
      const base = Number(purchasePrice) || 0;
      const profitMargin = await this.marginFor(ShopId);
      return Math.round(base * (1 + profitMargin / 100));
    }
    
    
    /**
     *
     * @param {*} Id
     * @returns
    */
   async findProductsById(Id) {
     const product = await new ProductsRepository().findById(Id) 
     .with('photos')
     //.where('is_deleted', 0)
     .first();
     
     // Note: For single product, we don't have access to request headers here
     // Translation should be handled at controller level if needed
     // Or we can add a locale parameter
     return product;
    }

    /**
     * @param ownerView true quando é o próprio lojista (ou admin) a ver a loja: mostra também
     *                  os produtos por aprovar/rejeitados. Para os outros, só os públicos.
     */
    async getProductsByShop(filters, ShopId, ownerView = false) {

      const search = filters.input("search");
      const locale = filters.locale || 'pt';
      const options = {
        page: filters.input("page") || 1,
        perPage: filters.input("perPage") || 10,
        orderBy: filters.input("orderBy") || "id",
        typeOrderBy: filters.input("typeOrderBy") || "DESC",
        searchBy: ["name", "description"],
        isPaginate: true,
        withRalationships: ["photos"],
        isVisible: filters.input("isVisible") !== undefined ? filters.input("isVisible") : true
      };
  
      const hiddenProductIds = ownerView ? [] : await CatalogVisibility.hiddenProductIds();
      let query = new ProductsRepository()
        .findAll(search, options) 
        .where(function () {
          this.where('shopId', ShopId)
          this.where('is_deleted', 0)
          if (!ownerView) {
            this.where('visible', true)
            this.where('approval_status', 'approved')
            this.whereNotIn('products.id', hiddenProductIds)
          } else if (options.isVisible) {
            this.where('visible', true)
          }
        })
        .with('photos')
      
      const result = await query.paginate(options.page, options.perPage || 10);
      
      // AdonisJS pode usar 'rows' ou 'data'
      const products = result.rows || result.data || [];
      
      // Apply translations to products - PADRÃO FAQ
      if (products && products.length > 0) {
        const translatedProducts = products.map(product => {
          const productJson = product.toJSON ? product.toJSON() : product;
          return {
            ...productJson,
            name: TranslationHelper.translateField(productJson, 'name', locale),
            description: TranslationHelper.translateField(productJson, 'description', locale),
            unit: productJson.unit || 'unidade' // ✅ Default unit if not set
          };
        });
        
        result.rows = translatedProducts;
        result.data = translatedProducts;
      }
      
      return result;
    }

    async getProductsByCategorySlug(filters, slug) {
      const selectColumn = `products.*`
      const search = filters.input("search");
      const locale = filters.locale || 'pt';
      const options = {
        page: filters.input("page") || 1,
        perPage: filters.input("perPage") || 10,
        orderBy: filters.input("orderBy") || "products.id",
        typeOrderBy: filters.input("typeOrderBy") || "DESC",
        searchBy: ["name", "description"],
        withRalationships: ["photos"],
        isPaginate: true,
        isVisible: filters.input("isVisible") !== undefined ? filters.input("isVisible") : true
      };
      
      const inactiveCategoryIds = await CatalogVisibility.inactiveCategoryIds();
      const hiddenProductIds = await CatalogVisibility.hiddenProductIds();
      // Use DISTINCT para evitar duplicatas causadas pelo innerJoin
      let query = new ProductsRepository()
        .findAll(search, options, selectColumn)
        .distinct('products.*')  // ← FIX: DISTINCT para evitar duplicatas 
        .innerJoin('categories_products_products', 'categories_products_products.productsId', 'products.id')
        .innerJoin('categories', 'categories.id', 'categories_products_products.categoriesId')
        .where(function () {
          this.where('categories.slug', slug)
          this.where('products.is_deleted', 0)
          this.where('products.visible', true)
          this.where('products.approval_status', 'approved')
          this.whereNotIn('categories.id', inactiveCategoryIds)
          this.whereNotIn('products.id', hiddenProductIds)
        })
        .with('photos')
      
      const result = await query.paginate(options.page, options.perPage || 10);
      
      // AdonisJS pode usar 'rows' ou 'data'
      const products = result.rows || result.data || [];
      
      // Apply translations to products - PADRÃO FAQ
      if (products && products.length > 0) {
        const translatedProducts = products.map(product => {
          const productJson = product.toJSON ? product.toJSON() : product;
          return {
            ...productJson,
            name: TranslationHelper.translateField(productJson, 'name', locale),
            description: TranslationHelper.translateField(productJson, 'description', locale),
            unit: productJson.unit || 'unidade' // ✅ Default unit if not set
          };
        });
        
        result.rows = translatedProducts;
        result.data = translatedProducts;
      }
      
      // ✅ FIX: Garantir que campos de paginação sempre existam (compatibilidade com apps mobile/partner)
      // AdonisJS Lucid retorna paginação em result.pages quando usa paginate()
      const paginationData = result.pages || result;
      
      return {
        rows: result.rows || result.data || [],
        data: result.data || result.rows || [],
        page: paginationData.page ?? parseInt(options.page),
        perPage: paginationData.perPage ?? parseInt(options.perPage),
        total: paginationData.total ? parseInt(paginationData.total) : 0,
        lastPage: paginationData.lastPage ?? 1
      };
    }

    /**
     *
     * @param {*} Payload
     * @param {*} Id
     * @returns
     */
    async updatedProducts(Id, ModelPayload) {
      // o estado de aprovação só muda no admin (Nest /products-approval), nunca pelo lojista
      const { approval_status, rejection_reason, approved_by_id, approved_at, approvalStatus, shopId, ...payload } = ModelPayload || {};
      // preço de compra alterado → preço de venda volta a ser compra + margem da loja
      if (payload.purchasePrice !== undefined && Number(payload.purchasePrice) > 0) {
        const current = await Database.table('products').where('id', Id).select('shopId').first();
        payload.price = await this.calculatePrice(payload.purchasePrice, current ? current.shopId : null);
      }
      return await new ProductsRepository().update(Id, payload);
    } 
  
    /**
     * @author "caniggiamoreira@gmail.com"
     * @deprecated "Elimina os dados de forma temporariamente."
     * @param {*} Id 
     * @returns 
     */
    async deleteTemporarilyProducts(Id) {
      return await new ProductsRepository().delete(Id); 
    }

    /**
     * @author "caniggiamoreira@gmail.com"
     * @deprecated "Elimina os dados de definitivamente."
     * @param {*} Id 
     * @returns 
    */
    async deleteDefinitiveProducts(Id) {
      return await new ProductsRepository().deleteDefinitive(Id); 
    }

    /**
     * @author "caniggiamoreira@gmail.com"
     * @deprecated "Listar Lixeira -  registos eliminados temporariamente."
     * @param {*} Payload 
     * @returns 
     */ 
    async findAllProductssTrash(filters) {
        const options = {
        ...new ProductsRepository().setOptions(filters),
        typeOrderBy: "DESC",
        };
        let query = new ProductsRepository()
        .findTrash(options.search, options) 
        .where(function () {}).where('is_deleted', 1)
        return query.paginate(options.page, options.perPage || 10);
    }
    
    }
    module.exports = ProductsService
    