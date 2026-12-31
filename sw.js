// K·CBT 일꾼(서비스 워커) — 잠긴 그림과 소리를 학원생의 휴대전화 안에서만 풀어 준다. 여기에는 열쇠도 자료도 없다.
const CACHE = 'koryo-cbt-v460-lock2'; const BIN = 'klock2-bin'; const SND = 'klock2-snd'; const PAGE = 'klock2-page';
const SCOPE = new URL(self.registration.scope); const BOX = new URL('../kbox2/', SCOPE).href; const BOX0 = new URL('../kbox/', SCOPE).href; const KEY = 'https://kapp-key-948463379267.asia-northeast3.run.app'; const HOME = new URL('./', SCOPE).pathname;
const SHELL = ['./', './manifest.json', './lib/firebase-app-compat.js', './lib/firebase-auth-compat.js', './lib/firebase-firestore-compat.js', './lib/xlsx.full.min.js', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/favicon.png'];
const TYPE = { mp3: 'audio/mpeg', ogg: 'audio/ogg', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml', json: 'application/json; charset=utf-8', txt: 'text/plain; charset=utf-8', pdf: 'application/pdf' };
const utf = (t) => new TextEncoder().encode(t);

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(CACHE); const first = await fetch('./', { cache: 'reload', credentials: 'omit' }); if (!first.ok) throw new Error('문'); await c.put('./', first); // 문을 받지 못하면 옛 일꾼이 계속 맡는다
  await Promise.all(SHELL.slice(1).map((k) => fetch(k, { cache: 'reload' }).then((r) => (r.ok ? c.put(k, r) : 0)).catch(() => 0))); await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim())); // 옛 판이 받아 둔 것은 새 문이 열린 뒤에 지운다(KEYS)

let keys = null; // 문이 넣어 둔 열쇠. 꺼내 볼 수는 없고 푸는 데만 쓸 수 있다
let base = null; const idb = () => base || (base = new Promise((ok) => { const r = indexedDB.open('klock', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onerror = () => { base = null; ok(null); }; r.onsuccess = () => { const d = r.result; d.onversionchange = d.onclose = () => { base = null; }; ok(d); }; }));
const got = new Map(); const many = async (ids) => { const o = {}; const l = ids.filter((i) => { if (got.has(i)) { o[i] = got.get(i); return false; } return true; }); if (!l.length) return o; const d = await idb(); if (!d) return o; return new Promise((ok) => { try { const t = d.transaction('k', 'readonly'); const s = t.objectStore('k'); l.forEach((i) => { const q = s.get('i:' + i); q.onsuccess = () => { if (q.result) { o[i] = q.result; got.set(i, q.result); } }; }); t.oncomplete = t.onerror = t.onabort = () => ok(o); } catch (x) { base = null; ok(o); } }); };
const save = async (l) => { if (got.size > 3000) got.clear(); l.forEach((x) => got.set(x[0], x[1])); const d = await idb(); if (!d) return; await new Promise((ok) => { try { const t = d.transaction('k', 'readwrite'); const s = t.objectStore('k'); l.forEach((x) => s.put(x[1], 'i:' + x[0])); t.oncomplete = t.onerror = t.onabort = () => ok(); } catch (x) { base = null; ok(); } }); };
  function ring(X) { // 열쇠 꾸러미(문과 일꾼이 함께 쓴다). 문제 하나, 교재 한 쪽, 강의 하나마다 열쇠가 따로 있다. 이 휴대전화에 있는 것은 그대로 쓰고, 없는 것만 서버에 묻는다
    var going = {}, S1 = X.subtle, un = function (t) { return Uint8Array.from(atob(t), function (c) { return c.charCodeAt(0); }); };
    function take(l) { return Promise.all(l.map(function (x) { return S1.importKey('raw', un(x[2]), 'AES-GCM', false, ['decrypt']).then(function (k) { return [x[0], { k: k, n: x[1] }]; }); })).then(function (r) { var o = {}; r.forEach(function (x) { o[x[0]] = x[1]; }); return X.save(r).then(function () { return o; }); }); }
    function sell(ids, again) { return X.ticket().then(function (t) { return X.post({ t: t, ids: ids }); }).then(function (r) {
      if (r.s === 200 && r.j && r.j.ok) return take(ids.map(function (i) { return [i, (r.j.n || {})[i] || '', r.j.k[i]]; }));
      if (r.s === 401 && !again && X.renew) return X.renew().then(function () { return sell(ids, true); });
      var e = new Error((r.j && r.j.code) || 'later'); e.code = e.message; e.say = (r.j && r.j.say) || '지금은 열 수 없습니다. 잠시 뒤 다시 눌러 주세요.'; throw e; }, function () { var e = new Error('net'); e.code = 'net'; e.say = '인터넷이 되는지 보고 다시 눌러 주세요.'; throw e; }); }
    function keys(ids, more) { // more: 곧 볼 것(함께 받아 두면 다음 쪽이 바로 열린다). 이것 때문에 늦어지거나 막히지는 않는다
      return X.many(ids.concat(more || [])).then(function (have) {
        var miss = ids.filter(function (i) { return !have[i] && !going[i]; }), wait = ids.filter(function (i) { return !have[i] && going[i]; }).map(function (i) { return going[i]; });
        if (miss.length) { var all = miss.concat((more || []).filter(function (i) { return !have[i] && !going[i]; })), p = sell(all).then(function (r) { return r; }, function (e) { if (e.code === 'day_full' && all.length > miss.length) return sell(miss); throw e; }); all.forEach(function (i) { going[i] = p; }); var done = function () { all.forEach(function (i) { if (going[i] === p) delete going[i]; }); }; p.then(done, done); wait.push(p); }
        return Promise.all(wait).then(function (l) { l.forEach(function (o) { for (var i in o) have[i] = o[i]; }); return have; });
      });
    }
    var SOLD = /^\/kapp27\/(tb\/p\d{3}\.webp|lec27\/[FJS]\d{2}\.json|word27\/words\.json)$/, enc = function (t) { return new TextEncoder().encode(t); };
    function near(p) { var m = /^(\/kapp27\/tb\/p)(\d{3})\.webp$/.exec(p), n = m && +m[2]; return m ? [n + 1, n - 1, n + 2].filter(function (x) { return x >= 1 && x <= 740; }).map(function (x) { return 'f:' + m[1] + ('00' + x).slice(-3) + '.webp'; }) : []; } // 교재는 앞뒤 쪽을 이어서 보시므로 함께 받아 둔다
    function file(p, load) { // 잠긴 파일 하나를 푼다. 강의를 열면 그 강의의 소리와 그림 열쇠가 함께 나온다
      var id = 'f:' + p, sold = SOLD.test(p); return (sold ? keys([id], near(p)) : X.many([id])).then(function (h) { return h[id] || X.many([id]).then(function (x) { return x[id]; }); }).then(function (r) {
        if (!r) { var e = new Error('nokey'); e.code = 'nokey'; throw e; }
        return load(r.n).then(function (b) { return S1.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12), additionalData: enc(r.n) }, r.k, b.slice(12)); }).then(function (z) { var a = new Uint8Array(z), n = ((a[0] << 24) | (a[1] << 16) | (a[2] << 8) | a[3]) >>> 0, v = z.slice(4 + n); return n ? take(JSON.parse(new TextDecoder().decode(a.subarray(4, 4 + n))).map(function (x) { return ['f:' + x[0], x[1], x[2]]; })).then(function () { return v; }) : v; });
      });
    }
    return { keys: keys, take: take, file: file };
  }
