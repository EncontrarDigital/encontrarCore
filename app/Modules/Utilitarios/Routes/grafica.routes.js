module.exports = (ApiRoute, Route) =>
    ApiRoute(() => {
    Route.get("/", "GraficaController.index");
    Route.post("/", "GraficaController.store").middleware(['auth', 'role:admin']);
    Route.get("/:id", "GraficaController.show");
    Route.put("/:id", "GraficaController.edit").middleware(['auth', 'role:admin']);
    Route.delete("/:id", "GraficaController.destroy").middleware(['auth', 'role:admin']);
  }, "grafica").namespace('App/Modules/Aprovisionamento/Controllers').middleware(["auth"]);
