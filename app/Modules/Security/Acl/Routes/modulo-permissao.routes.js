module.exports = (ApiRoute, Route) =>
    // Protected routes
    ApiRoute(() => {
    Route.get("/", "ModuloPermissaoController.index")
    Route.post("/", "ModuloPermissaoController.store").middleware(['auth', 'role:admin']);
    Route.get("/:id", "ModuloPermissaoController.show");
    Route.put("/:id", "ModuloPermissaoController.update").middleware(['auth', 'role:admin']);
    Route.delete("/:id", "ModuloPermissaoController.destroy").middleware(['auth', 'role:admin']);

    Route.post("/attachDetachPermissionsToModulo", "ModuloPermissaoController.attachOrDetachPermissionsToModulo").middleware(['auth', 'role:admin']);

  }, "modulo-permissao").namespace('App/Modules/Security/Acl/Controllers').middleware(["auth"]);
