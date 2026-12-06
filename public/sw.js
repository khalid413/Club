const CACHE = "club-static-v10";
self.addEventListener("install", (event) => {
    event.waitUntil(
        caches.open(CACHE).then((cache) =>
            /* One missing file must never stop the service worker from installing. */
            Promise.all(
                [
                    "/offline.html",
                    "/fonts/archivo-latin.woff2",
                    "/fonts/plex-arabic-500-arabic.woff2",
                    "/fonts/plex-arabic-700-arabic.woff2",
                    "/app-icons/apple-touch-icon.png",
                    "/app-icons/club-maskable-512.png",
                    "/app-icons/club-192.png",
                    "/app-icons/club-512.png",
                ].map((url) => cache.add(url).catch(() => {})),
            ),
        ),
    );
    self.skipWaiting();
});
self.addEventListener("activate", (event) =>
    event.waitUntil(
        caches
            .keys()
            .then((keys) =>
                Promise.all(
                    keys
                        .filter((key) => key !== CACHE)
                        .map((key) => caches.delete(key)),
                ),
            )
            .then(() => self.clients.claim()),
    ),
);
self.addEventListener("fetch", (event) => {
    if (
        event.request.method !== "GET" ||
        new URL(event.request.url).origin !== self.location.origin
    )
        return;
    // Never cache authenticated HTML, member photos, or API responses.
    if (event.request.mode === "navigate") {
        event.respondWith(
            fetch(event.request).catch(() => caches.match("/offline.html")),
        );
        return;
    }
    if (
        [
            "/offline.html",
            "/fonts/archivo-latin.woff2",
            "/fonts/plex-arabic-500-arabic.woff2",
            "/fonts/plex-arabic-700-arabic.woff2",
            "/app-icons/apple-touch-icon.png",
            "/app-icons/club-maskable-512.png",
            "/app-icons/club-192.png",
            "/app-icons/club-512.png",
        ].includes(new URL(event.request.url).pathname) ||
        new URL(event.request.url).pathname.startsWith("/build/assets/")
    )
        event.respondWith(
            caches.match(event.request).then(
                (cached) =>
                    cached ||
                    fetch(event.request).then((response) => {
                        if (response.ok) {
                            const copy = response.clone();
                            caches
                                .open(CACHE)
                                .then((cache) =>
                                    cache.put(event.request, copy),
                                );
                        }
                        return response;
                    }),
            ),
        );
});

// Push notifications: show the message, then let any open app window refresh its data.
self.addEventListener("push", (event) => {
    let message = {};
    try {
        message = event.data ? event.data.json() : {};
    } catch {
        message = { title: event.data ? event.data.text() : "" };
    }
    const title = message.title || "C.Elite";
    event.waitUntil(
        Promise.all([
            self.registration.showNotification(title, {
                body: message.body,
                icon: message.icon || "/app-icons/club-192.png",
                badge: message.badge || "/app-icons/club-192.png",
                lang: message.lang,
                dir: message.dir,
                tag: message.tag,
                data: message.data || {},
            }),
            // The number on the app icon: unread notifications, as counted by the server.
            Promise.resolve(
                message.data?.unread > 0 && self.navigator.setAppBadge
                    ? self.navigator.setAppBadge(message.data.unread)
                    : null,
            ).catch(() => {}),
            self.clients
                .matchAll({ type: "window", includeUncontrolled: true })
                .then((windows) =>
                    windows.forEach((client) =>
                        client.postMessage({ type: "club-push" }),
                    ),
                ),
        ]),
    );
});

// Tapping a notification focuses the open app on the right page, or opens it.
self.addEventListener("notificationclick", (event) => {
    event.notification.close();
    const target = new URL(
        event.notification.data?.url || "/space",
        self.location.origin,
    );
    if (target.origin !== self.location.origin) return;
    event.waitUntil(
        self.clients
            .matchAll({ type: "window", includeUncontrolled: true })
            .then((windows) => {
                const open = windows.find((client) =>
                    new URL(client.url).pathname.startsWith("/space"),
                );
                if (open)
                    return open
                        .navigate(target.href)
                        .then((client) => (client || open).focus());
                return self.clients.openWindow(target.href);
            }),
    );
});
