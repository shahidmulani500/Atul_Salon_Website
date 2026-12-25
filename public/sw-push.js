/* Service Worker notification & quick-action click handler for Atul Salon Admin Mobile Alerts */
self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var data = event.notification && event.notification.data ? event.notification.data : {};
  var action = event.action || 'open';
  var targetUrl = data.url || '/admin';

  event.waitUntil(
    self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(function (clientList) {
      for (var i = 0; i < clientList.length; i++) {
        var client = clientList[i];
        if ('focus' in client) {
          client.focus();
          client.postMessage({
            type: 'ATUL_SALON_NOTIFICATION_ACTION',
            action: action,
            bookingId: data.bookingId || null,
          });
          return client;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
