module.exports = (ApiRoute, Route) =>
    // Protected routes
    ApiRoute(() => {

    Route.get("/getPermissoesAssociadasAoModulo", "PermissionController.getPermissoesAssociadasAoModulo");

    Route.get("/getPermissoesAssociadasARole", "PermissionController.getPermissoesAssociadasARole");
    Route.get("/getPermissoesNaoAssociadasARole", "PermissionController.getPermissoesNaoAssociadasARole");

    Route.get("/", "PermissionController.index")
    Route.post("/", "PermissionController.store").middleware(['auth', 'role:admin']);
    Route.get("/:id", "PermissionController.show");
    Route.put("/:id", "PermissionController.update").middleware(['auth', 'role:admin']);
    Route.delete("/:id", "PermissionController.destroy").middleware(['auth', 'role:admin']);

    Route.post("/attachDetachPermissionsToRole", "PermissionController.attachOrDetachPermissionsToRole").middleware(['auth', 'role:admin']);
    Route.post("/attachDetachPermissionsToUser", "PermissionController.attachOrDetachPermissionsToUser").middleware(['auth', 'role:admin']);
    Route.get("/getAllPermissionsOfRole/:id", "PermissionController.getAllPermissionsOfRole");
    Route.get("/getAllPermissionsOfRoleModulo/:id", "PermissionController.getAllPermissionsOfRoleModulo");
    Route.get("/getAllPermissionsOfModulo/:id", "PermissionController.getAllPermissionsOfModulo");
    Route.get("/getAllPermissionsOfUser/:id", "PermissionController.getAllPermissionsOfUser");
    Route.post("/attachDetachPermissionsToModulo", "PermissionController.attachOrDetachPermissionsToRole").middleware(['auth', 'role:admin']);


  }, "permissions").namespace('App/Modules/Security/Acl/Controllers').middleware(["auth"]);
