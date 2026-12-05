/* oxford100 service worker · OFFLINE_SW_V1
   - 预缓存新版单词小程序（index.html、manifest、Jessica 发音包 jessica_audio.js + 第1周 jessica_w1.js；图标已内嵌为 data URI）
   - index.html：网络优先（3 秒超时），超时先用缓存、后台继续下载新版并提示刷新
   - 有道单词发音：第一次播放时顺手缓存（最多 300 个），之后离线也能播
   - legacy.html 及其资源不拦截，照常走网络 */
const VERSION = "redwhite-dec05-offline-spell3";   // TOUHOU_SPELLCARD_V2 + SCROLL_PIN_V1
const CORE = "oxford100-core-" + VERSION;
const LISTEN = "oxford100-listening-audio-v1";
const AUDIO = "oxford100-yd-audio-v1";   // 发音缓存跨版本保留
const MAX_AUDIO = 300;
const PRECACHE = ["./grammar-reader.css?v=dec04-layout", "./icons/study-red-180.png", "./icons/study-red-192.png", "./icons/study-red-512.png", "./index.html", "./manifest.json", "./jessica_audio.js?v=1", "./jessica_w1.js?v=1", "./assets/qchars_hd/reimu.webp", "./listen/courses.js?v=2", "./listen/rei.webp", "./listening.html", "./listen-starter.html", "./listen/course.css", "./listen/course.js"];
const BASE = new URL("./", self.location).pathname;           // "/oxford100/"
const INDEX_PATHS = [BASE, BASE + "index.html"];

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const core = await caches.open(CORE);
    await core.addAll(PRECACHE.map(u => new Request(new URL(u, self.location), { cache: "reload" })));
    const listening = await caches.open(LISTEN);
    for (let i = 1; i <= 8; i++) {
      const url = new URL("./listen/audio-" + i + ".json", self.location);
      if (await listening.match(url.href)) continue;
      const response = await fetch(url.href, { cache: "reload" });
      if (!response.ok) throw new Error("Listening audio " + response.status);
      await listening.put(url.href, response);
    }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("oxford100-core-") && k !== CORE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function timeout(ms) { return new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms)); }

async function notifyClients(msg) { try { const cs = await self.clients.matchAll({ type: "window" }); cs.forEach(c => c.postMessage(msg)); } catch (e) {} }

