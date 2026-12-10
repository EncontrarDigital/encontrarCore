
    module.exports = (ApiRoute, Route) => 
    // Protected routes
    ApiRoute(() => {
      Route.get("/", "PaymentMethodController.index");
      Route.post("/", "PaymentMethodController.store").middleware(["role:admin"]);
      Route.get("/:id", "PaymentMethodController.show");
      Route.put("/:id", "PaymentMethodController.update").middleware(["role:admin"]);
      Route.delete("/:id", "PaymentMethodController.destroy").middleware(["role:admin"]);
    }, 'payment_methods').namespace("App/Modules/Utilitarios/Controllers");
    