'use strict'

/** @type {import('@adonisjs/framework/src/Server')} */
const Server = use('Server')
/*|--------------------------------------------------------------------------
| Run Scheduler
|--------------------------------------------------------------------------
|
| Run the scheduler on boot of the web sever.
|
*/
const Scheduler = use('Adonis/Addons/Scheduler')
// Scheduler.run()
/*
|--------------------------------------------------------------------------
| Global Middleware
|--------------------------------------------------------------------------
|
| Global middleware are executed on each http request only when the routes
| match.
|
*/
const globalMiddleware = [
  'Adonis/Middleware/BodyParser',
  'App/Middleware/ConvertEmptyStringsToNull',
  'Adonis/Acl/Init',
  'App/Middleware/PlatformTracker',  // Tracking de plataforma (Android/iOS/Web)
  'App/Middleware/LocaleMiddleware',  // Detecção de idioma para traduções
  'App/Middleware/HideCostFields',  // custo e comissão dos produtos só para a equipa
  'App/Middleware/ErrorHandler'  // Middleware de tratamento de erros (deve ser o último)
]

/*
|--------------------------------------------------------------------------
| Named Middleware
|--------------------------------------------------------------------------
|
| Named middleware is key/value object to conditionally add middleware on
| specific routes or group of routes.
|
| // define
| {
|   auth: 'Adonis/Middleware/Auth'
| }
|
| // use
| Route.get().middleware('auth')
|
*/
const namedMiddleware = {
  auth: 'App/Middleware/AuthActive', // Adonis Auth + recusa contas bloqueadas
  role: 'App/Middleware/Role',
  guest: 'Adonis/Middleware/AllowGuestOnly',
  is: 'Adonis/Acl/Is',
  can: 'Adonis/Acl/Can',
  AppDetector: 'App/Middleware/AppDetector',
  OrdemServicoDetector: 'App/Modules/OrdemServicos/Middleware/OrdemServicoDetector'
}

/*
|--------------------------------------------------------------------------
| Server Middleware
|--------------------------------------------------------------------------
|
| Server level middleware are executed even when route for a given URL is
| not registered. Features like `static assets` and `cors` needs better
| control over request lifecycle.
|
*/
const serverMiddleware = [
  // 'Adonis/Middleware/Static',
  'Adonis/Middleware/Cors',
  'Adonis/Middleware/Static',
]

Server
  .registerGlobal(globalMiddleware)
  .registerNamed(namedMiddleware)
  .use(serverMiddleware)
