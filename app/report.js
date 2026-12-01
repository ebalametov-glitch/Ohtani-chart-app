/* Progress figures. No screen code.
   Score: each counted day (or week, for weekly actions) is worth 0 to 1; partial counts as its share. */
(function (root) {
  const node = typeof module !== 'undefined';
  const L = node ? require('./logic.js') : root.Logic;
  const T = node ? require('./tracking.js') : root.Tracking;
  const AHEAD = 7, WINDOW = 30; // scores cover the last 30 days

  const firstDay = (state, action) => (action.created > state.since ? action.created : state.since);
  const entryOf = (state, date, id) => state.log[date]?.entries?.[id];

  function range(from, to) {
    const out = [];
    for (let d = from; d <= to; d = L.addDays(d, 1)) out.push(d);
    return out;
  }

  // done, partial, missed, pending, paused, upcoming or off (not scheduled).
  function dayState(state, action, date, now) {
    const today = T.currentDay(state, now);
    if (date < firstDay(state, action)) return 'off';
    if (date > today) return L.actionsOn(state, date).some(a => a.id === action.id) ? 'upcoming' : 'off';
    if (action.freq === 'weekly') {
      const r = T.ratio(action, entryOf(state, date, action.id));
      return r >= 1 ? 'done' : r > 0 ? 'partial' : 'off';
    }
    return T.due(state, date).some(a => a.id === action.id) ? T.status(state, date, action, now) : 'off';
  }

  const strip = (state, action, now) => range(state.since, L.addDays(T.currentDay(state, now), AHEAD))
    .map(date => ({ date, state: dayState(state, action, date, now) }));

  // Weeks that count for a weekly action: finished, started on or after its first day, not fully paused.
  function weekUnits(state, action, from, to, now) {
    const units = [];
    for (let w = L.monday(from); w <= to; w = L.addDays(w, 7)) {
      const days = range(w, L.addDays(w, 6));
      if (w < firstDay(state, action) || days[6] > to || days.every(d => state.log[d]?.paused)) continue;
      const times = days.filter(d => T.ratio(action, entryOf(state, d, action.id)) >= 1).length;
      const value = Math.min(1, times / action.perWeek);
      if (value < 1 && now < T.closeAt(state, days[6])) continue;
      units.push({ date: w, value });
    }
    return units;
  }

  // Today counts once it is done or the day has closed.
  function dayUnits(state, action, from, to, now) {
    const units = [];
    for (const date of range(from, to)) {
      const s = dayState(state, action, date, now);
      if (s === 'done') units.push({ date, value: 1 });
      else if ((s === 'partial' || s === 'missed') && now >= T.closeAt(state, date)) units.push({ date, value: T.ratio(action, entryOf(state, date, action.id)) });
    }
    return units;
  }

  // How many full results in a row bring the rolling score back to target, as old days drop out.
  // null: no scheduled day in the next 60 reaches it.
  function recovery(state, action, units, target, now) {
    const today = T.currentDay(state, now);
    let full = 0;
    for (let d = units.some(u => u.date === today) ? L.addDays(today, 1) : today, i = 0; i < 60; i++, d = L.addDays(d, 1)) {
      if (!L.actionsOn(state, d).some(a => a.id === action.id)) continue;
      full++;
      const kept = units.filter(u => u.date > L.addDays(d, -WINDOW));
      if ((kept.reduce((n, u) => n + u.value, 0) + full) / (kept.length + full) >= target - 1e-9) return full;
    }
    return null;
  }

  function score(state, action, now, from, to = T.currentDay(state, now)) {
    from = from || L.addDays(to, 1 - WINDOW);
    const units = (action.freq === 'weekly' ? weekUnits : dayUnits)(state, action, from < state.since ? state.since : from, to, now);
    const sum = units.reduce((n, u) => n + u.value, 0), target = (action.successPct || 80) / 100;
    const rate = units.length ? sum / units.length : null;
    const below = rate !== null && rate < target - 1e-9;
    const needed = below && action.freq !== 'weekly' ? recovery(state, action, units, target, now) : 0;
    return { rate, target, count: units.length, sum, below, needed, unit: action.freq === 'weekly' ? 'week' : 'day' };
  }

  function weekSoFar(state, action, now) {
    const w = L.monday(T.currentDay(state, now));
    return range(w, L.addDays(w, 6)).filter(d => T.ratio(action, entryOf(state, d, action.id)) >= 1).length;
  }

  const average = list => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);

  // Combined score of several actions; each action with data weighs the same.
  function combined(state, ids, now) {
    const scores = ids.map(id => score(state, state.actions[id], now)).filter(s => s.rate !== null);
    return { rate: average(scores.map(s => s.rate)), target: average(scores.map(s => s.target)) };
  }

  // good: on target. near: at least three quarters of the way. bad: below that. none: no data.
  const level = s => (s.rate === null ? 'none' : s.rate >= s.target - 1e-9 ? 'good' : s.rate >= s.target * 0.75 ? 'near' : 'bad');

  const areaActions = (state, areaId) => state.areas[areaId].actionIds.filter(Boolean);
  const goalActions = (state, goal) => [...new Set(goal.areaIds.filter(Boolean).flatMap(id => areaActions(state, id)))];

  const worst = (state, ids, now, limit = 5) => ids
    .map(id => ({ action: state.actions[id], ...score(state, state.actions[id], now) }))
    .filter(x => x.below)
    .sort((a, b) => (b.target - b.rate) - (a.target - a.rate))
    .slice(0, limit);

  // Miss reasons from daily reviews, most frequent first, with a running percentage.
  function pareto(state, ids, from = state.since, to = '9999-12-31') {
    const wanted = new Set(ids), counts = {};
    for (const [date, log] of Object.entries(state.log)) {
      if (date < from || date > to) continue;
      for (const [id, reason] of Object.entries(log.review?.reasons || {}))
        if (wanted.has(id)) counts[reason] = (counts[reason] || 0) + 1;
    }
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    let running = 0;
    return Object.entries(counts).sort((a, b) => b[1] - a[1])
      .map(([reason, count]) => ({ reason, count, cumulative: Math.round(100 * (running += count) / total) }));
  }

  // Averages in minutes. Spread is the typical distance of bedtime from its own average.
  function sleep(state, from, to) {
    const nights = range(from, to).map(d => ({ date: d, ...T.sleepSummary(state, d) })).filter(n => n.bed || n.wake);
    const slept = nights.filter(n => n.minutes !== null).map(n => n.minutes);
    const late = nights.filter(n => n.delay !== null).map(n => n.delay);
    const beds = nights.filter(n => n.bed).map(n => n.bed - T.at(n.date));
    const mean = average(beds);
    return {
      nights, slept: average(slept), delay: average(late),
      spread: beds.length > 1 ? Math.sqrt(average(beds.map(b => (b - mean) ** 2))) : null
    };
  }

  const monthDays = month => range(month + '-01', L.addDays(L.addDays(month + '-28', 4).slice(0, 7) + '-01', -1));
  const LETTER = { done: 'Done', partial: 'Partial', missed: 'Missed', pending: '', paused: 'Paused', upcoming: '', off: '' };
  // Quote every cell, and stop spreadsheet programs reading text as a formula.
  const cell = v => '"' + String(v ?? '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""') + '"';

  function monthCsv(state, month, ids, now) {
    const days = monthDays(month), today = T.currentDay(state, now);
    const end = days[days.length - 1] < today ? days[days.length - 1] : today;
    const pct = v => (v === null ? '' : Math.round(v * 100) + '%');
    const rows = [['Action', 'Target', 'Score', 'Counted', ...days.map(d => d.slice(8))]];
    for (const id of ids) {
      const action = state.actions[id], s = score(state, action, now, days[0], end);
      rows.push([action.name, pct(s.target), pct(s.rate), s.count + ' ' + s.unit + '(s)', ...days.map(d => LETTER[dayState(state, action, d, now)])]);
    }
    rows.push([], ['Miss reason', 'Times'], ...pareto(state, ids, days[0], days[days.length - 1]).map(p => [p.reason, p.count]));
    const clock = m => (m ? L.toTime(T.minuteOf(m)) : '');
    rows.push([], ['Night', 'To bed', 'Woke', 'Hours', 'Minutes late'],
      ...sleep(state, days[0], days[days.length - 1]).nights.map(n =>
        [n.date, clock(n.bed), clock(n.wake), n.minutes === null ? '' : (n.minutes / 60).toFixed(1), n.delay === null ? '' : Math.max(0, n.delay)]));
    return '﻿' + rows.map(r => r.map(cell).join(',')).join('\r\n');
  }

  const api = { AHEAD, WINDOW, range, dayState, strip, score, weekSoFar, combined, level, areaActions, goalActions, worst, pareto, sleep, monthDays, monthCsv };
  if (node) module.exports = api; else root.Report = api;
})(this);
