module.exports = (ApiRoute, Route) =>
    // Protected routes
    ApiRoute(() => {
    Route.get("/", "ProvinciaController.index");
    Route.post("/", "ProvinciaController.store").middleware(['auth', 'role:admin']);
    Route.get("/:id", "ProvinciaController.show");
    Route.put("/:id", "ProvinciaController.update").middleware(['auth', 'role:admin']);
    Route.delete("/:id", "ProvinciaController.destroy").middleware(['auth', 'role:admin']);
  }, "provincia").namespace('App/Modules/Utilitarios/Controllers').middleware(["auth"]);
