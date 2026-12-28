const C='dompetku-v20';
const F=['./','index.html','style.css','app.js','pilih.js','warna.js','manifest.webmanifest','icon-192.png','icon-512.png','logo.png','scan.js','fitur.js','voice.js','anggaran.js','periode.js','grafik.js','statistik.js','dompet.js','privasi.js','notif-bank.js','jadwal.js','tagihan.js','peringatan.js','gajian.js','favorit.js','widget.js','keamanan.js','speech-parse.js','logo-white.png','vendor/tesseract.min.js','vendor/worker.min.js','vendor/tesseract-core-lstm.wasm.js','vendor/tesseract-core-simd-lstm.wasm.js','vendor/ind.traineddata','vendor/urbanist.woff2'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('dompetku-')&&x!=C).map(x=>caches.delete(x)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!='GET'||new URL(e.request.url).origin!=location.origin)return;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok){const x=r.clone();caches.open(C).then(c=>c.put(e.request,x))}return r}).catch(()=>caches.match(e.request)))});
