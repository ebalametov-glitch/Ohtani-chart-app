/* Decides when to remind. No screen code; time is passed in, so it can be tested.
   Moments are minutes on the local clock, as in tracking.js. */
(function (root) {
  const L = typeof module !== 'undefined' ? require('./logic.js') : root.Logic;
  const T = typeof module !== 'undefined' ? require('./tracking.js') : root.Tracking;
  const AHEAD = 7, FOLLOW_UP = 45, MIN_GAP = 20;
  const DEFAULTS = { on: true, lead: 30, limit: 8 };
  const WATER = /water|glass|cup/i;

  const settings = state => ({ ...DEFAULTS, ...state.reminders });

  // End of the night's sleep on a date, from the schedule; 07:00 if there is none.
  function wakeAt(state, date) {
    const ends = L.occurrences(state, date).filter(o => o.item.type === 'sleep' && o.from === 0 && o.to <= 12 * 60).map(o => o.to);
    return T.at(date, ends.length ? Math.max(...ends) : 7 * 60);
  }

  const entry = (state, date, id) => state.log?.[date]?.entries?.[id];
  const complete = (state, date, action) => {
    const e = entry(state, date, action.id);
    return T.ratio(action, e) >= 1 || e?.status === 'no';
  };

  // Glass times spread over the waking day; after a late glass the rest are spread again.
  function spread(state, date, action, from, to) {
    const count = Math.round(action.target), e = entry(state, date, action.id);
    const times = Array.from({ length: count }, (_, k) => Math.round(from + (k + 0.5) * (to - from) / count));
    const had = Math.floor(e?.value || 0);
    if (e?.at && had > 0 && had < count && times[had] < e.at + 45) {
      const gap = (to - e.at) / (count - had);
      for (let k = had; k < count; k++) times[k] = gap >= MIN_GAP ? Math.round(e.at + gap * (k - had + 1)) : null;
    }
    return times;
  }

  const evenly = (list, n) => (list.length <= n ? list : Array.from({ length: Math.max(0, n) }, (_, i) => list[Math.floor((i + 0.5) * list.length / n)]));

  // Everything for one day, already cut to the daily limit. `done` marks what no longer needs sending.
  function day(state, date) {
    const { lead, limit } = settings(state);
    if (state.log?.[date]?.paused) return [];
    const wake = wakeAt(state, date), close = T.closeAt(state, date);
    const list = [];
    const add = (when, priority, kind, ref, n, title, body, done = false) => {
      if (when >= wake && when < close) list.push({ id: [date, kind, ref, n].join('|'), when, priority, title, body, done });
    };

    // The evening reviews.
    if (date >= (state.since || date)) {
      const opens = T.opensAt(state, date), daily = !!state.log?.[date]?.review;
      const week = L.monday(date), sunday = L.weekday(date) === 6, weekly = !sunday || !!state.weekly?.[week]?.review;
      const title = !sunday ? 'Daily review' : 'Daily and weekly review';
      add(opens, 0, 'review', '', 1, title, 'Open now. It closes at ' + L.toTime(T.minuteOf(close)) + '.', daily && weekly);
      add(opens + FOLLOW_UP, 0, 'review', '', 2, title, 'Last reminder. It closes at ' + L.toTime(T.minuteOf(close)) + '.', daily && weekly);
    }

    // Time to ask Claude: every evening, and Monday morning for the week just ended (the Advice tab has the button).
    add(T.at(date, 21 * 60), 1, 'analyze', 'daily', 1, 'Claude analysis', 'Tap, then press Run with Claude.', false);
    if (L.weekday(date) === 0) add(T.at(date, 8 * 60 + 30), 1, 'analyze', 'weekly', 1, 'Weekly Claude analysis', 'Tap, then press Run with Claude.', false);

    const covered = new Set(); // actions with their own times in the schedule
    for (const o of L.occurrences(state, date).filter(o => o.startDate === date && o.item.type !== 'sleep')) {
      const action = state.actions[o.item.actionId], start = T.at(date, o.slot.start);
      const done = !!action && complete(state, date, action);
      if (o.item.kind === 'background') {
        if (action) covered.add(action.id);
        add(start, 1, 'at', action?.id || '', o.item.id + '@' + o.slot.start, action?.name || o.item.title, 'It is time: ' + o.item.title + '.', done);
      } else if (action) {
        covered.add(action.id);
        add(start - lead, 1, 'action', action.id, o.slot.start, action.name, 'Starts at ' + L.toTime(o.slot.start) + '.', done);
        // Recording is asked for only once the activity is over.
        add(Math.min(start + L.length(o.slot), close - 5), 1, 'check', action.id, o.slot.start, action.name, 'Did you do it? Tap to record.', done);
      }
    }

    // Bedtime, if sleep is one of the actions.
    const sleep = Object.values(state.items).find(i => i.type === 'sleep' && state.actions[i.actionId]);
    if (sleep && T.bedtime(state, date).planned)
      add(close - lead, 1, 'bed', sleep.actionId, 0, 'Bedtime soon', 'Planned bedtime is ' + L.toTime(T.minuteOf(close)) + '.', !!state.sleep?.[date]?.bed);

    // Water that has no times of its own.
    const water = [];
    for (const a of L.actionsOn(state, date)) {
      if (a.mode !== 'number' || covered.has(a.id) || !(a.target >= 2 && a.target <= 20) || !WATER.test(a.name + ' ' + (a.unit || ''))) continue;
      spread(state, date, a, wake + 30, close - 60).forEach((when, k) => {
        if (when !== null && when >= wake && when < close)
          water.push({ id: [date, 'water', a.id, k].join('|'), when, priority: 2, title: a.name,
            body: 'Glass ' + (k + 1) + ' of ' + Math.round(a.target) + '.', done: k < (entry(state, date, a.id)?.value || 0) });
      });
    }

    // Reviews first, then times set in the schedule; water shares what is left, spread over the day.
    const first = list.sort((a, b) => a.priority - b.priority || a.when - b.when).slice(0, limit);
    return [...first, ...evenly(water.sort((a, b) => a.when - b.when), limit - first.length)];
  }

  // Reminders still to be sent in the coming week.
  function plan(state, now) {
    if (!settings(state).on) return [];
    const today = T.dateOf(now);
    const out = [];
    for (let i = -1; i < AHEAD; i++) out.push(...day(state, L.addDays(today, i)));
    return out.filter(r => !r.done && r.when > now).sort((a, b) => a.when - b.when)
      .map(({ id, when, title, body }) => ({ id, when, title, body }));
  }

  const api = { DEFAULTS, settings, wakeAt, day, plan };
  if (typeof module !== 'undefined') module.exports = api; else root.Reminders = api;
})(this);
