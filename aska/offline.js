const root = new URL('./',self.location);
const cacheName = 'aska-shell-v1:'+root.pathname;
const assetPaths = [
  '','style.css','app.js','captions.js','openai.js','deepseek.js','protocol.js',
  'providers.json','manifest.webmanifest','icon.svg','icon.png','aska-avatar.png','aska-sample.mp3',
].map(path => new URL(path,root).pathname);
const knownAssets = new Set(assetPaths);

self.addEventListener('install',event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(assetPaths.map(path => new Request(new URL(path,root),{cache:'reload',redirect:'error'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method!=='GET' || url.origin!==root.origin || url.search || !knownAssets.has(url.pathname)) return;
  const asset = new URL(url.pathname,root);
  event.respondWith((async () => {
    let response;
    try { response = await fetch(request); }
    catch {
      const cache = await caches.open(cacheName);
      const cached = await cache.match(asset);
      if (!cached) return Response.error();
      if (request.headers.has('Range') && url.pathname.endsWith('.mp3')) {
        const bytes = await cached.arrayBuffer();
        const size = bytes.byteLength;
        const match = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('Range'));
        if (!match || (!match[1] && !match[2])) {
          return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
        }
        const start = match[1] ? Number(match[1]) : Math.max(0,size-Number(match[2]));
        const end = match[1] && match[2] ? Math.min(size-1,Number(match[2])) : size-1;
        if (start>=size || end<start) return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
        return new Response(bytes.slice(start,end+1),{status:206,headers:{
          'Content-Type':'audio/mpeg','Accept-Ranges':'bytes','Content-Range':'bytes '+start+'-'+end+'/'+size,'Content-Length':String(end-start+1),
        }});
      }
      return cached;
    }
    if (response.ok && response.status===200 && !response.redirected && !request.headers.has('Range')) {
      try { await (await caches.open(cacheName)).put(asset,response.clone()); } catch {}
    }
    return response;
  })());
});
