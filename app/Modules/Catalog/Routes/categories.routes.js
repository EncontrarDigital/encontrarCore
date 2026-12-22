
    module.exports = (ApiRoute, Route) =>
    // Protected routes
    ApiRoute(() => {
      Route.get("/", "CategoriesController.index");
      Route.get("/buildCategoriesTree", "CategoriesController.buildCategoriesTree");
      Route.get("/slug/:slug", "CategoriesController.findBySlug"); // NOVA ROTA - Busca por SEO slug
      Route.get("/:id/subcategories", "CategoriesController.getSubcategories");
      Route.post("/", "CategoriesController.store").middleware(['auth', 'role:admin,manager']);
      Route.get("/:id", "CategoriesController.show");
      Route.put("/:id", "CategoriesController.update").middleware(['auth', 'role:admin,manager']);
      Route.delete("/:id", "CategoriesController.destroy").middleware(['auth', 'role:admin,manager']);
      Route.post("/:id/icon", "CategoriesController.uploadIcon").middleware(['auth', 'role:admin,manager']);
      Route.delete("/:id/icon", "CategoriesController.deleteIcon").middleware(['auth', 'role:admin,manager']);
    }, 'categories').namespace("App/Modules/Catalog/Controllers")
