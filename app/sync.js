/* Keeps this device and the server in step. Does nothing when the app is opened without a server. */
(function () {
  const META = 'goal-chart-sync';

  window.Sync = function ({ getState, setState, busy, onStatus }) {
    if (!/^https?:$/.test(location.protocol)) return { soon() {}, now() {} };
    let timer = null, running = false, again = false, enabled = true;

    const readMeta = () => { try { return JSON.parse(localStorage.getItem(META)) || {}; } catch (e) { return {}; } };
    const writeMeta = meta => { try { localStorage.setItem(META, JSON.stringify(meta)); } catch (e) { /* next sync starts fresh */ } };
    const copy = x => JSON.parse(JSON.stringify(x));

    async function call(options) {
      const res = await fetch('api/state', { redirect: 'manual', cache: 'no-store', ...options });
      // An expired sign-in shows up as a redirect or a refusal.
      if (res.type === 'opaqueredirect' || res.status === 401 || res.status === 403) throw new Error('signin');
      if (res.status === 404) throw new Error('none');
      if (!res.ok && res.status !== 409) throw new Error('server');
      return { status: res.status, body: await res.json() };
    }

    async function once() {
      for (let attempt = 0; attempt < 3; attempt++) {
        const remote = (await call()).body;
        const meta = readMeta();
        const sent = copy(getState());
        const merged = remote.data ? Merge.merge(meta.base, sent, remote.data) : sent;
        if (!Logic.validate(merged)) throw new Error('server');
        let version = remote.version;
        if (!remote.data || !Merge.same(merged, remote.data)) {
          const put = await call({ method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ baseVersion: version, data: merged }) });
          if (put.status === 409) continue; // the other device wrote first
          version = put.body.version;
        }
        // Do not swap data under an open form; try again shortly.
        if (busy()) { soon(5000); return; }
        const latest = getState();
        const result = Merge.same(latest, sent) ? merged : Merge.merge(sent, latest, merged);
        writeMeta({ version, base: merged });
        if (!Merge.same(result, latest)) setState(result);
        if (!Merge.same(result, merged)) soon();
        return;
      }
      soon(5000);
    }

    async function now() {
      if (!enabled) return;
      if (running) { again = true; return; }
      if (busy()) return soon(5000);
      running = true;
      try {
        await once();
        onStatus('ok');
      } catch (e) {
        if (e.message === 'none') { enabled = false; onStatus(''); }
        else onStatus(e.message === 'signin' ? 'signin' : navigator.onLine ? 'error' : 'offline');
      }
      running = false;
      if (again) { again = false; soon(); }
    }

    function soon(delay = 1500) { clearTimeout(timer); timer = setTimeout(now, delay); }

    window.addEventListener('online', () => soon(0));
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && soon(0));
    setInterval(now, 60000);
    soon(0);
    return { soon, now };
  };
})();
