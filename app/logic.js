/* Pure data rules: no screen code here, so it can be tested with Node. */
(function (root) {
  const DAY = 1440, WEEK = 7 * DAY, STEP = 30;
  const LIMIT_PER_DAY = 10;

  const empty = () => ({ version: 1, goals: [], areas: {}, actions: {}, items: {} });
  const uid = () => Math.random().toString(36).slice(2, 10);

  const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const toTime = m => String(Math.floor((m % DAY) / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');

  // Dates are 'YYYY-MM-DD'; weekday 0 = Monday.
  const parse = d => new Date(d + 'T00:00:00Z');
  const addDays = (d, n) => { const x = parse(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const weekday = d => (parse(d).getUTCDay() + 6) % 7;
  const monday = d => addDays(d, -weekday(d));

  // An end at or before the start means the slot runs past midnight.
  const length = s => (s.end > s.start ? s.end - s.start : DAY - s.start + s.end);
  const blocking = item => item.kind !== 'background';

  function startingOn(state, date) {
    const out = [];
    for (const item of Object.values(state.items)) {
      if (item.date ? item.date !== date : (item.skips || []).includes(date)) continue;
      for (const slot of item.slots) {
        if (item.date || slot.day === weekday(date)) out.push({ item, slot });
      }
    }
    return out;
  }

  // Everything visible on a date, including the tail of an overnight slot from the day before.
  function occurrences(state, date) {
    const out = [];
    for (const [d, offset] of [[addDays(date, -1), -DAY], [date, 0]]) {
      for (const { item, slot } of startingOn(state, d)) {
        const from = offset + slot.start, to = from + length(slot);
        if (to <= 0) continue;
        out.push({ item, slot, from: Math.max(0, from), to: Math.min(DAY, to), startDate: d });
      }
    }
    return out.sort((a, b) => a.from - b.from || a.to - b.to);
  }

  const overlap = (a, b) => a.from < b.to && b.from < a.to;

  // Occurrences on a date that collide with another blocking item.
  function clashes(state, date) {
    const list = occurrences(state, date).filter(o => blocking(o.item));
    const bad = new Set();
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++)
        if (overlap(list[i], list[j])) { bad.add(list[i]); bad.add(list[j]); }
    return [...bad];
  }

  // Intervals in minutes of a week; Sunday night wraps to Monday morning.
  function weekIntervals(slot) {
    const from = slot.day * DAY + slot.start, to = from + length(slot);
    return to <= WEEK ? [{ from, to }] : [{ from, to: WEEK }, { from: 0, to: to - WEEK }];
  }

  // Names of items that a new or edited item would collide with.
  function conflicts(state, candidate) {
    if (!blocking(candidate)) return [];
    const found = [];
    const others = Object.values(state.items).filter(i => i.id !== candidate.id && blocking(i));
    candidate.slots.forEach((slot, index) => {
      if (candidate.date) {
        const mine = { ...slot, day: weekday(candidate.date) };
        const from = mine.start, to = from + length(mine);
        const rest = { ...state, items: Object.fromEntries(others.map(i => [i.id, i])) };
        for (const [d, offset] of [[candidate.date, 0], [addDays(candidate.date, 1), DAY]])
          for (const o of occurrences(rest, d))
            if (overlap({ from, to }, { from: o.from + offset, to: o.to + offset })) found.push({ index, other: o.item });
      } else {
        const mine = weekIntervals(slot);
        for (const other of others.filter(i => !i.date))
          for (const s of other.slots)
            if (weekIntervals(s).some(b => mine.some(a => overlap(a, b)))) found.push({ index, other });
        candidate.slots.forEach((s, j) => {
          if (j > index && weekIntervals(s).some(b => mine.some(a => overlap(a, b)))) found.push({ index, other: candidate });
        });
      }
    });
    return found.filter((f, i) => found.findIndex(g => g.index === f.index && g.other.id === f.other.id) === i);
  }

  const isFree = (state, candidate, slot) => conflicts(state, { ...candidate, slots: [slot] }).length === 0;

  // Closest start time on the same day where the same length fits.
  function nearestFree(state, candidate, slot) {
    const dur = length(slot);
    for (let off = STEP; off < DAY; off += STEP)
      for (const start of [slot.start + off, slot.start - off]) {
        if (start < 0 || start >= DAY) continue;
        const next = { day: slot.day, start, end: (start + dur) % DAY };
        if (isFree(state, candidate, next)) return next;
      }
    return null;
  }

  // Free starts for a flexible item, daytime only (07:00 to 22:00 by default).
  function freeSlots(state, candidate, day, duration, earliest = 420, latest = 1320) {
    const out = [];
    for (let start = earliest; start + duration <= latest; start += STEP) {
      const slot = { day, start, end: (start + duration) % DAY };
      if (isFree(state, candidate, slot)) out.push(slot);
    }
    return out;
  }

  function freeMinutes(state, date) {
    let busy = 0, reach = 0;
    for (const o of occurrences(state, date).filter(o => blocking(o.item))) {
      if (o.to <= reach) continue;
      busy += o.to - Math.max(o.from, reach);
      reach = o.to;
    }
    return DAY - busy;
  }

  // Actions that fall on a date. Weekly actions are judged by week, so they are not counted.
  function actionsOn(state, date) {
    const scheduled = new Set(startingOn(state, date).map(o => o.item.actionId).filter(Boolean));
    return Object.values(state.actions).filter(a => a.freq === 'daily' || (a.freq === 'schedule' && scheduled.has(a.id)));
  }

  const areaGoals = (state, areaId) => state.goals.filter(g => g.areaIds.includes(areaId));
  const actionGoals = (state, actionId) =>
    state.goals.filter(g => g.areaIds.some(id => id && state.areas[id].actionIds.includes(actionId)));

  function deleteAction(state, id) {
    delete state.actions[id];
    for (const area of Object.values(state.areas)) area.actionIds = area.actionIds.map(x => (x === id ? null : x));
    for (const item of Object.values(state.items)) if (item.actionId === id) delete item.actionId;
  }

  // Rejects a backup that would break the screens.
  function validate(data) {
    const obj = o => o && typeof o === 'object' && !Array.isArray(o);
    if (!obj(data) || data.version !== 1 || !Array.isArray(data.goals) || !obj(data.areas) || !obj(data.actions) || !obj(data.items))
      return false;
    const slotOk = s => Number.isInteger(s.day) && s.day >= 0 && s.day < 7 && s.start >= 0 && s.start < DAY && s.end >= 0 && s.end < DAY;
    return data.goals.every(g => Array.isArray(g.areaIds) && g.areaIds.every(id => !id || data.areas[id])) &&
      Object.values(data.areas).every(a => Array.isArray(a.actionIds) && a.actionIds.every(id => !id || data.actions[id])) &&
      Object.values(data.items).every(i => Array.isArray(i.slots) && i.slots.every(slotOk));
  }

  const COLORS = ['Blue', 'Green', 'Orange', 'Purple', 'Teal', 'Pink', 'Yellow', 'Brown', 'Sky', 'Lime'];
  // Schedule colour of each item: its own, else that of the same name, else the least used one.
  function colors(items) {
    const key = i => i.title.trim().toLowerCase();
    const used = COLORS.map(() => 0), named = {}, out = {};
    const take = (item, n) => { out[item.id] = n; used[n]++; if (named[key(item)] === undefined) named[key(item)] = n; };
    const all = Object.values(items);
    for (const item of all) if (COLORS[item.color]) take(item, item.color);
    for (const item of all) if (out[item.id] === undefined)
      take(item, named[key(item)] !== undefined ? named[key(item)] : used.indexOf(Math.min(...used)));
    return out;
  }

  const api = { COLORS, colors, DAY, STEP, LIMIT_PER_DAY, empty, uid, toMin, toTime, addDays, weekday, monday, length, blocking,
    occurrences, clashes, conflicts, nearestFree, freeSlots, freeMinutes, actionsOn, areaGoals, actionGoals,
    deleteAction, validate };
  if (typeof module !== 'undefined') module.exports = api; else root.Logic = api;
})(this);
