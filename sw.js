/* YBA Connect – Chi hội Thủ Đức. Cho phép cài app và nhận thông báo đẩy (tin nhắn, cuộc gọi, thông báo Chi hội). */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(function () {
    return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="font-family:sans-serif;padding:40px;text-align:center"><h2>Không có mạng</h2><p>YBA Connect cần kết nối Internet. Vui lòng thử lại.</p></body>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }));
});
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'YBA Thủ Đức', body: e.data ? e.data.text() : '' }; }
  var call = d.kind === 'call';
  e.waitUntil(self.registration.showNotification(d.title || 'YBA Thủ Đức', {
    body: d.body || '', icon: '/icon-192.png', badge: '/badge-72.png', tag: d.tag || undefined, renotify: true,
    requireInteraction: call, vibrate: call ? [500, 250, 500, 250, 500, 250, 500] : [200, 100, 200],
    data: { url: d.url || '/app/' }
  }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = new URL((e.notification.data && e.notification.data.url) || '/app/', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      var w = list[i];
      if (w.url.indexOf('/app') !== -1 && 'focus' in w) { w.navigate ? w.navigate(url).catch(function () {}) : null; return w.focus(); }
    }
    return self.clients.openWindow(url);
  }));
});
