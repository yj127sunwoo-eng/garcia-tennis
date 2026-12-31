const C='my-tennis-v81';
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(['./','index.html','manifest.json','icon-192.png','icon-512.png','guitar/index.html','guitar/cloud.js'].map(u=>new Request(u,{cache:'no-cache'})))));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('my-tennis')&&k!==C).map(k=>caches.delete(k)))));self.clients.claim()});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;const u=new URL(e.request.url);
/* 악보집(guitar-score)의 로그인·저장·AI·reCAPTCHA 통신은 캐시에 두지 않고 그대로 보낸다 */
if(u.origin!==location.origin&&(/guitar-score|AIzaSyCW1MEV/.test(e.request.url)||u.pathname.startsWith('/recaptcha/')))return;const same=new URL(e.request.url).origin===location.origin;e.respondWith((same?fetch(e.request.url,{cache:'no-cache'}):fetch(e.request)).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request)))});
