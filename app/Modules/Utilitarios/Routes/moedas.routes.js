module.exports = (ApiRoute, Route) =>
    // Protected routes
    ApiRoute(() => {
    Route.get("/", "MoedaController.index");
    Route.post("/", "MoedaController.store").middleware(['auth', 'role:admin']);
    Route.get("/:id", "MoedaController.show");
    Route.put("/:id", "MoedaController.update").middleware(['auth', 'role:admin']);
    Route.delete("/:id", "MoedaController.destroy").middleware(['auth', 'role:admin']);
  }, "moedas").namespace('App/Modules/Utilitarios/Controllers').middleware(["auth"]);
