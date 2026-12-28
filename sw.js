/* OMR Scanner offline support: the app opens and scans without internet. */
var CACHE='omr-offline-v1';
var CORE=['./','./index.html'];
var LIBS=['https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js','https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'];
self.addEventListener('install',function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){
    return c.addAll(CORE).then(function(){ return Promise.all(LIBS.map(function(u){ return fetch(u,{mode:'cors'}).then(function(r){ if(r.ok) return c.put(u,r); }).catch(function(){}); })); });
  }).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener('activate',function(e){
  e.waitUntil(caches.keys().then(function(ks){ return Promise.all(ks.filter(function(k){ return k!==CACHE; }).map(function(k){ return caches.delete(k); })); }).then(function(){ return self.clients.claim(); }));
});
function timeout(ms){ return new Promise(function(_,rej){ setTimeout(function(){ rej(new Error('timeout')); },ms); }); }
self.addEventListener('fetch',function(e){
  var r=e.request; if(r.method!=='GET') return;
  var u=new URL(r.url);
  /* Firebase / live data: always network, never cached */
  if(/firebaseio\.com|googleapis\.com|firebasestorage/.test(u.hostname)) return;
  /* the app page: fresh copy when online (so updates arrive), saved copy when offline */
  if(r.mode==='navigate'||(u.origin===location.origin&&/\/(index\.html)?$/.test(u.pathname))){
    e.respondWith(Promise.race([fetch(r),timeout(4000)]).then(function(res){
      if(res&&res.ok){ var cp=res.clone(); caches.open(CACHE).then(function(c){ c.put('./index.html',cp); }); }
      return res;
    }).catch(function(){ return caches.match('./index.html').then(function(m){ return m||caches.match('./'); }); }));
    return;
  }
  /* PDF libraries and other files: saved copy first, then network (and save it) */
  if(u.origin===location.origin||/cdnjs\.cloudflare\.com/.test(u.hostname)){
    e.respondWith(caches.match(r.url).then(function(m){
      return m||fetch(r).then(function(res){ if(res&&(res.ok||res.type==='opaque')){ var cp=res.clone(); caches.open(CACHE).then(function(c){ c.put(r.url,cp); }); } return res; });
    }));
  }
});
