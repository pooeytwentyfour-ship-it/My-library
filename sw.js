const C='library-v1', FILES=['./','index.html','app.js','scanner.js','manifest.webmanifest','icon.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES))));
self.addEventListener('fetch',e=>{if(new URL(e.request.url).origin===location.origin)
 e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
