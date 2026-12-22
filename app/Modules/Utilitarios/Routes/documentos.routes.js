module.exports = (ApiRoute, Route) =>
    // Protected routes
    ApiRoute(() => {
    Route.get("/", "DocumentoController.index");
    Route.post("/", "DocumentoController.store").middleware(['auth', 'role:admin'])//.validator('Documento/created');
    Route.get("/:id", "DocumentoController.show");
    Route.put("/:id", "DocumentoController.update").middleware(['auth', 'role:admin']);
    Route.delete("/:id", "DocumentoController.destroy").middleware(['auth', 'role:admin']);
  }, "documentos").namespace('App/Modules/Utilitarios/Controllers').middleware(["auth"]);
