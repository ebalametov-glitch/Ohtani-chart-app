/* Advice tab: Claude's suggestions, to accept, edit or reject. Nothing here changes goals or actions. */
(function () {
  window.AdviceScreen = function ({ h, btn, field, open, close, render }) {
    let items = null, error = '', loading = false;
    const when = iso => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

    async function call(body) {
      const res = await fetch('api/suggestions', { redirect: 'manual', cache: 'no-store',
        ...(body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) });
      if (!res.ok) throw new Error('Could not reach the server. Check that you are signed in and online.');
      return res.json();
    }
    async function load() {
      loading = true;
      try { items = (await call()).items; error = ''; } catch (e) { error = e.message; }
      loading = false;
      render();
    }
    async function decide(item, status, note, body) {
      try { await call({ action: 'decide', id: item.id, status, note: note || '', body: body || '' }); close(); load(); }
      catch (e) { error = e.message; close(); render(); }
    }
    function edit(item) {
      const box = h('textarea', { value: item.body, style: 'height:140px' });
      const note = h('input', { placeholder: 'Optional note' });
      open('Edit, then accept', field('Suggestion', box), field('Note', note),
        btn('Accept edited', () => decide(item, 'accepted', note.value.trim(), box.value.trim()), 'primary'));
    }
    function reject(item) {
      const note = h('input', { placeholder: 'Why not? (optional, helps next time)' });
      open('Reject suggestion', field('Reason', note), btn('Reject', () => decide(item, 'rejected', note.value.trim()), 'danger'));
    }

    // A new Claude chat with the request filled in. The analysis steps live in the saved skill, so the message stays short.
    const ask = kind => 'Run my Goal Chart ' + kind + ' analysis (use the goal-chart-analysis skill).';
    function run(kind) {
      const text = ask(kind);
      if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {});
      window.open('https://claude.ai/new?q=' + encodeURIComponent(text), '_blank', 'noopener');
    }

    function screen() {
      if (items === null && !loading) load();
      const fresh = (items || []).filter(i => i.status === 'new'), past = (items || []).filter(i => i.status !== 'new');
      return [
        h('p', { className: 'muted', textContent: "Claude's suggestions appear here after you run an analysis. They only advise; nothing changes unless you change it yourself." }),
        h('div', { className: 'row' }, btn('Run daily analysis with Claude', () => run('daily'), 'primary'), btn('Run weekly analysis', () => run('weekly'))),
        h('p', { className: 'muted', textContent: 'Opens a Claude chat; press send. The request is also copied, in case it does not fill in. Then tap Refresh here.' }),
        error && h('p', { className: 'warn', textContent: error }),
        items === null && !error && h('p', { className: 'muted', textContent: 'Loading…' }),
        items && !fresh.length && h('p', { textContent: 'No new suggestions.' }),
        ...fresh.map(i => h('div', { className: 'card' },
          h('strong', { textContent: i.title }), h('span', { className: 'muted', textContent: ' · ' + i.kind + ' · ' + when(i.created) }),
          h('p', { style: 'white-space:pre-wrap', textContent: i.body }),
          h('div', { className: 'row' }, btn('Accept', () => decide(i, 'accepted'), 'primary'), btn('Edit', () => edit(i)), btn('Reject', () => reject(i))))),
        past.length > 0 && h('h3', { textContent: 'Decided in the last 30 days' }),
        ...past.map(i => h('div', { className: 'card' },
          h('strong', { textContent: (i.status === 'accepted' ? '✓ ' : '✗ ') + i.title }), h('span', { className: 'muted', textContent: ' · ' + when(i.created) }),
          h('p', { className: 'muted', style: 'white-space:pre-wrap', textContent: i.body + (i.note ? '\nNote: ' + i.note : '') }))),
        btn('Refresh', load)
      ];
    }
    return { screen };
  };
})();