const page = async () => { const l = await self.clients.matchAll({ type: 'window' }); return l.find((c) => c.focused) || l[0] || null; };
const ticket = async () => { const t = await rec('tk'); if (t) return t; await renew(); return rec('tk'); };
async function renew() { const c = await page(); if (!c) throw new Error('page'); const y = await new Promise((ok) => { const m = new MessageChannel(); m.port1.onmessage = (e) => ok(e.data); setTimeout(() => ok(0), 9000); c.postMessage({ t: 'RENEW' }, [m.port2]); }); if (!y) throw new Error('renew'); } // 표는 화면(문)이 새로 받아 준다
const R = ring({ subtle: crypto.subtle, many, save, ticket, renew, post: async (b) => { const r = await fetch(KEY + '/keys', { method: 'POST', cache: 'no-store', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }); return { s: r.status, j: await r.json().catch(() => ({})) }; } });
const load = () => keys || (keys = rec('files').then((k) => { if (!k) keys = null; return k; }));
const pathOf = (u) => { let p; try { p = decodeURIComponent(u.pathname); } catch (x) { return ''; } if (/^\/kapp27\/.+\.\w+$/.test(p)) return p; return p.startsWith(HOME) && /^(exam_images|gloss_img|orientation)\/.+\.\w+$/.test(p.slice(HOME.length)) ? p : ''; };
const nameOf = async (k, p) => Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', k.nk, utf(p))), (x) => x.toString(16).padStart(2, '0')).join('').slice(0, 40);

