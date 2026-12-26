
const CACHE_NAME = "krikbuzz-shell-v3";

const SHELL_URLS = [
  "/",
  "/manifest.webmanifest",
  "/icons/cricket.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(
        CACHE_NAME
      );

      await cache.addAll(SHELL_URLS);

      const response = await cache.match("/");

      if (response) {
        const html = await response.text();

        const assets = [
          ...html.matchAll(
            /(?:src|href)=["'](\/assets\/[^"']+)["']/g
          )
        ].map((match) => match[1]);

        await cache.addAll(
          [...new Set(assets)]
        );
      }

      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();

      await Promise.all(
        keys
          .filter(
            (key) =>
              key.startsWith("krikbuzz-shell-") &&
              key !== CACHE_NAME
          )
          .map((key) => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname === "/api" ||
    url.pathname.startsWith("/api/") ||
    url.pathname === "/ws" ||
    url.pathname.startsWith("/ws/") ||
    request.headers.has("Authorization")
  ) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          return await fetch(request);
        } catch {
          const cache = await caches.open(
            CACHE_NAME
          );

          return (
            await cache.match("/")
          ) ?? new Response(
            "Krikbuzz Live is unavailable offline.",
            {
              status: 503,
              headers: {
                "Content-Type": "text/plain"
              }
            }
          );
        }
      })()
    );

    return;
  }

  const staticAsset =
    url.pathname.startsWith("/assets/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.webmanifest";

  if (!staticAsset) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(
        CACHE_NAME
      );

      const cached = await cache.match(request);

      if (cached) return cached;

      const response = await fetch(request);

      if (response.ok) {
        await cache.put(
          request,
          response.clone()
        );
      }

      return response;
    })()
  );
});
self.addEventListener("push", (event) => {
  let message;

  try {
    message = event.data?.json();
  } catch {
    return;
  }

  if (
    !message ||
    typeof message.title !== "string" ||
    typeof message.body !== "string"
  ) {
    return;
  }

  event.waitUntil(
    self.registration.showNotification(
      message.title,
      {
        body: message.body,

        icon: "/icons/cricket.svg",

        tag:
          typeof message.tag === "string"
            ? message.tag
            : "krikbuzz-wicket",

        data: {
          url: "/"
        }
      }
    )
  );
});

self.addEventListener(
  "notificationclick",
  (event) => {
    event.notification.close();

    event.waitUntil(
      (async () => {
        const windows =
          await self.clients.matchAll({
            type: "window",
            includeUncontrolled: true
          });

        for (const client of windows) {
          const url = new URL(client.url);

          if (
            url.origin === self.location.origin
          ) {
            return client.focus();
          }
        }

        return self.clients.openWindow("/");
      })()
    );
  }
);
