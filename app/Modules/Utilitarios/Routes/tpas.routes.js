module.exports = (ApiRoute, Route) =>
  // Protected routes
  ApiRoute(() => {
    Route.get("/", "TpaController.index");
    Route.post("/", "TpaController.store").middleware(['auth', 'role:admin']); //.validator('Banco/storeBanco')
    Route.get("/:id", "TpaController.show"); 
    Route.put("transferirTpa/:id", "TpaController.transferirTpa").middleware(['auth', 'role:admin']);
    Route.put("/:id", "TpaController.update").middleware(['auth', 'role:admin']);
    Route.delete("/:id", "TpaController.destroy").middleware(['auth', 'role:admin']);
  }, "tpas").namespace('App/Modules/Utilitarios/Controllers').middleware(["auth"]);
