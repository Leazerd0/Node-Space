/* Service Worker: делает приложение полностью офлайновым после первого открытия */

const CACHE = "node-workspace-v1";

const ASSETS = [
    "./",
    "./node_workspace.html",
    "./manifest.webmanifest",
    "./icon.svg",
    "./icon-192.png",
    "./icon-512.png"
];

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE)
            .then(cache => Promise.all(
                ASSETS.map(url => cache.add(url).catch(() => {}))
            ))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(
                keys.filter(key => key !== CACHE).map(key => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

// Сеть с короткой паузой: если интернета нет или он очень медленный — берём кэш
function networkFirst(request) {

    const network = fetch(request).then(response => {
        if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then(cache => cache.put(request, copy));
        }
        return response;
    });

    const timeout = new Promise((_, reject) =>
        setTimeout(() => reject(new Error("timeout")), 3000)
    );

    return Promise.race([network, timeout]).catch(() =>
        caches.match(request, { ignoreSearch: true })
            .then(cached => cached || caches.match("./node_workspace.html"))
            .then(cached => cached || network)
    );
}

function cacheFirst(request) {

    return caches.match(request).then(cached => {

        if (cached) return cached;

        return fetch(request).then(response => {
            if (response && response.ok) {
                const copy = response.clone();
                caches.open(CACHE).then(cache => cache.put(request, copy));
            }
            return response;
        });
    });
}

self.addEventListener("fetch", event => {

    const request = event.request;

    if (request.method !== "GET") return;

    const url = new URL(request.url);

    if (url.origin !== location.origin) return;

    if (request.mode === "navigate") {
        event.respondWith(networkFirst(request));
    } else {
        event.respondWith(cacheFirst(request));
    }
});
