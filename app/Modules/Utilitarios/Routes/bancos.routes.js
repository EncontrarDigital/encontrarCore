module.exports = (ApiRoute, Route) =>
  // Protected routes
  ApiRoute(() => {
    Route.get("getContasByBancos", "ContaBancariaController.findContaBancariasByBancoId");
    Route.get("/", "BancoController.index");
    Route.post("/", "BancoController.store").middleware(['auth', 'role:admin']); //.validator('Banco/storeBanco')
    Route.get("/:id", "BancoController.show");
    Route.put("/:id", "BancoController.update").middleware(['auth', 'role:admin']);
    Route.delete("/:id", "BancoController.destroy").middleware(['auth', 'role:admin']);

  }, "bancos").namespace('App/Modules/Utilitarios/Controllers').middleware(["auth"]);
