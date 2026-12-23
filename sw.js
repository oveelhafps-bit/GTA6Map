/* Service worker do Mapa GTA 6 (Leonida): guarda o app no aparelho para abrir rápido e funcionar sem internet.
   Ao atualizar o site, troque VERSION para os aparelhos baixarem a versão nova. */
const VERSION = 'leonida-app-20261223104249';
const TILES = 'leonida-tiles-v3';
const FONTS = 'leonida-fonts-v1';
const SHOTS = 'leonida-shots-v1';   // fotos dos itens já vistas (vêm do Open GTA 6 Map)
const SHOT_HOST = 'gta6.fbritoferreira.com';
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@75..112,400..800&family=Righteous&family=Yellowtail&display=swap';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest',
  'js/icons.js', 'js/art.js', 'js/d3.js', 'js/app.js', 'js/galera.js', 'js/platina.js', 'js/pwa.js', 'js/conta.js',
  'data/locais.json', 'data/rotulos.json', 'data/ruas.json', 'data/vias.json', 'data/predios.json', 'data/verde.json', 'data/agua.webp', 'neon/index.json',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const shell = await caches.open(VERSION);
    await shell.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })));
    // os níveis de zoom mais afastados já ficam guardados (pouco mais de 1 MB)
    try {
      const idx = await (await shell.match('neon/index.json')).json();
      const tiles = await caches.open(TILES);
      const want = [];
      for (const L of ['0', '1', '2']) for (const [x, y] of (idx.levels[L] || { tiles: [] }).tiles) want.push(`neon/${L}/${x}_${y}.webp`);
      const have = await Promise.all(want.map((u) => tiles.match(u)));
      await tiles.addAll(want.filter((u, k) => !have[k]));
    } catch (e) { /* sem problema: os tiles entram no cache quando forem vistos */ }
    // as fontes do Google também ficam guardadas, para o visual não mudar sem internet
    try {
      const fonts = await caches.open(FONTS);
      const res = await fetch(FONT_CSS, { mode: 'cors' });
      if (res.ok) {
        const css = await res.clone().text();
        await fonts.put(FONT_CSS, res);
        const files = [...new Set(css.match(/https:\/\/fonts\.gstatic\.com\/[^)\s'"]+/g) || [])];
        await Promise.all(files.map(async (u) => { if (!(await fonts.match(u))) await fonts.add(new Request(u, { mode: 'cors' })); }));
      }
    } catch (e) { /* sem internet agora: as fontes entram no cache na próxima vez */ }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keep = new Set([VERSION, TILES, FONTS, SHOTS]);
    for (const k of await caches.keys()) if (k.startsWith('leonida-') && !keep.has(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function cacheFirst(req, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (e) {
    return new Response('', { status: 504, statusText: 'Sem internet' });
  }
}

async function staleWhileRevalidate(event, name, opts) {
  const req = event.request;
  const cache = await caches.open(name);
  const hit = await cache.match(req, opts);
  const net = fetch(req).then((res) => {
    if (res.ok) return cache.put(req, res.clone()).then(() => res);
    return res;
  }).catch(() => null);
  event.waitUntil(net);
  if (hit) return hit;
  const res = await net;
  return res || new Response('Sem internet no momento.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}

async function shotFirst(event) {
  const req = event.request;
  const cache = await caches.open(SHOTS);
  const hit = await cache.match(req);
  if (hit) return hit;
  try {
    const res = await fetch(req);
    if (res.ok && res.type !== 'opaque') {
      const copy = res.clone();
      event.waitUntil((async () => {
        await cache.put(req, copy);
        const keys = await cache.keys();
        if (keys.length > 400) for (const k of keys.slice(0, keys.length - 300)) await cache.delete(k);
      })());
    }
    return res;
  } catch (e) {
    return new Response('', { status: 504, statusText: 'Sem internet' });
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (/\/neon\/\d+\/\d+_\d+\.webp$/.test(url.pathname)) event.respondWith(cacheFirst(req, TILES));
    else if (req.mode === 'navigate') event.respondWith(staleWhileRevalidate(event, VERSION, { ignoreSearch: true }));
    else event.respondWith(staleWhileRevalidate(event, VERSION));
  } else if (url.hostname === SHOT_HOST && url.pathname.startsWith('/screenshots/')) {
    event.respondWith(shotFirst(event));
  } else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(staleWhileRevalidate(event, FONTS));
  }
});

// "Baixar o mapa todo": guarda todos os tiles e avisa o progresso para a página
async function cacheAllTiles(client) {
  const post = (m) => { try { client && client.postMessage(m); } catch (e) { /* aba fechada */ } };
  const shell = await caches.open(VERSION);
  const idxRes = (await shell.match('neon/index.json')) || (await fetch('neon/index.json'));
  const idx = await idxRes.json();
  const urls = [];
  for (const L of Object.keys(idx.levels)) for (const [x, y] of idx.levels[L].tiles) urls.push(`neon/${L}/${x}_${y}.webp`);
  const tiles = await caches.open(TILES);
  const total = urls.length;
  const have = await Promise.all(urls.map((u) => tiles.match(u)));
  const todo = urls.filter((u, k) => !have[k]);
  let done = total - todo.length, failed = 0, next = 0;
  post({ type: 'offline-progress', done, total });
  const worker = async () => {
    while (next < todo.length) {
      const u = todo[next++];
      try {
        const res = await fetch(u);
        if (res.ok) await tiles.put(u, res); else failed++;
      } catch (e) { failed++; }
      done++;
      if (done % 4 === 0 || done === total) post({ type: 'offline-progress', done, total });
    }
  };
  await Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]);
  post(failed ? { type: 'offline-error', failed, total } : { type: 'offline-progress', done: total, total });
}

self.addEventListener('message', (event) => {
  const d = event.data || {};
  if (d.type === 'offline-all') event.waitUntil(cacheAllTiles(event.source));
  if (d.type === 'offline-status') {
    event.waitUntil((async () => {
      const shell = await caches.open(VERSION);
      const res = await shell.match('neon/index.json');
      if (!res) return;
      const idx = await res.json();
      let total = 0;
      for (const L of Object.keys(idx.levels)) total += idx.levels[L].tiles.length;
      const n = (await (await caches.open(TILES)).keys()).length;
      event.source.postMessage({ type: 'offline-status', done: Math.min(n, total), total });
    })());
  }
});
