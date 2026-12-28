const CACHE='bapudham-v13';
const FB='https://www.gstatic.com/firebasejs/10.12.2/firebase-';
const PDF='https://cdnjs.cloudflare.com/ajax/libs/';
const FILES=['./','index.html','admin.html','firebase-config.js','cloud.js','cloud.js?v=13','manifest.json','icon-192.png','icon-512.png',
  FB+'app-compat.js',FB+'auth-compat.js',FB+'firestore-compat.js',
  PDF+'pdf.js/3.11.174/pdf.min.js',PDF+'pdf.js/3.11.174/pdf.worker.min.js',PDF+'pdf-lib/1.17.1/pdf-lib.min.js'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET')return;
  const own=u.origin===location.origin;
  if(!own&&!FILES.includes(u.href))return;
  const net=()=>fetch(e.request,own?{cache:'no-cache'}:undefined).then(r=>{if(r.ok){const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c))}return r});
  // अपनी फ़ाइलें: पहले नेट; लाइब्रेरी: पहले कैश
  e.respondWith(own?net().catch(()=>caches.match(e.request,{ignoreSearch:true})):caches.match(e.request).then(h=>h||net()));
});
