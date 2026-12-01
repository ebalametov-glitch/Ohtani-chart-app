/* Check-in, review and sleep rules. No screen code. Time is passed in, so it can be tested.
   A moment is a number of minutes on the local clock: day number * 1440 + minute of day. */
(function (root) {
  const L = typeof module !== 'undefined' ? require('./logic.js') : root.Logic;
  const DAY = L.DAY;
  const DEFAULT_BED = 23 * 60, REVIEW_BEFORE = 90, CORRECTION = DAY;
  const REASONS = ['time', 'forgot', 'health', 'blocked', 'other'];

  const at = (date, min = 0) => Date.parse(date + 'T00:00:00Z') / 60000 + min;
  const dateOf = moment => new Date(Math.floor(moment / DAY) * DAY * 60000).toISOString().slice(0, 10);
  const minuteOf = moment => ((moment % DAY) + DAY) % DAY;

  function ensure(state, today) {
    state.since = state.since || today;
    state.log = state.log || {};
    state.weekly = state.weekly || {};
    state.sleep = state.sleep || {};
    return state;
  }

  const sleepStarts = (state, date) => L.occurrences(state, date)
    .filter(o => o.item.type === 'sleep' && o.startDate === date).map(o => o.slot.start);

  // Planned bedtime for a day; it may fall after midnight.
  function bedtime(state, date) {
    const evening = sleepStarts(state, date).filter(m => m >= 18 * 60);
    if (evening.length) return { moment: at(date, Math.max(...evening)), planned: true };
    const late = sleepStarts(state, L.addDays(date, 1)).filter(m => m < 12 * 60);
    if (late.length) return { moment: at(date, DAY + Math.min(...late)), planned: true };
    return { moment: at(date, DEFAULT_BED), planned: false };
  }

  const closeAt = (state, date) => state.log?.[date]?.close ?? bedtime(state, date).moment;

  // 90 minutes before bedtime; if a fixed item is there, the nearest free half hour.
  function opensAt(state, date) {
    const close = closeAt(state, date), wanted = close - REVIEW_BEFORE;
    const busy = start => [0, 1].some(n => {
      const d = L.addDays(dateOf(start), n ? 1 : 0);
      return L.occurrences(state, d).some(o => L.blocking(o.item) && o.item.type !== 'sleep' &&
        at(d, o.from) < start + 30 && start < at(d, o.to));
    });
    for (let off = 0; off <= 180; off += 30)
      for (const start of [wanted + off, wanted - off])
        if (start + 30 <= close && !busy(start)) return start;
    return wanted;
  }

  // The day being lived: stays on yesterday until a bedtime after midnight has passed.
  function currentDay(state, now) {
    const today = dateOf(now), before = L.addDays(today, -1);
    return now < closeAt(state, before) ? before : today;
  }

  const dueNow = (state, date) => L.actionsOn(state, date).map(a => ({ id: a.id, name: a.name, mode: a.mode, target: a.target, unit: a.unit }));
  const due = (state, date) => state.log?.[date]?.due || dueNow(state, date);

  // Keep what was due on each finished day, so later schedule edits do not rewrite history.
  function freeze(state, now) {
    let changed = false;
    if (!Object.keys(state.actions).length) return changed; // nothing to record yet
    for (let d = state.since; closeAt(state, d) <= now; d = L.addDays(d, 1)) {
      if (state.log[d]?.due) continue;
      const close = closeAt(state, d);
      state.log[d] = { ...state.log[d], entries: state.log[d]?.entries || {}, due: dueNow(state, d), close };
      changed = true;
    }
    return changed;
  }

  // open: free editing. correct: needs a reason. locked / future: no editing.
  function phase(state, date, now) {
    if (date < state.since) return 'locked';
    if (date > currentDay(state, now)) return 'future';
    const close = closeAt(state, date);
    if (now < close) return 'open';
    return now < close + CORRECTION ? 'correct' : 'locked';
  }

  function ratio(action, entry) {
    if (!entry) return 0;
    if (action.mode === 'number') return Math.min(1, Math.max(0, entry.value / action.target));
    return entry.status === 'done' ? 1 : entry.status === 'partial' ? entry.value / 100 : 0;
  }

  // done, partial, missed, pending (day still open) or paused.
  function status(state, date, action, now) {
    const log = state.log[date];
    const r = ratio(action, log?.entries?.[action.id]);
    if (r >= 1) return 'done';
    if (r > 0) return 'partial';
    if (log?.paused) return 'paused';
    return now < closeAt(state, date) && !log?.entries?.[action.id] ? 'pending' : 'missed';
  }

  function change(state, date, now, reason, what, apply) {
    const p = phase(state, date, now);
    if (p !== 'open' && p !== 'correct') return p === 'future' ? 'That day has not started yet.' : 'That day is locked.';
    if (p === 'correct' && !String(reason || '').trim()) return 'Give a reason for the correction.';
    const log = state.log[date] = state.log[date] || {};
    log.entries = log.entries || {};
    apply(log);
    if (p === 'correct') (log.history = log.history || []).push({ at: now, what, reason: reason.trim() });
    return '';
  }

  const setEntry = (state, date, action, entry, now, reason) =>
    change(state, date, now, reason, action.name + ': ' + (entry ? entry.status || entry.value : 'cleared'), log => {
      if (entry) log.entries[action.id] = { ...log.entries[action.id], ...entry };
      else delete log.entries[action.id];
    });

  const setPaused = (state, date, paused, now, reason) =>
    change(state, date, now, reason, paused ? 'Day paused' : 'Pause removed', log => { log.paused = paused; });

  function saveReview(state, date, review, now, reason) {
    if (phase(state, date, now) === 'open' && now < opensAt(state, date)) return 'The review is not open yet.';
    if (!(review.mood >= 1 && review.mood <= 5 && review.energy >= 1 && review.energy <= 5)) return 'Choose mood and energy.';
    return change(state, date, now, reason, 'Daily review', log => { log.review = { ...review, at: now }; });
  }

  // none, waiting, open, done or missed
  function reviewState(state, date, now) {
    if (state.log[date]?.review) return 'done';
    if (state.log[date]?.paused || date < state.since) return 'none';
    if (now >= closeAt(state, date)) return 'missed';
    return now >= opensAt(state, date) ? 'open' : 'waiting';
  }

  // Weekly review belongs to Sunday of the week starting on `week`.
  const sunday = week => L.addDays(week, 6);

  function weeklyState(state, week, now) {
    const day = sunday(week);
    if (state.weekly[week]?.review) return 'done';
    if (day < state.since) return 'none';
    if (now >= closeAt(state, day)) return 'missed';
    return now >= opensAt(state, day) ? 'open' : 'waiting';
  }

  function saveWeekly(state, week, review, now, reason) {
    const day = sunday(week), p = phase(state, day, now);
    if (day < state.since || p === 'future' || (p === 'open' && now < opensAt(state, day))) return 'The weekly review is not open yet.';
    if (p === 'locked') return 'The weekly review is locked.';
    if (p === 'correct' && !String(reason || '').trim()) return 'Give a reason for the correction.';
    if (!['win', 'obstacle', 'focus'].every(k => String(review[k] || '').trim()) || !(review.rating >= 1 && review.rating <= 5))
      return 'All four answers are required.';
    const w = state.weekly[week] = state.weekly[week] || {};
    w.review = { ...review, at: now };
    if (p === 'correct') (w.history = w.history || []).push({ at: now, reason: reason.trim() });
    return '';
  }

  // A night is named after the day it started; going to bed after midnight belongs to the evening before.
  const nightOf = now => (minuteOf(now) < 12 * 60 ? L.addDays(dateOf(now), -1) : dateOf(now));

  function goToBed(state, now) {
    const night = nightOf(now);
    if (state.sleep[night]?.bed) return 'Bedtime is already recorded for this night.';
    state.sleep[night] = { ...state.sleep[night], bed: now };
    return '';
  }

  // The night that "I'm awake" would close, if any.
  function wakeNight(state, now) {
    for (const night of [dateOf(now), L.addDays(dateOf(now), -1)]) {
      const s = state.sleep[night];
      if (s?.wake) return null;
      if (s?.bed && now > s.bed && now - s.bed < 18 * 60) return night;
    }
    return minuteOf(now) < 15 * 60 ? L.addDays(dateOf(now), -1) : null;
  }

  function wakeUp(state, now) {
    const night = wakeNight(state, now);
    if (!night || night < L.addDays(state.since, -1)) return 'Wake-up is already recorded.';
    state.sleep[night] = { ...state.sleep[night], wake: now };
    return '';
  }

  // Changing a recorded sleep time needs a reason and is allowed until 24 hours after the following day closes.
  function correctSleep(state, night, bed, wake, now, reason) {
    if (now >= closeAt(state, L.addDays(night, 1)) + CORRECTION) return 'That night is locked.';
    if (!String(reason || '').trim()) return 'Give a reason for the correction.';
    if (bed && wake && !(wake > bed && wake - bed < DAY)) return 'Wake-up must be after bedtime.';
    if ((bed && bed > now) || (wake && wake > now)) return 'Times cannot be in the future.';
    const old = state.sleep[night] || {};
    state.sleep[night] = { bed: bed || undefined, wake: wake || undefined, history: [...(old.history || []), { at: now, reason: reason.trim(), was: { bed: old.bed, wake: old.wake } }] };
    return '';
  }

  function sleepSummary(state, night) {
    const s = state.sleep[night] || {}, plan = bedtime(state, night);
    return {
      bed: s.bed, wake: s.wake,
      minutes: s.bed && s.wake ? s.wake - s.bed : null,
      delay: s.bed && plan.planned ? s.bed - plan.moment : null
    };
  }

  const api = { REASONS, at, dateOf, minuteOf, ensure, bedtime, closeAt, opensAt, currentDay, due, freeze, phase, ratio, status,
    setEntry, setPaused, saveReview, reviewState, weeklyState, saveWeekly, nightOf, goToBed, wakeNight, wakeUp, correctSleep, sleepSummary };
  if (typeof module !== 'undefined') module.exports = api; else root.Tracking = api;
})(this);
