/* Progress screen and monthly report. */
(function () {
  const L = Logic, T = Tracking, R = Report;
  const now = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 60000);
  const day = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const monthName = m => new Date(m + '-01T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const pct = v => (v === null ? '–' : Math.round(v * 100) + '%');
  const hm = m => `${Math.floor(Math.round(m) / 60)} h ${Math.round(m) % 60} min`;
  const MARK = { done: '✓', partial: '½', missed: '✕', paused: '–' };
  const NAME = { done: 'done', partial: 'partial', missed: 'missed', pending: 'still open', paused: 'paused', upcoming: 'coming up', off: 'not scheduled' };
  const WORD = { good: 'on target', near: 'close to target', bad: 'below target', none: 'no data yet' };

  window.ReportScreens = function (ctx) {
    const { h, btn, field, select, ui, render } = ctx;
    const state = () => ctx.state();

    const scoreText = s => (s.rate === null ? 'No finished results yet' : `${pct(s.rate)} · target ${pct(s.target)} · ${WORD[R.level(s)]}`);
    const badge = (s, text) => h('span', { className: 'badge ' + R.level(s), textContent: text });

    const square = (x, extra, detail) => h('span', {
      className: 'sq ' + x.state + (extra ? ' ' + extra : ''), textContent: MARK[x.state] || '',
      title: day(x.date) + ': ' + NAME[x.state], onclick: () => { detail.textContent = day(x.date) + ': ' + NAME[x.state]; }
    });

    function advice(action, s) {
      if (action.freq === 'weekly') {
        const left = action.perWeek - R.weekSoFar(state(), action, now());
        return `This week: ${action.perWeek - Math.max(0, left)} of ${action.perWeek}` + (left > 0 ? `, ${left} more to go.` : ', met.');
      }
      if (!s.below) return '';
      if (s.needed === null) return `No upcoming scheduled day brings it back to ${pct(s.target)} within 60 days.`;
      return `To get back to ${pct(s.target)}: do the next ${s.needed} in full.`;
    }

    function actionCard(id) {
      const action = state().actions[id], s = R.score(state(), action, now());
      const detail = h('span', { className: 'muted' });
      let ahead = 0;
      const squares = R.strip(state(), action, now()).map(x => {
        // Today, while still open, is the first of the results needed.
        const recover = (x.state === 'upcoming' || x.state === 'pending') && s.below && ahead++ < s.needed && x.state === 'upcoming';
        return square(x, recover ? 'recover' : '', detail);
      });
      const text = advice(action, s);
      return h('div', { className: 'card' },
        h('div', { className: 'row tight' }, h('strong', { className: 'grow', textContent: action.name }), badge(s, pct(s.rate))),
        h('div', { className: 'muted', textContent: scoreText(s) + (s.count ? ` · ${s.count} ${s.unit}${s.count > 1 ? 's' : ''} counted` : '') }),
        h('div', { className: 'strip' }, squares),
        h('div', { className: 'row tight muted' }, h('span', { className: 'grow', textContent: `${day(state().since)} → ${day(L.addDays(T.currentDay(state(), now()), R.AHEAD))}` }), detail),
        text && h('div', { className: s.below ? 'warn' : 'muted', textContent: text }));
    }

    // The 9×9 chart coloured by progress. Position 4 holds the goal, its neighbours the areas.
    function colouredGrid(goal) {
      const detail = h('p', { className: 'muted', textContent: 'Tap a coloured cell to read it.' });
      const around = i => (i < 4 ? i : i - 1);
      const cell = (name, s, cls = '') => h('button', {
        type: 'button', className: `cell ${cls} ${name ? 'lv-' + R.level(s) : 'empty'}`, textContent: name || '',
        onclick: () => { if (name) detail.textContent = name + ': ' + scoreText(s); }
      });
      const areaScore = areaId => R.combined(state(), R.areaActions(state(), areaId), now());
      const areaCell = slot => {
        const id = goal.areaIds[slot];
        return id ? cell(state().areas[id].name, areaScore(id), 'strong') : cell('');
      };
      const block = position => h('div', { className: 'block3' }, Array.from({ length: 9 }, (_, i) => {
        if (position === 4) return i === 4 ? cell(goal.name, R.combined(state(), R.goalActions(state(), goal), now()), 'strong') : areaCell(around(i));
        const areaId = goal.areaIds[around(position)];
        if (i === 4) return areaCell(around(position));
        const actionId = areaId && state().areas[areaId].actionIds[around(i)];
        return actionId ? cell(state().actions[actionId].name, R.score(state(), state().actions[actionId], now())) : cell('');
      }));
      return h('div', { className: 'card' }, h('strong', { textContent: 'Chart by progress' }),
        h('div', { className: 'chart mini' }, Array.from({ length: 9 }, (_, i) => block(i))),
        detail,
        h('div', { className: 'row tight' }, ['good', 'near', 'bad', 'none'].map(k => h('span', { className: 'badge ' + k, textContent: WORD[k] }))));
    }

    function reasonChart(ids, from, to) {
      const rows = R.pareto(state(), ids, from, to);
      const top = rows.length ? rows[0].count : 0;
      return h('div', { className: 'card' }, h('strong', { textContent: from ? 'Why actions were missed' : 'Why actions were missed (since start)' }),
        !rows.length && h('div', { className: 'muted', textContent: 'No reasons recorded yet. Choose them in the daily review.' }),
        rows.map(r => h('div', { className: 'bar' }, h('span', { textContent: r.reason }),
          h('div', {}, h('i', { style: `width:${100 * r.count / top}%` })),
          h('span', { textContent: `${r.count} · ${r.cumulative}%` }))),
        rows.length > 0 && h('div', { className: 'muted', textContent: 'Count, then running total of all reasons.' }));
    }

    function sleepCard(from, to) {
      const s = R.sleep(state(), from, to);
      return h('div', { className: 'card' }, h('strong', { textContent: from === state().since && !ui.month ? 'Sleep (since start)' : 'Sleep' }),
        !s.nights.length ? h('div', { className: 'muted', textContent: 'No sleep times recorded yet.' }) : [
          h('div', { textContent: 'Average sleep: ' + (s.slept === null ? '–' : hm(s.slept)) }),
          h('div', { textContent: 'Average bedtime delay: ' + (s.delay === null ? '– (needs a Sleep item in the schedule)' : s.delay > 0 ? hm(s.delay) + ' late' : 'on time or early') }),
          h('div', { textContent: 'Bedtime consistency: ' + (s.spread === null ? '– (needs two nights)' : 'usually within ' + hm(s.spread) + ' of your average') }),
          h('div', { className: 'muted', textContent: s.nights.length + ' night(s) recorded.' })
        ]);
    }

    const goalChoice = () => {
      const goals = state().goals;
      if (!(ui.report >= -1 && ui.report < goals.length)) ui.report = goals.length ? 0 : -1;
      return goals.length > 0 && h('div', { className: 'row noprint' },
        goals.map((g, i) => btn(g.name, () => { ui.report = i; render(); }, i === ui.report ? 'on' : '')),
        btn('All actions', () => { ui.report = -1; render(); }, ui.report === -1 ? 'on' : ''));
    };
    const chosenIds = () => (ui.report >= 0 ? R.goalActions(state(), state().goals[ui.report]) : Object.keys(state().actions));
    const title = () => (ui.report >= 0 ? state().goals[ui.report].name : 'All actions');

    function csvDownload(month, ids) {
      const file = new File([R.monthCsv(state(), month, ids, now())], 'goal-chart-' + month + '.csv', { type: 'text/csv' });
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {});
      const link = h('a', { href: URL.createObjectURL(file), download: file.name });
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }

    function monthly(month) {
      const ids = chosenIds(), days = R.monthDays(month), today = T.currentDay(state(), now());
      const from = days[0], last = days[days.length - 1], to = last < today ? last : today;
      return [
        h('div', { className: 'row noprint' }, btn('‹ Back to progress', () => { ui.month = null; render(); }), h('span', { className: 'grow' }),
          btn('Print / save PDF', () => window.print()), btn('Excel (CSV file)', () => csvDownload(month, ids))),
        h('h3', { textContent: title() + ': ' + monthName(month) }),
        ...ids.map(id => {
          const action = state().actions[id], s = R.score(state(), action, now(), from, to);
          const detail = h('span', { className: 'muted' });
          return h('div', { className: 'card' },
            h('div', { className: 'row tight' }, h('strong', { className: 'grow', textContent: action.name }), badge(s, pct(s.rate))),
            h('div', { className: 'muted', textContent: scoreText(s) }),
            h('div', { className: 'strip wrap' }, days.map(date => square({ date, state: date < state().since ? 'off' : R.dayState(state(), action, date, now()) }, '', detail))),
            h('div', { className: 'noprint' }, detail));
        }),
        reasonChart(ids, from, last),
        sleepCard(from, to)
      ];
    }

    function progress() {
      if (!Object.keys(state().actions).length) return [h('p', { textContent: 'Add actions first. Progress appears once you start ticking them.' })];
      const choice = goalChoice();
      if (ui.month) return monthly(ui.month);
      const goal = ui.report >= 0 ? state().goals[ui.report] : null;
      const ids = chosenIds();
      const overall = R.combined(state(), ids, now());
      const behind = R.worst(state(), ids, now());
      const areas = goal ? goal.areaIds.filter(Boolean) : [];
      const months = [...new Set(R.range(state().since, T.currentDay(state(), now())).map(d => d.slice(0, 7)))].reverse();
      const month = select(months.map(m => [m, monthName(m)]), months[0]);

      setTimeout(() => document.querySelectorAll('.strip:not(.wrap)').forEach(el => { el.scrollLeft = el.scrollWidth; }));

      return [
        choice,
        h('div', { className: 'card' },
          h('div', { className: 'row tight' }, h('strong', { className: 'grow', textContent: title() }), badge(overall, pct(overall.rate))),
          h('div', { className: 'muted', textContent: overall.rate === null ? 'Scores appear after your first finished day.' : scoreText(overall) }),
          h('div', { className: 'muted', textContent: 'Score covers the last 30 days: done counts 1, partial counts as its share, missed 0. Paused days are left out. Each action weighs the same.' })),
        goal && colouredGrid(goal),
        h('div', { className: 'card' }, h('strong', { textContent: 'Furthest below target' }),
          !behind.length && h('div', { className: 'muted', textContent: overall.rate === null ? 'Nothing to show yet.' : 'Nothing is below target.' }),
          behind.map(x => h('div', { className: 'row tight' }, h('span', { className: 'grow', textContent: x.action.name }),
            h('span', { textContent: `${pct(x.rate)} of ${pct(x.target)}` })))),
        ...(goal ? areas.flatMap(areaId => {
          const list = R.areaActions(state(), areaId), s = R.combined(state(), list, now());
          return [h('h3', { className: 'row tight' }, h('span', { className: 'grow', textContent: state().areas[areaId].name }), badge(s, pct(s.rate))),
            ...(list.length ? list.map(actionCard) : [h('p', { className: 'muted', textContent: 'No actions in this area.' })])];
        }) : ids.map(actionCard)),
        goal && !ids.length && h('p', { className: 'muted', textContent: 'This goal has no actions yet. Add them in the Grid.' }),
        reasonChart(ids),
        sleepCard(state().since, T.currentDay(state(), now())),
        h('div', { className: 'card' }, h('strong', { textContent: 'Monthly report' }),
          h('div', { className: 'row' }, field('Month', month), btn('Open', () => { ui.month = month.value; render(); window.scrollTo(0, 0); })))
      ];
    }

    return { progress };
  };
})();
