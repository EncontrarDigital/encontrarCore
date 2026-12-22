module.exports = (ApiRoute, Route) =>
  // Protected routes
  ApiRoute(() => {
    Route.post("/associarModuloPermissaoAoPerfil", "ModuloController.associarModuloPermissaoAoPerfil").middleware(['auth', 'role:admin']);
    Route.get("/", "ModuloController.index");
    Route.post("/", "ModuloController.store").middleware(['auth', 'role:admin']);
    Route.get("/:id", "ModuloController.show");
    Route.put("/:id", "ModuloController.update").middleware(['auth', 'role:admin']);
    Route.delete("/:id", "ModuloController.destroy").middleware(['auth', 'role:admin']);
    
  }, "modulos").namespace('App/Modules/Security/Acl/Controllers').middleware(["auth"]);
