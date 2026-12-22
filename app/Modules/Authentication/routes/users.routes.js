    module.exports = (ApiRoute, Route) => 
    // Protected routes
    ApiRoute(() => {
      Route.get("/", "UsersController.index").middleware(["role:admin"]);
      Route.post("/", "UsersController.store").middleware(["role:admin"]);
      Route.get("/:id", "UsersController.show");
      Route.put("/:id", "UsersController.update");
      Route.delete("/:id", "UsersController.destroy").middleware(["role:admin"]);
      Route.post("/:id/profile-photo", "UsersController.uploadProfilePhoto");
    }, 'users').namespace("App/Modules/Authentication/Controllers").middleware(["auth"]);
    