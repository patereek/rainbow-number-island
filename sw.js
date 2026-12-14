"use strict";
const prefix = "rainbow-number-island-offline-";
const nameOfCache = prefix + "1";
const url = file => new URL(file, self.registration.scope).href;
const game = url("./index.html?offline=1");
const assets = new Set([
  "./manifest.webmanifest?v=stack", "./apple-touch-icon.png?v=stack",
  "./brick-icon-192.png?v=stack", "./brick-icon-512.png?v=stack",
  "./brick-icon-maskable-512.png?v=stack"
].map(url));

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(nameOfCache);
    // The game page contains all graphics, styles, logic and recorded voice clips.
    const response = await fetch(game, {cache: "reload"});
    if (!response.ok || response.redirected ||
        !(await response.clone().text()).includes('id="offline-status"')) {
      throw new Error("離線版尚未準備好");
    }
    await cache.addAll([...assets].map(src => new Request(src, {cache: "reload"})));
    await cache.put(game, response);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(key => key.startsWith(prefix) && key !== nameOfCache)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function openGame(request) {
  const cache = await caches.open(nameOfCache);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const response = await fetch(request, {signal: controller.signal});
    if (response.ok) return response;
    return (await cache.match(game)) || response;
  } catch (error) {
    const saved = await cache.match(game);
    if (saved) return saved;
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const target = new URL(request.url);
  target.search = "";
  target.hash = "";
  if (request.mode === "navigate" &&
      (target.href === url("./") || target.href === url("./index.html"))) {
    event.respondWith(openGame(request));
  } else if (assets.has(request.url)) {
    event.respondWith(caches.open(nameOfCache).then(async cache =>
      (await cache.match(request)) || fetch(request)));
  }
});
