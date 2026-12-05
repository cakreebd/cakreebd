self.addEventListener("push", (event) => {
  let notification = {};
  try {
    notification = event.data ? event.data.json() : {};
  } catch {
    notification = { body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(self.registration.showNotification(notification.title || "Cakree", {
    body: notification.body || "You have a new update.",
    data: { href: notification.href || "/dashboard/notifications" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const href = event.notification.data && event.notification.data.href
    ? event.notification.data.href
    : "/dashboard/notifications";
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
    const existing = clients.find((client) => "focus" in client);
    if (existing) {
      existing.navigate(href);
      return existing.focus();
    }
    return self.clients.openWindow(href);
  }));
});
