// Monitor Dog - service worker simples (deixa instalar como app; dados sempre ao vivo)
// 30/11/2026: a pagina (index.html) e buscada SEMPRE sem cache -> cada atualizacao aparece na hora no celular.
self.addEventListener('install', function(e){ self.skipWaiting(); });
self.addEventListener('activate', function(e){ e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function(e){
  var r = e.request;
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r.url, {cache: 'no-store', credentials: 'same-origin'}).catch(function(){ return fetch(r); }));
    return;
  }
  e.respondWith(fetch(r));
});
