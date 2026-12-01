const test = require('node:test');
const assert = require('node:assert');
const L = require('../app/logic.js');
const T = require('../app/tracking.js');

// Made-up data only.
const MON = '2026-01-05', TUE = '2026-01-06', SUN = '2026-01-11';
const m = (date, t) => T.at(date, L.toMin(t));
const every = (a, b) => [0, 1, 2, 3, 4, 5, 6].map(day => ({ day, start: L.toMin(a), end: L.toMin(b) }));
const water = { id: 'w', name: 'Water', mode: 'number', target: 8, freq: 'daily' };

function make(sleepStart = '23:00') {
  const s = L.empty();
  s.items.s = { id: 's', title: 'Sleep', type: 'sleep', kind: 'fixed', slots: every(sleepStart, '07:00') };
  s.actions.w = water;
  return T.ensure(s, MON);
}

test('review opens 90 minutes before bedtime and closes at bedtime', () => {
  const s = make();
  assert.equal(T.opensAt(s, MON), m(MON, '21:30'));
  assert.equal(T.reviewState(s, MON, m(MON, '21:00')), 'waiting');
  assert.equal(T.reviewState(s, MON, m(MON, '22:00')), 'open');
  assert.equal(T.reviewState(s, MON, m(MON, '23:00')), 'missed');
});

test('a busy slot moves the review to the nearest free time', () => {
  const s = make();
  s.items.c = { id: 'c', title: 'Class', kind: 'fixed', slots: every('21:00', '22:00') };
  assert.equal(T.opensAt(s, MON), m(MON, '22:00'));
});

test('bedtime after midnight keeps the day open', () => {
  const s = make('00:30');
  assert.equal(T.closeAt(s, MON), m(TUE, '00:30'));
  assert.equal(T.currentDay(s, m(TUE, '00:15')), MON);
  assert.equal(T.currentDay(s, m(TUE, '00:45')), TUE);
});

test('open, then missed, correction with reason for 24 hours, then locked', () => {
  const s = make();
  assert.equal(T.status(s, MON, water, m(MON, '12:00')), 'pending');
  assert.equal(T.status(s, MON, water, m(MON, '23:00')), 'missed');
  assert.match(T.setEntry(s, MON, water, { value: 8 }, m(TUE, '09:00'), ''), /reason/);
  assert.equal(T.setEntry(s, MON, water, { value: 5 }, m(TUE, '09:00'), 'forgot to tick'), '');
  assert.equal(T.status(s, MON, water, m(TUE, '09:00')), 'partial');
  assert.equal(s.log[MON].history.length, 1);
  assert.match(T.setEntry(s, MON, water, { value: 8 }, m(TUE, '23:00'), 'late'), /locked/);
  assert.match(T.setEntry(s, TUE, water, { value: 1 }, m(MON, '10:00')), /not started/);
});

test('paused days are not missed', () => {
  const s = make();
  T.setPaused(s, MON, true, m(MON, '10:00'));
  assert.equal(T.status(s, MON, water, m(TUE, '10:00')), 'paused');
  assert.equal(T.reviewState(s, MON, m(TUE, '10:00')), 'none');
});

test('finished days keep their action list when actions change later', () => {
  const s = make();
  T.freeze(s, m(TUE, '10:00'));
  s.actions.x = { id: 'x', name: 'New', mode: 'check', freq: 'daily' };
  assert.deepEqual(T.due(s, MON).map(a => a.id), ['w']);
  assert.deepEqual(T.due(s, TUE).map(a => a.id), ['w', 'x']);
});

test('daily and weekly reviews check their inputs', () => {
  const s = make();
  assert.match(T.saveReview(s, MON, { mood: 3, energy: 3 }, m(MON, '12:00')), /not open/);
  assert.match(T.saveReview(s, MON, { mood: 3 }, m(MON, '22:00')), /energy/);
  assert.equal(T.saveReview(s, MON, { mood: 3, energy: 4 }, m(MON, '22:00')), '');
  const w = { win: 'a', obstacle: 'b', focus: 'c', rating: 4 };
  assert.match(T.saveWeekly(s, MON, w, m(TUE, '22:00')), /not open/);
  assert.match(T.saveWeekly(s, MON, { ...w, focus: ' ' }, m(SUN, '22:00')), /required/);
  assert.equal(T.saveWeekly(s, MON, w, m(SUN, '22:00')), '');
  assert.equal(T.weeklyState(s, MON, m(SUN, '23:30')), 'done');
});

test('sleep is recorded across midnight and corrections are marked', () => {
  const s = make();
  assert.equal(T.goToBed(s, m(TUE, '00:10')), '');
  assert.equal(T.wakeUp(s, m(TUE, '07:10')), '');
  const got = T.sleepSummary(s, MON);
  assert.equal(got.minutes, 420);
  assert.equal(got.delay, 70);
  assert.match(T.wakeUp(s, m(TUE, '08:00')), /already/);
  assert.match(T.correctSleep(s, MON, got.bed, got.wake, m(TUE, '09:00'), ''), /reason/);
  assert.equal(T.correctSleep(s, MON, m(MON, '23:30'), got.wake, m(TUE, '09:00'), 'tapped late'), '');
  assert.equal(s.sleep[MON].history.length, 1);
});
