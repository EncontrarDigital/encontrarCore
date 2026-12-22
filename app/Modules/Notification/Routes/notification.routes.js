
module.exports = (ApiRoute, Route) => {
  // Protected routes
  ApiRoute(() => {
    Route.get("/", "NotificationController.index").middleware(["role:admin"]);
    Route.post("/", "NotificationController.store").middleware(["role:admin"]);
    Route.get("/:id", "NotificationController.show").middleware(["role:admin"]);
    Route.put("/:id", "NotificationController.readNotification");
    Route.put("/read/all-notifications", "NotificationController.readAllNotifications");
    Route.put("/:id", "NotificationController.update").middleware(["role:admin"]);
    Route.delete("/:id", "NotificationController.destroy").middleware(["role:admin"]);
    // Firebase Push Notifications Routes
    Route.post("/device-token/register", "DeviceTokenController.register");
    Route.post("/device-token/unregister", "DeviceTokenController.unregister");
    Route.get("/device-token/list", "DeviceTokenController.list");
    Route.get("/device-token/:id", "DeviceTokenController.show");
    Route.delete("/device-token/delete-all", "DeviceTokenController.deleteAll");
    
    // Test Notification Routes (Protected - requires auth)
    Route.post("/test/send-to-me", "TestNotificationController.sendToMe");
    Route.post("/test/send-to-token", "TestNotificationController.sendToToken");
    Route.get("/test/check-config", "TestNotificationController.checkConfig");
    Route.get("/test/my-tokens", "TestNotificationController.myTokens");
    Route.post("/test/broadcast", "TestNotificationController.broadcast");
  }, 'notifications').namespace("App/Modules/Notification/Controllers").middleware(["auth"]);

  // Test routes (no auth required for testing)
  ApiRoute(() => {
    Route.post("/send", "NotificationTestController.sendTestNotification");
    Route.get("/tokens/:userId", "NotificationTestController.getUserTokens");
    Route.post("/register-test-token", "NotificationTestController.registerTestToken");
    Route.get("/firebase-status", "NotificationTestController.getFirebaseStatus");
  }, 'notifications/test').namespace("App/Modules/Notification/Controllers/Http").middleware(['auth', 'role:admin']); // antes sem login nenhum
}
