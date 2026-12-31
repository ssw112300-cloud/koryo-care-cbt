// K·CBT 일꾼(서비스 워커) — 잠긴 그림과 소리를 학원생의 휴대전화 안에서만 풀어 준다. 여기에는 열쇠도 자료도 없다.
const CACHE = 'koryo-cbt-v459-lock1'; const BIN = 'klock-bin'; const SND = 'klock-snd'; const PAGE = 'klock-page';
const SCOPE = new URL(self.registration.scope); const BOX = new URL('../kbox/', SCOPE).href; const HOME = new URL('./', SCOPE).pathname;
const SHELL = ['./', './manifest.json', './lib/firebase-app-compat.js', './lib/firebase-auth-compat.js', './lib/firebase-firestore-compat.js', './lib/xlsx.full.min.js', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/favicon.png'];
const TYPE = { mp3: 'audio/mpeg', ogg: 'audio/ogg', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml', json: 'application/json; charset=utf-8', txt: 'text/plain; charset=utf-8', pdf: 'application/pdf' };
const utf = (t) => new TextEncoder().encode(t);

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(CACHE); const first = await fetch('./', { cache: 'reload', credentials: 'omit' }); if (!first.ok) throw new Error('문'); await c.put('./', first); // 문을 받지 못하면 옛 일꾼이 계속 맡는다
  await Promise.all(SHELL.slice(1).map((k) => fetch(k, { cache: 'reload' }).then((r) => (r.ok ? c.put(k, r) : 0)).catch(() => 0))); await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim())); // 옛 판이 받아 둔 것은 새 문이 열린 뒤에 지운다(KEYS)

let keys = null; // 문이 넣어 둔 열쇠. 꺼내 볼 수는 없고 푸는 데만 쓸 수 있다
const load = () => keys || (keys = rec('files').then((k) => { if (!k) keys = null; return k; }));
const pathOf = (u) => { let p; try { p = decodeURIComponent(u.pathname); } catch (x) { return ''; } if (/^\/kapp27\/.+\.\w+$/.test(p)) return p; return p.startsWith(HOME) && /^(exam_images|gloss_img|orientation)\/.+\.\w+$/.test(p.slice(HOME.length)) ? p : ''; };
const nameOf = async (k, p) => Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', k.nk, utf(p))), (x) => x.toString(16).padStart(2, '0')).join('').slice(0, 40);

