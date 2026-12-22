module.exports = (ApiRoute, Route) =>
  // Protected routes
  ApiRoute(() => {
    Route.get("/", "RoleController.index");
    Route.post("/", "RoleController.store").middleware(['auth', 'role:admin']);
    Route.get("/:id", "RoleController.show");
    Route.put("/:id", "RoleController.update").middleware(['auth', 'role:admin']);
    Route.delete("/:id", "RoleController.destroy").middleware(['auth', 'role:admin']);
  }, "roles").namespace('App/Modules/Security/Acl/Controllers').middleware(["auth"]);
