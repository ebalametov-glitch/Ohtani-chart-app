/* Today and History screens. */
(function () {
  const L = Logic, T = Tracking;
  const now = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 60000);
  const clock = m => L.toTime(T.minuteOf(m));
  const dayName = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  const duration = m => `${Math.floor(Math.abs(m) / 60)} h ${Math.abs(m) % 60} min`;
  const ICON = { done: '🟩', partial: '🟨', missed: '🟥', pending: '⬜', paused: '➖' };
  const toInput = m => (m ? new Date(m * 60000).toISOString().slice(0, 16) : '');
  const fromInput = v => (v ? Date.parse(v + ':00Z') / 60000 : null);
  const scale = () => [['', 'Choose'], ...['1', '2', '3', '4', '5'].map(n => [n, n])];

  window.TrackingScreens = function (ctx) {
    const { h, btn, field, input, select, open, close, save, render, ui, snooze } = ctx;
    const state = () => ctx.state();
    const area = (value = '') => h('textarea', { value });
    const reasonField = needed => {
      const el = input('');
      return { el, block: needed && field('Reason for this correction (required)', el) };
    };
    // Run a change; show the problem if refused, otherwise save.
    const apply = (message, run) => {
      const error = run();
      if (error) { message.textContent = error; return; }
      close(); save();
    };

    function record(date, action, entry, label) {
      const p = T.phase(state(), date, now());
      if (p === 'open') {
        const error = T.setEntry(state(), date, action, entry, now());
        if (error) return open('Not saved', h('p', { textContent: error }));
        close(); return save();
      }
      const reason = reasonField(true), message = h('div', { className: 'warn' });
      open('Correct ' + dayName(date), h('p', { textContent: action.name + ': ' + label }), reason.block, message,
        btn('Save correction', () => apply(message, () => T.setEntry(state(), date, action, entry, now(), reason.el.value)), 'primary'));
    }

    function amount(date, action, entry) {
      const isNumber = action.mode === 'number';
      const value = input(entry?.value ?? '', { type: 'number', min: 0, inputMode: 'decimal' });
      const message = h('div', { className: 'warn' });
      open(action.name, field(isNumber ? `How many of ${action.target} ${action.unit || ''}?` : 'How much was done, in % (1 to 99)?', value), message,
        btn('Next', () => {
          const n = Number(value.value);
          if (value.value === '' || !(n >= 0) || (!isNumber && !(n >= 1 && n <= 99))) { message.textContent = 'Enter a valid number.'; return; }
          record(date, action, isNumber ? { value: n, at: now() } : { status: 'partial', value: n }, isNumber ? String(n) : n + '%');
        }, 'primary'));
    }

    function actionRow(date, action, editable, note) {
      const entry = state().log[date]?.entries?.[action.id];
      const status = T.status(state(), date, action, now());
      const detail = action.mode === 'number' ? `${entry?.value ?? 0}/${action.target} ${action.unit || ''}`
        : status === 'partial' ? entry.value + '%' : '';
      const controls = !editable ? [] : action.mode === 'number' ? [
        btn('+1', () => record(date, action, { value: (entry?.value || 0) + 1, at: now() }, String((entry?.value || 0) + 1))),
        btn('Enter', () => amount(date, action, entry))
      ] : [
        btn('Done', () => record(date, action, { status: 'done' }, 'done'), entry?.status === 'done' ? 'on' : ''),
        btn('Partial', () => amount(date, action, entry), entry?.status === 'partial' ? 'on' : ''),
        btn('No', () => record(date, action, { status: 'no' }, 'not done'), entry?.status === 'no' ? 'on' : '')
      ];
      return h('div', { className: 'card row' },
        h('div', { className: 'grow' }, (note ? '' : ICON[status] + ' ') + action.name, h('div', { className: 'muted', textContent: [detail, note].filter(Boolean).join(' · ') })),
        controls);
    }

    function dailyReview(date) {
      const old = state().log[date]?.review || {};
      const correcting = T.phase(state(), date, now()) === 'correct';
      const mood = select(scale(), String(old.mood || '')), energy = select(scale(), String(old.energy || ''));
      const missed = T.due(state(), date).filter(a => T.status(state(), date, a, now()) !== 'done');
      const reasons = missed.map(a => [a, select([['', '— no reason —'], ...T.REASONS.map(r => [r, r])], old.reasons?.[a.id] || '')]);
      const well = area(old.wentWell), feel = area(old.feel), improve = area(old.improve);
      const reason = reasonField(correcting), message = h('div', { className: 'warn' });
      open('Daily review: ' + dayName(date),
        h('p', { className: 'muted', textContent: 'Tick anything still open on the day screen first.' }),
        h('div', { className: 'row' }, field('Mood (1–5)', mood), field('Energy (1–5)', energy)),
        reasons.map(([a, el]) => field('Why not fully done: ' + a.name, el)),
        field('What went well', well), field('How do you feel', feel), field('One improvement', improve),
        reason.block, message,
        btn('Save review', () => apply(message, () => T.saveReview(state(), date, {
          mood: +mood.value, energy: +energy.value, wentWell: well.value.trim(), feel: feel.value.trim(), improve: improve.value.trim(),
          reasons: Object.fromEntries(reasons.filter(([, el]) => el.value).map(([a, el]) => [a.id, el.value]))
        }, now(), reason.el.value)), 'primary'));
    }

    function weeklyReview(week) {
      const old = state().weekly[week]?.review || {};
      const correcting = T.phase(state(), L.addDays(week, 6), now()) === 'correct';
      const win = area(old.win), obstacle = area(old.obstacle), focus = area(old.focus), rating = select(scale(), String(old.rating || ''));
      const reason = reasonField(correcting), message = h('div', { className: 'warn' });
      open('Weekly review: week of ' + dayName(week),
        h('p', { className: 'muted', textContent: weekFigures(week) }),
        field('Biggest win', win), field('Main obstacle', obstacle), field("Next week's focus", focus), field('Overall rating (1–5)', rating),
        reason.block, message,
        btn('Save weekly review', () => apply(message, () => T.saveWeekly(state(), week,
          { win: win.value.trim(), obstacle: obstacle.value.trim(), focus: focus.value.trim(), rating: +rating.value }, now(), reason.el.value)), 'primary'));
    }

    function weekFigures(week) {
      const count = { done: 0, partial: 0, missed: 0 };
      for (let i = 0; i < 7; i++) {
        const d = L.addDays(week, i);
        if (d < state().since || d > T.currentDay(state(), now())) continue;
        for (const a of T.due(state(), d)) { const s = T.status(state(), d, a, now()); if (s in count) count[s]++; }
      }
      return `Daily actions: ${count.done} done, ${count.partial} partial, ${count.missed} missed.`;
    }

    function weeklyCard(week) {
      const status = T.weeklyState(state(), week, now());
      const p = T.phase(state(), L.addDays(week, 6), now());
      if (status === 'none' || status === 'waiting') return null;
      const editable = p === 'correct' || (p === 'open' && (status === 'open' || status === 'done'));
      return h('div', { className: 'card' }, h('strong', { textContent: 'Weekly review, week of ' + dayName(week) }),
        h('div', { className: status === 'missed' ? 'warn' : 'muted', textContent: (status === 'done' ? 'Done. ' : status === 'missed' ? 'Review missed. ' : 'Open now. ') + weekFigures(week) }),
        editable && btn(status === 'done' ? 'Edit weekly review' : status === 'missed' ? 'Add as correction' : 'Start weekly review', () => weeklyReview(week), status === 'open' ? 'primary' : ''));
    }

    function sleepCard(date, isToday) {
      const s = T.sleepSummary(state(), date), plan = T.bedtime(state(), date);
      const text = [
        plan.planned ? 'Planned bedtime ' + clock(plan.moment) : 'No Sleep item in the schedule: 23:00 is assumed',
        s.bed && 'went to bed ' + clock(s.bed),
        s.wake && 'woke ' + clock(s.wake),
        s.minutes !== null && 'slept ' + duration(s.minutes),
        s.delay !== null && s.delay > 0 && duration(s.delay) + ' late'
      ].filter(Boolean).join(' · ');
      const act = run => { const error = run(); if (error) open('Not saved', h('p', { textContent: error })); else save(); };
      const lastNight = T.wakeNight(state(), now());
      const correct = () => {
        const bed = input(toInput(s.bed), { type: 'datetime-local' }), wake = input(toInput(s.wake), { type: 'datetime-local' });
        const reason = reasonField(true), message = h('div', { className: 'warn' });
        open('Sleep: night of ' + dayName(date), field('Went to bed', bed), field('Woke up', wake), reason.block, message,
          btn('Save correction', () => apply(message, () => T.correctSleep(state(), date, fromInput(bed.value), fromInput(wake.value), now(), reason.el.value)), 'primary'));
      };
      return h('div', { className: 'card' }, h('strong', { textContent: 'Sleep (night of ' + dayName(date) + ')' }),
        h('div', { className: 'muted', textContent: text }),
        h('div', { className: 'row' },
          isToday && lastNight && btn("I'm awake" + (lastNight !== date ? ' (last night)' : ''), () => act(() => T.wakeUp(state(), now())), 'primary'),
          isToday && !s.bed && btn('Going to bed', () => act(() => T.goToBed(state(), now()))),
          now() < T.closeAt(state(), L.addDays(date, 1)) + L.DAY && btn('Correct times', correct)));
    }

    function pause(date, paused) {
      if (T.phase(state(), date, now()) === 'open') { T.setPaused(state(), date, !paused, now()); return save(); }
      const reason = reasonField(true), message = h('div', { className: 'warn' });
      open(paused ? 'Remove pause' : 'Pause this day', reason.block, message,
        btn('Save correction', () => apply(message, () => T.setPaused(state(), date, !paused, now(), reason.el.value)), 'primary'));
    }

    function today() {
      const current = T.currentDay(state(), now());
      const date = ui.date && ui.date < current ? ui.date : current;
      const isToday = date === current;
      const p = T.phase(state(), date, now());
      const editable = p === 'open' || p === 'correct';
      const log = state().log[date] || {};
      const review = T.reviewState(state(), date, now());
      const closes = T.closeAt(state(), date);
      const list = T.due(state(), date);
      const weekly = Object.values(state().actions).filter(a => a.freq === 'weekly');
      const week = L.monday(date);
      const timesThisWeek = a => [0, 1, 2, 3, 4, 5, 6].filter(i => T.ratio(a, state().log[L.addDays(week, i)]?.entries?.[a.id]) >= 1).length;
      const banner = {
        waiting: `Review opens at ${clock(T.opensAt(state(), date))}.`,
        open: `Review is open until ${clock(closes)}.`,
        done: 'Review done.',
        missed: 'Review missed.',
        none: log.paused ? 'Paused day: nothing counts as missed.' : ''
      }[review];
      const yesterday = L.addDays(current, -1);

      return [
        h('div', { className: 'row' }, h('strong', { className: 'grow', textContent: (isToday ? 'Today, ' : '') + dayName(date) }),
          !isToday && btn('Back to today', () => { ui.date = null; render(); }),
          isToday && T.phase(state(), yesterday, now()) === 'correct' && btn('Correct yesterday', () => { ui.date = yesterday; render(); })),
        p === 'correct' && h('p', { className: 'warn', textContent: `Closed. Corrections need a reason and end ${dayName(T.dateOf(closes + L.DAY))} at ${clock(closes + L.DAY)}.` }),
        p === 'locked' && h('p', { className: 'muted', textContent: 'This day is locked.' }),
        h('div', { className: 'card row' }, h('span', { className: 'grow', textContent: banner }),
          editable && (review === 'open' || p === 'correct') && btn(review === 'done' ? 'Edit review' : 'Daily review', () => dailyReview(date), review === 'open' ? 'primary' : ''),
          editable && btn(log.paused ? 'Remove pause' : 'Pause day', () => pause(date, log.paused))),
        isToday && weeklyCard(L.addDays(L.monday(date), -7)),
        weeklyCard(week),
        ...list.map(a => actionRow(date, a, editable)),
        !list.length && h('p', { className: 'muted', textContent: 'No daily or scheduled actions. Add them under Actions or Schedule.' }),
        weekly.length > 0 && h('p', { className: 'muted', textContent: 'Weekly actions' }),
        ...weekly.map(a => actionRow(date, a, editable, `${timesThisWeek(a)} of ${a.perWeek} this week`)),
        sleepCard(date, isToday)
      ];
    }

    function history() {
      const current = T.currentDay(state(), now());
      const days = [];
      for (let d = current; d >= state().since && days.length < 31; d = L.addDays(d, -1)) days.push(d);
      const weeks = [...new Set(days.map(L.monday))];
      return [
        h('p', { className: 'muted', textContent: 'Last 31 days. Tap a day to open it. Charts are under Progress.' }),
        ...weeks.map(weeklyCard),
        ...days.map(d => {
          const log = state().log[d] || {}, list = T.due(state(), d), s = T.sleepSummary(state(), d);
          const review = T.reviewState(state(), d, now());
          return h('div', { className: 'card', style: 'cursor:pointer', onclick: () => { ui.date = d; ui.tab = 'today'; render(); } },
            h('strong', { textContent: dayName(d) + (log.paused ? ' · paused' : '') }),
            h('div', { textContent: list.map(a => ICON[T.status(state(), d, a, now())]).join('') }),
            h('div', { className: 'muted', textContent: [
              review === 'done' ? `Mood ${log.review.mood}, energy ${log.review.energy}` : review === 'missed' ? 'Review missed' : '',
              s.minutes !== null && 'slept ' + duration(s.minutes),
              log.history && '✎ ' + log.history.length + ' correction(s): ' + log.history.map(x => x.what + ' (' + x.reason + ')').join('; ')
            ].filter(Boolean).join(' · ') }));
        })
      ];
    }

    // The buttons behind a tapped reminder.
    function remind(id) {
      const [date, kind, ref] = id.replace(/^(snooze\|\d+\|)+/, '').split('|');
      if (!/^\d{4}-\d\d-\d\d$/.test(date)) return;
      T.freeze(T.ensure(state(), T.dateOf(now())), now());
      // A reminder sent beforehand has nothing to record yet: just show the day.
      if (kind === 'analyze') { close(); ui.tab = 'advice'; return render(); }
      if (kind === 'action' || kind === 'bed') { close(); ui.tab = 'today'; ui.date = null; return render(); }
      const action = state().actions[ref];
      const title = kind === 'review' ? 'Daily review' : action?.name || 'Reminder';
      const message = h('div', { className: 'warn' });
      const later = btn('Snooze 15 min', () => snooze(id, title, 'Snoozed reminder.').then(close, () => { message.textContent = 'Could not snooze. Check that you are online.'; }));
      const skip = btn('Skip', close);
      const goToday = () => { close(); ui.tab = 'today'; ui.date = date < T.currentDay(state(), now()) ? date : null; render(); };
      const entry = state().log[date]?.entries?.[ref];
      let main;
      if (kind === 'review') main = [btn('Open the day', goToday, 'primary')];
      else if (!action) main = [];
      else if (action.mode === 'number') main = [
        btn('+1', () => record(date, action, { value: (entry?.value || 0) + 1, at: now() }, String((entry?.value || 0) + 1)), 'primary'),
        btn('Enter', () => amount(date, action, entry))];
      else main = [
        btn('Done', () => record(date, action, { status: 'done' }, 'done'), 'primary'),
        btn('Partial', () => amount(date, action, entry)),
        btn('No', () => record(date, action, { status: 'no' }, 'not done'))];
      open(title, action?.mode === 'number' && h('p', { textContent: `${entry?.value || 0} of ${action.target} ${action.unit || ''} so far` }),
        h('div', { className: 'row' }, main, later, skip), message);
    }

    return { remind, today, history, refresh: () => T.freeze(T.ensure(state(), T.dateOf(now())), now()) };
  };
})();
