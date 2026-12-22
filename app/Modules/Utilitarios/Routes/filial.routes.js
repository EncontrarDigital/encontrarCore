
    module.exports = (ApiRoute, Route) =>
    // Protected routes
    ApiRoute(() => {
        //Route.get("/", "Controller.index");
        Route.post('/', 'FilialController.store').validator('createFilial').middleware(['auth', 'role:admin'])
        Route.get('/', 'FilialController.index')
        Route.get('/:filial_id', 'FilialController.findById')
        Route.put("/:filial_id", "FilialController.edit").middleware(['auth', 'role:admin'])
    }, 'filial').namespace("App/Modules/Utilitarios/Controllers").middleware(["auth"]);
