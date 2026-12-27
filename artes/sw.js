// so o necessario para instalar como aplicativo: a tela abre mesmo com a rede lenta; os dados nunca sao guardados
self.addEventListener('install', e => e.waitUntil(caches.open('painel-v1').then(c => c.addAll(['./', 'manifest.json']))));
self.addEventListener('fetch', e => { if (e.request.method === 'GET') e.respondWith(fetch(e.request).catch(() => caches.match(e.request))); });
