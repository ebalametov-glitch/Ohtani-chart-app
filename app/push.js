/* Notifications: allow them on this device, set reminder options, and hand the plan to the server. */
(function () {
  window.PushCard = function ({ h, btn, field, input, state, save }) {
    const card = h('div', { className: 'card' });
    let info = null, subscription = null, message = '', loaded = false, uploaded = null;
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

    // Reminder times are worked out here and sent only when they change.
    async function upload() {
      if (!served) return;
      const local = new Date(Date.now() - new Date().getTimezoneOffset() * 60000);
      const items = Reminders.plan(state(), Math.floor(local.getTime() / 60000)).slice(0, 200).map(r => {
        const wall = new Date(r.when * 60000);
        return { id: r.id, title: r.title.slice(0, 100), body: r.body.slice(0, 200),
          due: new Date(wall.getTime() + wall.getTimezoneOffset() * 60000).toISOString() };
      });
      const text = JSON.stringify(items);
      if (text === uploaded) return;
      uploaded = text;
      try { await call({ action: 'plan', items }); } catch (e) { uploaded = null; /* tried again after the next sync */ }
    }

    const snooze = (id, title, text) => call({ action: 'snooze', id, title, text });

    function options() {
      const now = Reminders.settings(state());
      const set = change => { state().reminders = { ...Reminders.settings(state()), ...change }; save(); };
      const number = (key, min, max) => input(now[key], { type: 'number', min, max, inputMode: 'numeric',
        onchange: e => set({ [key]: Math.min(max, Math.max(min, Math.round(+e.target.value) || Reminders.DEFAULTS[key])) }) });
      return [
        h('label', { className: 'check' }, h('input', { type: 'checkbox', checked: now.on, onchange: e => set({ on: e.target.checked }) }), 'Reminders on'),
        h('div', { className: 'row' }, field('Minutes before an activity', number('lead', 0, 120)), field('Most per day', number('limit', 2, 30)))
      ];
    }

    function draw() {
      let body;
      if (!served) body = [h('p', { className: 'muted', textContent: 'Notifications work only in the online app.' })];
      else if (!apple) body = [h('p', { className: 'muted', textContent: 'Reminders are sent to your iPhone only. These options apply there.' })];
      else if (!supported) body = [h('p', { textContent: 'On iPhone: open this page in Safari, tap Share, then Add to Home Screen. Open the app from that icon and come back here.' })];
      else if (!info) body = [h('p', { className: 'muted', textContent: message ? '' : 'Loading…' })];
      else if (!subscription) body = [btn('Allow notifications', allow, 'primary')];
      else body = [h('div', { className: 'row' }, btn('Send test notification', test, 'primary'), btn('Check last test', check))];
      card.replaceChildren(h('div', {}, h('strong', { textContent: 'Reminders' })), ...options(), ...body, h('p', { className: 'muted', textContent: message }));
    }

    return {
      upload,
      snooze,
      card: () => {
        draw();
        if (!loaded) {
          loaded = true;
          if (served && supported && apple) load();
        }
        return card;
      }
    };
  };
})();
