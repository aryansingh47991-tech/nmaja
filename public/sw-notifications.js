/* VYBEMATE Service Worker Notification & Offline Fallback Extension */

self.addEventListener('push', function (event) {
  if (!event.data) return;
  var payload = {};
  try {
    payload = event.data.json();
  } catch (e) {
    payload = {
      notification: {
        title: 'VYBEMATE',
        body: event.data.text(),
      },
    };
  }

  var notif = payload.notification || {};
  var data = payload.data || {};
  var title = notif.title || data.title || 'VYBEMATE';
  var body = notif.body || data.body || 'You have a new update.';

  var targetUrl = '/';
  if (data.matchId) {
    targetUrl = '/?matchId=' + encodeURIComponent(data.matchId);
  } else if (data.screen) {
    targetUrl = '/?screen=' + encodeURIComponent(data.screen);
  } else if (data.url) {
    targetUrl = data.url;
  }

  event.waitUntil(
    self.registration.showNotification(title, {
      body: body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: data.tag || 'vybemate-' + (data.matchId || Date.now()),
      renotify: true,
      data: {
        url: targetUrl,
        matchId: data.matchId || '',
        screen: data.screen || '',
      },
    })
  );
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var notifData = (event.notification && event.notification.data) || {};
  var targetUrl = notifData.url || '/';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then(function (clientList) {
        for (var i = 0; i < clientList.length; i++) {
          var client = clientList[i];
          if ('focus' in client) {
            client.focus();
            client.postMessage({
              type: 'VYBEMATE_OPEN_ROUTE',
              matchId: notifData.matchId || '',
              screen: notifData.screen || '',
              url: targetUrl,
            });
            return;
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});
