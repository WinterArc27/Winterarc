// Service worker: aplikacja otwiera się bez internetu (np. na siłowni bez zasięgu).
// - strona (index.html): najpierw sieć, bez sieci ostatnia zapisana wersja
// - pliki aplikacji /assets/* (nazwy z hashem, nie zmieniają się): z pamięci, a gdy brak, z sieci i do pamięci
// - obrazki /ex/*, /body/*, ikony: z pamięci, w tle odświeżane
// - Supabase (dane, logowanie) zawsze z sieci, nic nie zapisujemy
const CACHE = 'beyond-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const put = (req, res) => {
  if (res && res.ok && res.type === 'basic') {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(req, copy));
  }
  return res;
};

// stare pliki po kolejnych wersjach: zostaje najwyżej 80 najnowszych plików /assets/
const prune = () =>
  caches.open(CACHE).then((c) =>
    c.keys().then((keys) => {
      const assets = keys.filter((k) => new URL(k.url).pathname.startsWith('/assets/'));
      return Promise.all(assets.slice(0, Math.max(0, assets.length - 80)).map((k) => c.delete(k)));
    })
  );

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Supabase i inne serwery: bez zmian

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => put('/index.html', res))
        .catch(() => caches.match('/index.html'))
    );
    return;
  }
  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            put(req, res);
            prune();
            return res;
          })
      )
    );
    return;
  }
  if (/^\/(ex|body|fonts)\/|\.(png|jpg|jpeg|webp|svg|webmanifest|woff2)$/.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then((hit) => {
        const net = fetch(req)
          .then((res) => put(req, res))
          .catch(() => hit);
        return hit || net;
      })
    );
  }
});
