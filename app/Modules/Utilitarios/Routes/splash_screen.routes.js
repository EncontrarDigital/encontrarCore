module.exports = (ApiRoute, Route) => {
  // Rotas públicas (para mobile app)
  ApiRoute(() => {
    Route.get("/active", "SplashScreenController.active");
  }, "splash-screens").namespace('App/Modules/Utilitarios/Controllers');

  // Rotas protegidas (para admin)
  ApiRoute(() => {
    Route.get("/", "SplashScreenController.index");
    Route.post("/", "SplashScreenController.store").middleware(['auth', 'role:admin']);
    Route.get("/:id", "SplashScreenController.show");
    Route.put("/:id", "SplashScreenController.update").middleware(['auth', 'role:admin']);
    Route.delete("/:id", "SplashScreenController.destroy").middleware(['auth', 'role:admin']);
    Route.patch("/:id/toggle", "SplashScreenController.toggle").middleware(['auth', 'role:admin']);
    Route.post("/reorder", "SplashScreenController.reorder").middleware(['auth', 'role:admin']);
  }, "splash-screens")
    .namespace('App/Modules/Utilitarios/Controllers')
    .middleware(["auth"]);
};
