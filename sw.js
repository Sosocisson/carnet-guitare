const V='carnet-guitare-v14';
const CORE=['./','index.html','pdfsong.js','ocrsheet.js','pdf.min.js','pdf.worker.min.js','jspdf.umd.min.js','manifest.webmanifest','icon-32.png','icon-64.png','icon-180.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>Promise.all(CORE.map(u=>fetch(new Request(u,{cache:'reload'})).then(r=>r.ok&&c.put(u,r)).catch(()=>{})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
/* Fichiers de l'appli : toujours la version en ligne d'abord (mise à jour immédiate), la copie gardée sert hors connexion.
   Fichiers d'autres sites (lecteur de texte, polices) : copie gardée d'abord. */
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;
  const own=new URL(e.request.url).origin===self.location.origin;
  if(own){e.respondWith(fetch(new Request(e.request,{cache:'no-cache'})).then(res=>{if(res&&res.ok){const cp=res.clone();caches.open(V).then(c=>c.put(e.request,cp))}return res}).catch(()=>caches.match(e.request,{ignoreSearch:true})));return}
  e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request).then(res=>{if(res&&(res.ok||res.type==='opaque')){const cp=res.clone();caches.open(V).then(c=>c.put(e.request,cp))}return res})))});
