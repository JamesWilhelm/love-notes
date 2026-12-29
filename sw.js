// Lets the app open with no signal. Uses the network first so updates arrive right away.
const C='love-notes-2', FILES=['./','index.html','style.css','cats.js','app.js','manifest.webmanifest','icon-192.png','ComicRelief-Regular.ttf','ComicRelief-Bold.ttf'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)).then(()=>skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(clients.claim()));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET' || u.origin!==location.origin) return;
  e.respondWith(fetch(e.request).then(r=>{ if(r.ok){ const k=r.clone(); e.waitUntil(caches.open(C).then(c=>c.put(e.request,k))) } return r })
    .catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||Response.error())));
});
