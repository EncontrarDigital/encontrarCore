module.exports = (ApiRoute, Route) =>
  // Protected routes
  ApiRoute(() => {
    Route.get("/", "CambioController.index");
    Route.post("/", "CambioController.store").middleware(['auth', 'role:admin']); //.validator('Cambio/storeCambio')
    Route.get("/:id", "CambioController.show");
    Route.put("/:id", "CambioController.update").middleware(['auth', 'role:admin']);
    Route.delete("/:id", "CambioController.destroy").middleware(['auth', 'role:admin']);
  }, "cambios").namespace('App/Modules/Utilitarios/Controllers').middleware(["auth"]);
