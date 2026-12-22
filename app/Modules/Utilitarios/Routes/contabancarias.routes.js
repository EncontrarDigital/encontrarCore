module.exports = (ApiRoute, Route) =>
  // Protected routes
  ApiRoute(() => {
    Route.get("getTpaByContaBancariaId", "TpaController.findTpaByContaBancariaId");
    Route.get("/", "ContaBancariaController.index");
    Route.post("/", "ContaBancariaController.store").middleware(['auth', 'role:admin']); //.validator('Banco/storeBanco')
    Route.get("/:id", "ContaBancariaController.show");
    Route.put("/:id", "ContaBancariaController.update").middleware(['auth', 'role:admin']);
    Route.delete("/:id", "ContaBancariaController.destroy").middleware(['auth', 'role:admin']);
  }, "ContaBancarias").namespace('App/Modules/Utilitarios/Controllers').middleware(["auth"]);
