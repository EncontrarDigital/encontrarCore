
    module.exports = (ApiRoute, Route) =>
    // Protected routes
    ApiRoute(() => {
      Route.get("/", "OrganismoController.index");
      Route.post("/", "OrganismoController.store").middleware(['auth', 'role:admin']);
      Route.get("/:organismo_id", "OrganismoController.findById");
      Route.put("/:organismo_id", "OrganismoController.edit").middleware(['auth', 'role:admin']);
      Route.get('/byNome/:nome', 'OrganismoController.findByNome')
      Route.delete("/:organismo_id", "OrganismoController.destroy").middleware(['auth', 'role:admin']);
    }, 'organismos').namespace("App/Modules/Utilitarios/Controllers").middleware(["auth"]);
