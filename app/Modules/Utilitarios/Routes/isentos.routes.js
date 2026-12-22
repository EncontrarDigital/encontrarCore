
    module.exports = (ApiRoute, Route) =>
    // Protected routes
    ApiRoute(() => {
      Route.get("/", "IsentoController.index");
      Route.post("/", "IsentoController.store").middleware(['auth', 'role:admin']);
      Route.get("/:id", "IsentoController.show");
      Route.put("/:id", "IsentoController.update").middleware(['auth', 'role:admin']);
      Route.delete("/:id", "IsentoController.destroy").middleware(['auth', 'role:admin']);
    }, 'isentos').namespace('App/Modules/Utilitarios/Controllers').middleware(["auth"]);
    