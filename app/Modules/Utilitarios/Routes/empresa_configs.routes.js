module.exports = (ApiRoute, Route) =>
  // Protected routes
  ApiRoute(() => {
    Route.get("/", "EmpresaConfigController.index");
    Route.post("/", "EmpresaConfigController.store").middleware(['auth', 'role:admin'])//.validator('EmpresaConfig/created');
    Route.get("/:id", "EmpresaConfigController.show");
    Route.put("/:id", "EmpresaConfigController.update").middleware(['auth', 'role:admin']);
    Route.delete("/:id", "EmpresaConfigController.destroy").middleware(['auth', 'role:admin']);
    Route.put("/:id", "EmpresaConfigController.upload").middleware(['auth', 'role:admin']);
  }, "empresa_configs").namespace('App/Modules/Utilitarios/Controllers').middleware(["auth"]);