const hot = new Map(); let hotSize = 0; // 방금 푼 것 몇 개(소리는 앞뒤로 옮길 때마다 다시 부른다)
function keep(n, b) { hot.set(n, b); hotSize += b.byteLength; for (const [q, v] of hot) { if (hotSize < 12e6 || q === n) break; hot.delete(q); hotSize -= v.byteLength; } }
async function open(p) {
  const k = await load(); if (!k) return null; const n = await nameOf(k, p); if (hot.has(n)) return hot.get(n); const u = BOX + n.slice(0, 2) + '/' + n; const [box, max] = /\.(mp3|ogg)$/i.test(p) ? [SND, 8] : p.startsWith('/kapp27/tb/') ? [PAGE, 40] : [BIN, 0]; // 소리는 요즘 들은 여덟 개, 교재 쪽은 마흔 쪽만 둔다(휴대전화 자리를 아끼려고)
  const c = await caches.open(box).catch(() => null); let r = c && await c.match(u);
  if (!r) { r = await fetch(u); if (!r.ok) return r.status === 404 ? undefined : null; if (c) { const w = r.clone(); c.put(u, w).then(async () => { if (max) { const l = await c.keys(); for (const q of l.slice(0, Math.max(0, l.length - max))) await c.delete(q); } }).catch(() => 0); } }
  const b = new Uint8Array(await r.arrayBuffer()); let o; try { o = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12), additionalData: utf(n) }, k.ak, b.slice(12)); } catch (x) { if (c) await c.delete(u); throw x; } keep(n, o); return o;
}
function part(b, type, range) { // 소리는 아이폰이 조각으로 달라고 한다
  const h = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' }; const m = /^bytes=(\d*)-(\d*)$/.exec(range || ''); const all = b.byteLength; if (!m || (!m[1] && !m[2])) return new Response(b, { status: 200, headers: { ...h, 'Content-Length': String(all) } });
  let a = m[1] ? Number(m[1]) : Math.max(0, all - Number(m[2])); let z = m[1] && m[2] ? Math.min(Number(m[2]), all - 1) : all - 1; if (a >= all || a > z) return new Response('', { status: 416, headers: { 'Content-Range': `bytes */${all}` } });
  return new Response(b.slice(a, z + 1), { status: 206, headers: { ...h, 'Content-Range': `bytes ${a}-${z}/${all}`, 'Content-Length': String(z - a + 1) } });
}
async function locked(p, req) {
  try { const b = await open(p); if (b) return part(b, TYPE[p.split('.').pop().toLowerCase()] || 'application/octet-stream', req.headers.get('range')); if (b === undefined) return new Response('', { status: 404 }); } catch (x) { /* 아래로 */ }
  return (await caches.match(req, { ignoreSearch: true })) || fetch(req).catch(() => Response.error()); // 아직 열쇠가 없는 옛 화면: 받아 둔 것을 그대로 준다
}
async function door(e) { // 받아 둔 문을 바로 연다(문에는 자료가 없다). 새 문은 뒤에서 받아 다음에 쓴다
  const c = await caches.open(CACHE); const h = await c.match('./'); const net = fetch('./', { cache: 'no-cache', credentials: 'omit' }).then(async (r) => { if (r.ok) await c.put('./', r.clone()).catch(() => 0); return r; }); if (!h) return net; e.waitUntil(net.catch(() => 0)); return h;
}
let pre = null; // 문이 뜨는 동안 앱을 미리 푼다(열쇠는 이 휴대전화의 보관함에 있는 것)
const rec = (k) => new Promise((ok) => { const r = indexedDB.open('klock', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onerror = () => ok(null); r.onsuccess = () => { const d = r.result; try { const q = d.transaction('k', 'readonly').objectStore('k').get(k); q.onsuccess = () => { d.close(); ok(q.result || null); }; q.onerror = () => { d.close(); ok(null); }; } catch (x) { d.close(); ok(null); } }; });
function ready() {
  if (typeof DecompressionStream === 'undefined') return; const me = pre = { p: null };
  me.p = (async () => { const h = await rec('now'); if (!h || !h.k) return null; const r = await (await caches.open('klock-pack')).match(BOX + h.n.f); if (!r) return null; const b = new Uint8Array(await r.arrayBuffer()); const z = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12), additionalData: utf(h.n.kid) }, h.k, b.slice(12)); return { kid: h.n.kid, b: await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() }; })().catch(() => null);
  setTimeout(() => { if (pre === me) pre = null; }, 12000);
}
self.addEventListener('fetch', (e) => {
  const q = e.request; if (q.method !== 'GET') return; const u = new URL(q.url); if (u.origin !== SCOPE.origin) return;
  if (u.pathname === HOME || u.pathname === HOME + 'index.html') { if (q.mode === 'navigate') ready(); e.respondWith(door(e)); return; }
  const p = pathOf(u); if (p) { e.respondWith(locked(p, q)); return; }
  if (u.pathname.startsWith(HOME + 'lib/') || u.pathname.startsWith(HOME + 'icons/')) e.respondWith((async () => { const c = await caches.open(CACHE); const h = await c.match(q, { ignoreSearch: true }); if (h) return h; const r = await fetch(q); if (r.ok) c.put(q, r.clone()).catch(() => 0); return r; })());
});
self.addEventListener('message', (e) => {
  const d = e.data; const back = (o) => { if (e.source) e.source.postMessage(o); };
  if (d && d.t === 'VER') { if (e.ports[0]) e.ports[0].postMessage({ lock: true, ver: CACHE }); return; }
  if (d && d.t === 'OPEN') { const o = e.ports[0]; const x = pre; pre = null; if (!o) return; if (!x) { o.postMessage({}); return; } e.waitUntil(x.p.then((v) => { if (v && v.kid === d.kid) o.postMessage({ b: v.b }, [v.b]); else o.postMessage({}); })); return; }
  if (d && d.t === 'KEYS') { keys = null; e.waitUntil((async () => { if (!(await load())) return; for (const k of await caches.keys()) if (/^(koryo-cbt-|koryo-sectest-)/.test(k) && k !== CACHE) await caches.delete(k); })()); return; } // 새 문이 열렸다: 옛 판이 남긴 풀린 자료를 휴대전화에서 지운다
  if (d === 'CLEAR_CACHE') { e.waitUntil(Promise.all([BIN, SND, PAGE].map((x) => caches.delete(x))).then(() => back({ type: 'CLEARED', ok: true }))); return; }
  if (d !== 'CACHE_NOW') return;
  e.waitUntil((async () => { // 인터넷 없이 쓰기: 그림을 잠긴 채로 받아 둔다
    let l = []; try { l = (await (await fetch(BOX + 'off.json', { cache: 'no-cache' })).json()).n; } catch (x) { back({ type: 'CACHED', ok: false, done: 0, total: 1, failed: 1 }); return; } const c = await caches.open(BIN); let done = 0; let failed = 0;
    const one = async (n) => { const u = BOX + n.slice(0, 2) + '/' + n; try { if (!(await c.match(u))) { const r = await fetch(u); if (!r.ok) throw new Error('x'); await c.put(u, r); } } catch (x) { failed++; } if (++done % 20 === 0) back({ type: 'CACHE_PROGRESS', done, total: l.length, failed }); }; const w = l.slice(); await Promise.all(Array.from({ length: 6 }, async () => { while (w.length) await one(w.shift()); }));
    back({ type: 'CACHED', ok: failed === 0, done, total: l.length, failed });
  })());
});