// AUDIT_FIX_V1 M4：网络 3 秒没回来就先用缓存打开，但后台继续下载；下到新版就存进缓存并提示页面刷新
async function indexNetworkFirst(e) {
  const req = e.request;
  const c = await caches.open(CORE);
  let timedOut = false;
  const net = fetch(req, { cache: "no-store" }).then(async r => {
    if (!r || !r.ok) throw new Error("bad " + (r && r.status));
    if (timedOut) {
      const old = await c.match("./index.html");
      const nt = await r.clone().text();
      const ot = old ? await old.text() : "";
      await c.put("./index.html", r.clone());
      if (old && nt !== ot) notifyClients({ type: "indexUpdated" });
    } else {
      c.put("./index.html", r.clone()).catch(() => {});
    }
    return r;
  });
  try {
    return await Promise.race([net, timeout(3000)]);
  } catch (err) {
    timedOut = true;
    e.waitUntil(net.catch(() => {}));
    const hit = await c.match("./index.html");
    if (hit) return hit;
    try { return await net; } catch (e2) {}
    return new Response("<meta charset=utf-8><p style='font:16px sans-serif;padding:20px'>当前离线，且这台设备还没有缓存过单词小程序。联网打开一次后就能离线使用。</p>", { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
}

async function cacheFirst(req) {
  const c = await caches.open(CORE);
  const hit = await c.match(req, { ignoreSearch: true });
  if (hit) {
    // 小文件后台更新（manifest / 图标）；版本化的发音包不需要
    if (!/jessica_(audio|w1)/.test(req.url)) fetch(req).then(r => { if (r.ok) c.put(req, r); }).catch(() => {});
    return hit;
  }
  const r = await fetch(req);
  if (r.ok) c.put(req, r.clone()).catch(() => {});
  return r;
}

async function listeningAudio(req) {
  const key = new URL(req.url);
  key.search = "";
  const cache = await caches.open(LISTEN);
  const saved = await cache.match(key.href);
  if (saved) return saved;
  const response = await fetch(req);
  if (response.ok) await cache.put(key.href, response.clone());
  return response;
}

async function studyPage(req) {
  const key = new URL(req.url);
  key.search = "";
  const cache = await caches.open(CORE);
  try {
    const response = await fetch(req);
    if (response.ok) {
      await cache.put(key.href, response.clone());
      return response;
    }
    return (await cache.match(key.href)) || response;
  } catch (error) {
    return (await cache.match(key.href)) || Response.error();
  }
}

async function trimAudio(c) {
  try { const ks = await c.keys(); for (let i = 0; i < ks.length - MAX_AUDIO; i++) await c.delete(ks[i]); } catch (e) {}
}
function audioKey(url) { const u = new URL(url); return "https://dict.youdao.com/dictvoice?type=" + (u.searchParams.get("type") || "2") + "&audio=" + encodeURIComponent((u.searchParams.get("audio") || "").toLowerCase()); }

async function youdao(e) {
  const req = e.request;
  const key = audioKey(req.url);
  const c = await caches.open(AUDIO);
  const hit = await c.match(key);
  // AUDIT_FIX_V1 M5：缓存优先——听过的词联网时也直接用本地，不再等网络；超时 3 秒（比页面的 4.5 秒短，页面能及时改用系统朗读）
  if (hit) return hit;
  try {
    const r = await Promise.race([fetch(req), timeout(3000)]);
    if (!hit && (r.ok || r.type === "opaque") && r.status !== 206) {
      // 完整响应才缓存；音频元素若发了 Range 请求，另外完整取一次
      if (!req.headers.get("range")) { e.waitUntil(c.put(key, r.clone()).then(() => trimAudio(c)).catch(() => {})); }
      else e.waitUntil(fetch(key, { mode: "no-cors" }).then(x => c.put(key, x)).then(() => trimAudio(c)).catch(() => {}));
    } else if (!hit) {
      e.waitUntil(fetch(key, { mode: "no-cors" }).then(x => c.put(key, x)).then(() => trimAudio(c)).catch(() => {}));
    }
    return r;
  } catch (err) {
    if (hit) return hit;
    return Response.error();
  }
}

self.addEventListener("message", e => {
  if (e.data && e.data.type === "cacheAudio" && e.data.url) {
    const key = audioKey(e.data.url);
    e.waitUntil(caches.open(AUDIO).then(c => c.match(key).then(h => h || fetch(key, { mode: "no-cors" }).then(x => c.put(key, x)).then(() => trimAudio(c)))).catch(() => {}));
  }
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.hostname === "dict.youdao.com" && url.pathname === "/dictvoice") { e.respondWith(youdao(e)); return; }
  if (url.origin !== self.location.origin || !url.pathname.startsWith(BASE)) return;
  const rel = url.pathname.slice(BASE.length);
  if (req.mode === "navigate" || INDEX_PATHS.includes(url.pathname)) {
    if (INDEX_PATHS.includes(url.pathname)) e.respondWith(indexNetworkFirst(e));
    else if (["listening.html", "listen-starter.html"].includes(rel)) e.respondWith(studyPage(req));
    return; // legacy.html 等其他页面：不拦截
  }
  if (/^listen\/audio-[1-8]\.json$/.test(rel)) { e.respondWith(listeningAudio(req)); return; }
  if (["listen/courses.js", "listen/course.js", "listen/course.css", "listen/rei.webp", "grammar-reader.css", "manifest.json","icons/study-red-180.png", "icons/study-red-192.png", "icons/study-red-512.png",  "jessica_audio.js", "jessica_w1.js", "assets/qchars_hd/reimu.webp"].includes(rel)) { e.respondWith(cacheFirst(req)); return; }
  // 其他（legacy 的 audio_modules_*.js、assets/ 等）：不拦截
});

