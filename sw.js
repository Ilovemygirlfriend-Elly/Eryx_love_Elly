// Service worker: makes the site installable and lets it open offline (the page itself is cached).
// Live data (Supabase) is never cached, so photos, letters and answers are always fresh when online.
const V = 'our-world-v3';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-512-maskable.png', './apple-touch-icon.png', './favicon.ico'];
const OFFLINE = '<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Offline</title><body style="font-family:system-ui;background:#fffafd;color:#604b59;display:grid;place-items:center;min-height:100vh;text-align:center;margin:0"><div><div style="font-size:56px">🌙</div><h2>Bạn đang offline</h2><p>Bật mạng lại rồi mở lại trang nha ♡</p></div>';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => Promise.allSettled(CORE.map(u => c.add(u)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  // pages: network first, fall back to the cached copy, then a friendly offline screen
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then(res => { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); return res; })
      .catch(() => caches.match(r).then(m => m || caches.match('./index.html')).then(m => m || new Response(OFFLINE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }))));
    return;
  }
  // same-site files and Google Fonts: cache, refresh in the background
  if (u.origin === location.origin || /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(caches.match(r).then(m => {
      const net = fetch(r).then(res => { if (res && res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); } return res; }).catch(() => m);
      return m || net;
    }));
  }
  // everything else (Supabase, Spotify, images from the database) goes straight to the network
});

// incoming call notifications (sent by the 'ring' Edge Function)
self.addEventListener('push',e=>{
  let d={};try{d=e.data.json()}catch{}
  e.waitUntil(self.registration.showNotification(d.title||'Có cuộc gọi đến 📞',{body:d.body||'Chạm để mở và nghe máy',tag:'lw-call',renotify:true,vibrate:[400,200,400,200,400]}));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>l[0]?l[0].focus():clients.openWindow('./')));
});
