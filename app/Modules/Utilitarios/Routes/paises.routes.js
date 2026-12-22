module.exports = (ApiRoute, Route) =>
  // Protected routes
  ApiRoute(() => {
    Route.get("/", "PaisController.index");
    Route.post("/", "PaisController.store").middleware(['auth', 'role:admin']);
    Route.get("/:id", "PaisController.show");
    Route.put("/:id", "PaisController.update").middleware(['auth', 'role:admin']);
    Route.delete("/:id", "PaisController.destroy").middleware(['auth', 'role:admin']);
  }, "paises").namespace('App/Modules/Utilitarios/Controllers');
