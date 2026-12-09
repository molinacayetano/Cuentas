// Permite abrir la app sin conexión. Primero pide la versión nueva; si no hay red, usa la guardada.
const CAJA = 'cuentas-v14';
const BASICO = ['./', 'index.html', 'css/estilo.css', 'manifest.webmanifest', 'js/config.js', 'js/categorias.js', 'js/calculos.js',
  'js/lectores.js', 'js/datos.js', 'js/graficas.js', 'js/nube.js', 'js/app.js', 'vendor/pdf.min.mjs', 'vendor/pdf.worker.min.mjs', 'vendor/xlsx.full.min.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CAJA).then(c => c.addAll(BASICO))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const r = e.request;
  // Lo de la nube nunca se guarda aquí.
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r).then(res => {
    if (res.ok) { const copia = res.clone(); caches.open(CAJA).then(c => c.put(r, copia)); }
    return res;
  }).catch(() => caches.match(r, { ignoreSearch: true })));
});
