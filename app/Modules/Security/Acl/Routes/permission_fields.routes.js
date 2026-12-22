module.exports = (ApiRoute, Route) =>
    // Protected routes
    ApiRoute(() => {

    Route.get("/", "PermissionFieldController.index")
    Route.post("/", "PermissionFieldController.store").middleware(['auth', 'role:admin']);
    Route.get("/:id", "PermissionFieldController.show");
    Route.put("/:id", "PermissionFieldController.update").middleware(['auth', 'role:admin']);
    Route.delete("/:id", "PermissionFieldController.destroy").middleware(['auth', 'role:admin']);

  }, "permission_fields").namespace('App/Modules/Security/Acl/Controllers').middleware(["auth"]);
