const name='ereny-2'
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(['./','./index.html','./app.webmanifest','./192.png','./512.png','./config.js','./drive.js'])))
self.onfetch=e=>{if(e.request.url.startsWith(self.registration.scope)&&e.request.method==='GET')e.respondWith(fetch(e.request).catch(()=>caches.open(name).then(c=>c.match(e.request))))}
