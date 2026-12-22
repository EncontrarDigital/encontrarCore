module.exports = (ApiRoute, Route) =>
  // Protected routes
  ApiRoute(() => {
    Route.get("/", "ImpostoController.index");
    Route.post("/", "ImpostoController.store").middleware(['auth', 'role:admin']);
    Route.get("/:id", "ImpostoController.show");
    Route.put("/:id", "ImpostoController.update").middleware(['auth', 'role:admin']);
    Route.delete("/:id", "ImpostoController.destroy").middleware(['auth', 'role:admin']);
  }, "impostos").namespace('App/Modules/Utilitarios/Controllers').middleware(["auth"])
