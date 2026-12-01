/* The notifications card: allow them on this device and send a test. */
(function () {
  window.PushCard = function ({ h, btn }) {
    const card = h('div', { className: 'card' });
    let info = null, subscription = null, message = '', loaded = false;
    const served = /^https?:$/.test(location.protocol);
    const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    const apple = /iPhone|iPad/.test(navigator.userAgent);

    const key = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    async function call(body) {
      const res = await fetch('api/push', { redirect: 'manual', cache: 'no-store',
        ...(body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) });
      if (!res.ok) throw new Error('The server did not answer. Check that you are signed in and online.');
      return res.json();
    }

    async function load() {
      try {
        info = await call();
        const registration = await navigator.serviceWorker.register('sw.js');
        subscription = Notification.permission === 'granted' ? await registration.pushManager.getSubscription() : null;
        // Register again each time, in case the server forgot this device.
        if (subscription) await call({ action: 'subscribe', subscription: subscription.toJSON() });
      } catch (e) {
        message = e.message;
      }
      draw();
    }

    async function run(task) {
      message = 'Working…';
      draw();
      try { message = await task(); } catch (e) { message = e.message; }
      draw();
    }

    // Permission is asked first, straight from the tap, as iPhone requires.
    const allow = () => run(async () => {
      if (await Notification.requestPermission() !== 'granted') return 'Notifications are blocked. Allow them for Goal Chart in the device settings.';
      await navigator.serviceWorker.register('sw.js');
      const registration = await navigator.serviceWorker.ready;
      const next = await registration.pushManager.getSubscription() ||
        await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key(info.publicKey) });
      await call({ action: 'subscribe', subscription: next.toJSON() });
      subscription = next;
      return 'Allowed on this device.';
    });

    const test = () => run(async () => {
      await call({ action: 'test', endpoint: subscription.endpoint });
      return 'Test queued. It should arrive within 1–2 minutes. You can lock the phone.';
    });

    const check = () => run(async () => {
      info = await call();
      const t = info.test;
      if (!t) return 'No test yet.';
      if (!t.sent) return 'Still waiting for the timer.';
      if (!t.status) return 'The timer started but did not finish.';
      return /^2/.test(t.status) ? 'Sent to the push service at ' + new Date(t.sent).toLocaleTimeString('en-GB') + '.' : 'Sending failed: ' + t.status;
    });

    function draw() {
      let body;
      if (!served) body = [h('p', { className: 'muted', textContent: 'Notifications work only in the online app.' })];
      else if (!supported) body = [h('p', { textContent: apple ? 'On iPhone: open this page in Safari, tap Share, then Add to Home Screen. Open the app from that icon and come back here.' : 'This browser does not support notifications.' })];
      else if (!info) body = [h('p', { className: 'muted', textContent: message ? '' : 'Loading…' })];
      else if (!subscription) body = [btn('Allow notifications', allow, 'primary')];
      else body = [h('div', { className: 'row' }, btn('Send test notification', test, 'primary'), btn('Check last test', check))];
      card.replaceChildren(h('strong', { textContent: 'Notifications (test)' }), ...body, h('p', { className: 'muted', textContent: message }));
    }

    return () => {
      if (!loaded) {
        loaded = true;
        draw();
        if (served && supported) load();
      }
      return card;
    };
  };
})();
