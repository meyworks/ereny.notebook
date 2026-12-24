const name='ereny-1'
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(['./','./index.html','./app.webmanifest','./192.png','./512.png'])))
self.onfetch=e=>{if(e.request.method==='GET')e.respondWith(fetch(e.request).catch(()=>caches.open(name).then(c=>c.match(e.request))))}
