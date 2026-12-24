const name='ereny-3'
const assets=['./','./index.html','./app.webmanifest','./192.png','./512.png','./config.js','./drive.js','./scan-core.js','./scanner.js']
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(assets)).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>/^ereny-\d+$/.test(k)&&k!==name).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
self.onfetch=e=>{if(e.request.url.startsWith(self.registration.scope)&&e.request.method==='GET')e.respondWith(fetch(e.request).catch(()=>caches.open(name).then(c=>c.match(e.request))))}
