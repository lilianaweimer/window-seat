/* Window Seat service worker.
   Saves the launcher and every game listed in games.json so the whole site plays with no connection.
   Adding a game never needs a change here: the list comes from games.json,
   which is generated from each games/<slug>/game.json by tools/build-games.mjs. */
const CACHE = 'window-seat-v1';
const SCOPE = self.registration.scope;
const SHELL = [
  './', 'games.json', 'manifest.webmanifest',
  'favicon.svg', 'favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png',
  'fonts/fonts.css', 'fonts/chakra-petch-500.woff2', 'fonts/chakra-petch-700.woff2', 'fonts/rubik.woff2'
];
const SYNC_LANES = 6;
const abs = path => new URL(path, SCOPE).href;
const stamp = res => res ? (res.headers.get('etag') || res.headers.get('last-modified') || res.headers.get('content-length')) : null;

async function tell(msg) {
  const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  pages.forEach(page => page.postMessage(msg));
}

/* Responses that followed a redirect can't answer a page navigation, so store a plain copy. */
async function plain(res) {
  if (!res.redirected) return res;
  return new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: res.headers });
}

async function readGames(cache) {
  let res = null;
  try { res = await fetch(abs('games.json'), { cache: 'no-cache' }); } catch (e) {}
  if (!res || !res.ok) res = await cache.match(abs('games.json'));
  /* If no copy is saved yet, keep this one, so the list can't go missing when the later fetch of it fails. */
  else if (!(await cache.match(abs('games.json')))) await cache.put(abs('games.json'), res.clone());
  if (!res) return [];
  try { return (await res.json()).games || []; } catch (e) { return []; }
}

/* Fetch a fresh copy of everything and store it. Reports progress to any open page. */
let running = null;
function sync() {
  if (!running) running = doSync().finally(() => { running = null; });
  return running;
}
async function doSync() {
  const cache = await caches.open(CACHE);
  const games = await readGames(cache);
  const shell = SHELL.map(abs);
  const urls = [...new Set([
    ...shell,
    ...games.flatMap(g => [`games/${g.slug}/`, ...(g.files || []).map(f => `games/${g.slug}/${f}`)]).map(abs)
  ])];
  const failed = [], changed = [];
  let done = 0;
  const check = async url => {
    try {
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) throw new Error(res.status);
      const before = await cache.match(url);
      /* A file whose ETag matches the saved copy is not written again, so a repeat visit does almost no storage work. */
      const tag = res.headers.get('etag');
      const same = before && tag && before.headers.get('etag') === tag;
      if (before && stamp(before) !== stamp(res)) changed.push(url);
      if (same) { if (res.body) res.body.cancel().catch(() => {}); }
      else await cache.put(url, await plain(res));
    } catch (e) { failed.push(url); }
    tell({ type: 'sync-progress', done: ++done, total: urls.length });
  };
  /* A few files at a time. Fetching everything at once competes with the page for the phone's attention while it scrolls. */
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(SYNC_LANES, urls.length) }, async () => {
    while (next < urls.length) await check(urls[next++]);
  }));
  const result = { type: 'sync-done', total: urls.length, failed, changed, shellChanged: changed.includes(abs('./')), listChanged: changed.includes(abs('games.json')) };
  await tell(result);
  return { ...result, shellFailed: failed.some(u => shell.includes(u)) };
}

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(sync().then(async result => {
    /* A first install with a broken launcher should fail and retry later; a missing game should not block the rest. */
    if (!result.shellFailed) return;
    const cache = await caches.open(CACHE);
    if (!(await cache.match(abs('./'))) || !(await cache.match(abs('games.json')))) throw new Error('launcher not saved');
  }));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith('window-seat-') && name !== CACHE) await caches.delete(name);
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'sync') event.waitUntil(sync());
});

const OFFLINE_PAGE = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Not saved yet</title>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0c1330;color:#eef1ff;font:16px system-ui,sans-serif;text-align:center">
<div style="padding:24px"><p>This page wasn't saved before you went offline.</p><p><a style="color:#f2a56b" href="${SCOPE}">Back to the games</a></p></div>`;

async function refresh(cache, key) {
  try {
    const res = await fetch(key, { cache: 'no-cache' });
    if (res.ok) await cache.put(key, await plain(res));
  } catch (e) {}
}

async function respond(event, url) {
  const cache = await caches.open(CACHE);
  const navigating = event.request.mode === 'navigate';
  const key = url.origin + url.pathname.replace(/\/index\.html$/, '/');
  const saved = await cache.match(key);
  if (saved) {
    /* Saved copy first, so play starts instantly and never waits on a dead connection. Pages also refresh quietly for next time. */
    if (navigating) event.waitUntil(refresh(cache, key));
    return saved;
  }
  if (navigating && !key.endsWith('/') && await cache.match(key + '/')) return Response.redirect(key + '/' + url.search, 302);
  try {
    const res = await fetch(event.request);
    if (res.ok && res.type === 'basic' && !event.request.headers.has('range')) event.waitUntil(cache.put(key, await plain(res.clone())));
    return res;
  } catch (e) {
    if (navigating) return new Response(OFFLINE_PAGE, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    throw e;
  }
}

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (!url.href.startsWith(SCOPE)) return;
  event.respondWith(respond(event, url));
});
