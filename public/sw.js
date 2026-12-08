self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "StudyOS Reminder",
    body: "You have a new academic update.",
    url: "/dashboard",
    tag: "studyos-general",
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      payload.body = event.data.text();
    }
  }

  const options = {
    body: payload.body,
    icon: "/api/pwa-icon?size=192",
    badge: "/api/pwa-icon?size=192",
    tag: payload.tag,
    renotify: true,
    requireInteraction: true,
    vibrate: [300, 120, 300, 120, 400],
    data: {
      url: payload.url || "/dashboard",
    },
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const rawTarget =
    (event.notification.data && event.notification.data.url) || "/dashboard";
  const targetUrl = new URL(rawTarget, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then(async (clientList) => {
        const originClients = clientList.filter((client) =>
          client.url.startsWith(self.location.origin),
        );

        // 1. Focus a tab already displaying the target route
        const exactMatch = originClients.find((client) => {
          try {
            return new URL(client.url).href === targetUrl;
          } catch {
            return false;
          }
        });
        if (exactMatch && "focus" in exactMatch) {
          return exactMatch.focus();
        }

        // 2. Reuse a non-focus tab so an active strict lockdown timer is not killed
        const reusableClient = originClients.find((client) => {
          try {
            const path = new URL(client.url).pathname;
            return !path.startsWith("/focus");
          } catch {
            return true;
          }
        });

        if (reusableClient) {
          if ("navigate" in reusableClient) {
            try {
              const navigated = await reusableClient.navigate(targetUrl);
              if (navigated && "focus" in navigated) {
                return navigated.focus();
              }
            } catch {
              // Fall through to openWindow if navigation is disallowed
            }
          }
          if ("focus" in reusableClient && !reusableClient.url.includes("/focus")) {
            return reusableClient.focus();
          }
        }

        // 3. Open a fresh tab (safe when only a /focus timer tab or no window exists)
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      }),
  );
});
