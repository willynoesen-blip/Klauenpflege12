// Simple offline cache for Klauenpflege PWA
const CACHE = "kp-pwa-v1";
const ASSETS = [
  "./offline.html",
  "./",
  "./index.html",
  "./app.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", (e)=>{
  e.waitUntil((async()=>{
    const cache = await caches.open(CACHE);
    await cache.addAll(ASSETS);
    self.skipWaiting();
  })());
});

self.addEventListener("activate", (e)=>{
  e.waitUntil((async()=>{
    const keys = await caches.keys();
    await Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)));
    self.clients.claim();
  })());
});

self.addEventListener("fetch", (e)=>{
  e.respondWith((async()=>{
    const cached = await caches.match(e.request);
    if(cached) return cached;
    try{
      const res = await fetch(e.request);
      // cache same-origin GET
      if(e.request.method==="GET" && new URL(e.request.url).origin === location.origin){
        const cache = await caches.open(CACHE);
        cache.put(e.request, res.clone());
      }
      return res;
    }catch{
      // fallback to index for navigation
      if(e.request.mode === "navigate"){
        return caches.match("./index.html");
      }
      throw;
    }
  })());
});
