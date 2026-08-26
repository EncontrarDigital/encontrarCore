module.exports = (ApiRoute, Route) => {
  // Public route - não requer autenticação
  ApiRoute(() => {
    Route.post("/apple", "AppleAuthController.appleLogin");
  }, 'auth').namespace("App/Modules/Security/Auth/Controllers");
};