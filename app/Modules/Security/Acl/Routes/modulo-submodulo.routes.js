module.exports = (ApiRoute, Route) =>
    // Protected routes
    ApiRoute(() => {
    Route.get("/", "ModuloSubModuloController.index")
    Route.post("/", "ModuloSubModuloController.store").middleware(['auth', 'role:admin']);
    Route.get("/:id", "ModuloSubModuloController.show");
    Route.put("/:id", "ModuloSubModuloController.update").middleware(['auth', 'role:admin']);
    Route.delete("/:id", "ModuloSubModuloController.destroy").middleware(['auth', 'role:admin']);

    Route.post("/attachOrDetachSubModulosToModulo", "ModuloSubModuloController.attachOrDetachSubModulosToModulo").middleware(['auth', 'role:admin']);

  }, "modulo-submodulo").namespace('App/Modules/Security/Acl/Controllers').middleware(["auth"]);