const hot = new Map(); let hotSize = 0; // 방금 푼 것 몇 개(소리는 앞뒤로 옮길 때마다 다시 부른다)
function keep(n, b) { hot.set(n, b); hotSize += b.byteLength; for (const [q, v] of hot) { if (hotSize < 12e6 || q === n) break; hot.delete(q); hotSize -= v.byteLength; } }
const shelf = (p) => (/\.(mp3|ogg)$/i.test(p) ? [SND, 8] : p.startsWith('/kapp27/tb/') ? [PAGE, 40] : [BIN, 0]); // 소리는 요즘 들은 여덟 개, 교재 쪽은 마흔 쪽만 둔다(휴대전화 자리를 아끼려고)
const bytes = (p, box) => async (n) => { // 잠긴 알맹이: 받아 둔 것이 있으면 그것을, 없으면 받아서 둔다
  const u = box + n.slice(0, 2) + '/' + n; const [cb, max] = shelf(p); const c = await caches.open(cb).catch(() => null); let r = c && await c.match(u);
  if (!r) { r = await fetch(u); if (!r.ok) { const e = new Error(String(r.status)); e.code = r.status === 404 ? 'gone' : 'net'; throw e; } if (c) { const w = r.clone(); c.put(u, w).then(async () => { if (max) { const l = await c.keys(); for (const q of l.slice(0, Math.max(0, l.length - max))) await c.delete(q); } }).catch(() => 0); } }
  return new Uint8Array(await r.arrayBuffer());
};
const drop = async (p, n, box) => { const c = await caches.open(shelf(p)[0]).catch(() => null); if (c) await c.delete(box + n.slice(0, 2) + '/' + n); };
async function open(p) {
  const k = await load(); if (!k) return null; if (hot.has(p)) return hot.get(p); let o;
  if (k.ak) { const n = await nameOf(k, p); const b = await bytes(p, BOX0)(n); try { o = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12), additionalData: utf(n) }, k.ak, b.slice(12)); } catch (x) { await drop(p, n, BOX0); throw x; } } // 앞 판(att26)이 아직 켜져 있을 때
  else { let name = ''; const get = (n) => { name = n; return bytes(p, BOX)(n); }; try { o = await R.file(p, get); } catch (x) { if (x.code === 'nokey') return undefined; if (name && x.name === 'OperationError') await drop(p, name, BOX); throw x; } }
  keep(p, o); return o;
}
function part(b, type, range) { // 소리는 아이폰이 조각으로 달라고 한다
  const h = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' }; const m = /^bytes=(\d*)-(\d*)$/.exec(range || ''); const all = b.byteLength; if (!m || (!m[1] && !m[2])) return new Response(b, { status: 200, headers: { ...h, 'Content-Length': String(all) } });
  let a = m[1] ? Number(m[1]) : Math.max(0, all - Number(m[2])); let z = m[1] && m[2] ? Math.min(Number(m[2]), all - 1) : all - 1; if (a >= all || a > z) return new Response('', { status: 416, headers: { 'Content-Range': `bytes */${all}` } });
  return new Response(b.slice(a, z + 1), { status: 206, headers: { ...h, 'Content-Range': `bytes ${a}-${z}/${all}`, 'Content-Length': String(z - a + 1) } });
}
async function locked(p, req) {
  try { const b = await open(p); if (b) return part(b, TYPE[p.split('.').pop().toLowerCase()] || 'application/octet-stream', req.headers.get('range')); if (b === undefined) return new Response('', { status: 404 }); } catch (x) { if (x.say && x.code !== 'net') { const c = await page(); if (c) c.postMessage({ t: 'SAY', say: x.say }); } if (x.code) return x.code === 'gone' ? new Response('', { status: 404 }) : Response.error(); }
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
  if (d && d.t === 'KEYS') { keys = null; got.clear(); e.waitUntil((async () => { if (!(await load())) return; for (const k of await caches.keys()) if ((/^(koryo-cbt-|koryo-sectest-)/.test(k) && k !== CACHE) || (/^klock-(bin|snd|page)$/.test(k) && !(await load()).ak)) await caches.delete(k); })()); return; } // 새 문이 열렸다: 옛 판이 남긴 풀린 자료를 휴대전화에서 지운다
  if (d === 'CLEAR_CACHE') { e.waitUntil(Promise.all([BIN, SND, PAGE].map((x) => caches.delete(x))).then(() => back({ type: 'CLEARED', ok: true }))); return; }
  if (d !== 'CACHE_NOW') return;
  e.waitUntil((async () => { // 인터넷 없이 쓰기: 그림을 잠긴 채로 받아 둔다
    let l = []; try { l = (await (await fetch(BOX + 'off.json', { cache: 'no-cache' })).json()).n; } catch (x) { back({ type: 'CACHED', ok: false, done: 0, total: 1, failed: 1 }); return; } const c = await caches.open(BIN); let done = 0; let failed = 0;
    const one = async (n) => { const u = BOX + n.slice(0, 2) + '/' + n; try { if (!(await c.match(u))) { const r = await fetch(u); if (!r.ok) throw new Error('x'); await c.put(u, r); } } catch (x) { failed++; } if (++done % 20 === 0) back({ type: 'CACHE_PROGRESS', done, total: l.length, failed }); }; const w = l.slice(); await Promise.all(Array.from({ length: 6 }, async () => { while (w.length) await one(w.shift()); }));
    back({ type: 'CACHED', ok: failed === 0, done, total: l.length, failed });
  })());
});
