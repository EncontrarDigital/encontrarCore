module.exports = (ApiRoute, Route) =>
  ApiRoute(() => {
    Route.get("/", "ParametroGeralController.index");
    Route.post("/", "ParametroGeralController.store").middleware(['auth', 'role:admin'])
    Route.get("/:id", "ParametroGeralController.show");
    Route.put("/:id", "ParametroGeralController.update").middleware(['auth', 'role:admin']);
    Route.delete("/:id", "ParametroGeralController.destroy").middleware(['auth', 'role:admin']);
  }, "parametro_geral").namespace('App/Modules/Utilitarios/Controllers').middleware(["auth"]);
