// Faz o aplicativo abrir sem internet.
// Abre na hora com o que está guardado e busca a versão nova por trás; depois
// de trocar arquivos no GitHub, a mudança aparece na segunda vez que abrir.
const CAIXA = 'condominio';
const ARQUIVOS = [
  './', 'index.html', 'estilo.css', 'app.js', 'dados.js', 'regras.js', 'pdf.js', 'planilha.js',
  'firebase-config.js', 'manifest.webmanifest',
  'bibliotecas/firebase-app.js', 'bibliotecas/firebase-firestore.js',
  'bibliotecas/jspdf.js', 'bibliotecas/barlow-600.woff2',
  'icones/icone-180.png', 'icones/icone-192.png', 'icones/icone-512.png',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CAIXA).then(c => c.addAll(ARQUIVOS.map(a => new Request(a, { cache: 'no-cache' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CAIXA);
    const alvo = e.request.mode === 'navigate' ? './' : e.request;
    const guardado = await c.match(alvo, { ignoreSearch: true });
    const daRede = fetch(url.origin + url.pathname, { cache: 'no-cache' }).then(async r => {
      if (r.ok) await c.put(alvo, r.clone());
      return r;
    });
    if (!guardado) return daRede;
    e.waitUntil(daRede.catch(() => {}));
    return guardado;
  })());
});
