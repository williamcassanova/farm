const CACHE = "liam-public-v4";
const fallback = "/offline.html";
const shell = new Request(new URL("/", self.location.origin), {credentials:"omit"});
self.addEventListener("install", event => event.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.add(fallback);
  const response = await fetch(shell);
  if (!response.ok) return;
  const html = await response.clone().text();
  const paths = [...new Set([...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+\.(?:js|css))"/g)].map(match => match[1]))];
  await cache.addAll([...paths, "/icons/192.png", "/icons/brand.svg"].map(path => new Request(new URL(path, self.location.origin), {credentials:"omit"})));
  await cache.put(shell, response);
})()));
self.addEventListener("activate", event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("liam-public-") && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener("message", event => { if(event.data==="LIAM_ACTIVATE")self.skipWaiting(); });
self.addEventListener("fetch", event => {
  const url=new URL(event.request.url);
  if (event.request.method!=="GET" || url.origin!==self.location.origin) return;
  if (event.request.mode === "navigate" && url.pathname==="/") {
    event.respondWith(fetch(event.request).catch(async () => (await caches.match(shell))||(await caches.match(fallback))));
  } else if (url.pathname.startsWith("/_next/static/")||url.pathname.startsWith("/icons/")) {
    event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request)));
  }
});
self.addEventListener("push", event => {
  const data = event.data?.json() || {};
  event.waitUntil(self.registration.showNotification(data.title || "LIAM FARM", {body:data.body,icon:"/icons/192.png",tag:data.tag,data:{url:data.url}}));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/", self.location.origin);
  if (target.origin === self.location.origin) event.waitUntil(self.clients.openWindow(target.href));
});
