const test = require('node:test');
const assert = require('node:assert');
const T = require('../app/tracking.js');
const R = require('../app/remind.js');

// Made-up week: sleep 23:00-07:00, gym at 20:00, ten glasses of water.
const every = (start, end) => [0, 1, 2, 3, 4, 5, 6].map(day => ({ day, start, end }));
const make = (extra = {}) => ({
  version: 1, goals: [], areas: {}, since: '2030-01-01', log: {}, weekly: {}, sleep: {},
  actions: {
    g: { id: 'g', name: 'Gym', mode: 'check', freq: 'schedule' },
    w: { id: 'w', name: 'Water', mode: 'number', target: 10, unit: 'glasses', freq: 'daily' },
    s: { id: 's', name: 'Sleep', mode: 'check', freq: 'schedule' },
    r: { id: 'r', name: 'Reading', mode: 'number', target: 10, unit: 'pages', freq: 'daily' }
  },
  items: {
    gi: { id: 'gi', title: 'Gym', kind: 'fixed', type: 'normal', actionId: 'g', slots: every(1200, 1320) },
    si: { id: 'si', title: 'Sleep', kind: 'fixed', type: 'sleep', actionId: 's', slots: every(1380, 420) }
  },
  ...extra
});
const D = '2030-01-02'; // a Wednesday
const clock = r => require('../app/logic.js').toTime(T.minuteOf(r.when));
const of = (list, kind) => list.filter(r => r.id.split('|')[1] === kind);

test('gym, bedtime, reviews and water, within the limit and outside sleep', () => {
  const list = R.day(make(), D);
  assert.equal(list.length, 8);
  assert.deepEqual(of(list, 'action').map(clock), ['19:30']);
  assert.deepEqual(of(list, 'check').map(clock), ['22:00']);
  assert.deepEqual(of(list, 'bed').map(clock), ['22:30']);
  assert.deepEqual(of(list, 'analyze').map(clock), ['21:00']);
  assert.deepEqual(of(list, 'review').map(clock), ['22:00', '22:45']); // moved clear of the gym
  assert.equal(of(list, 'water').length, 2);
  assert.ok(list.every(r => T.minuteOf(r.when) >= 420 && T.minuteOf(r.when) < 1380));
  const all = R.day(make({ reminders: { limit: 20 } }), D);
  assert.equal(of(all, 'water').length, 10);
  assert.ok(!all.some(r => r.title === 'Reading'));
});

test('what is done is not reminded; paused days and the off switch are silent', () => {
  const state = make({ reminders: { limit: 20 } });
  state.log[D] = { entries: { g: { status: 'done' }, w: { value: 3 } } };
  const list = R.plan(state, T.at(D, 0)).filter(r => r.id.startsWith(D));
  assert.equal(of(list, 'action').length + of(list, 'check').length, 0);
  assert.equal(of(list, 'water').length, 7);
  state.log[D].paused = true;
  assert.equal(R.plan(state, T.at(D, 0)).filter(r => r.id.startsWith(D)).length, 0);
  assert.equal(R.plan(make({ reminders: { on: false } }), T.at(D, 0)).length, 0);
});

test('a late glass spreads the rest again, the same way every time', () => {
  const state = make({ reminders: { limit: 20 } });
  state.log[D] = { entries: { w: { value: 2, at: T.at(D, 15 * 60) } } };
  const times = of(R.day(state, D), 'water').filter(r => !r.done).map(r => r.when);
  assert.equal(times.length, 8);
  assert.ok(times[0] > T.at(D, 15 * 60) + 20 && times.at(-1) <= T.at(D, 22 * 60));
  assert.deepEqual(of(R.day(state, D), 'water').filter(r => !r.done).map(r => r.when), times);
});

test('background items remind at their exact time, and ids stay unique across the week', () => {
  const state = make();
  state.items.b = { id: 'b', title: 'Vitamins', kind: 'background', type: 'normal', slots: every(600, 630) };
  const list = R.plan(state, T.at(D, 0));
  assert.ok(list.some(r => r.title === 'Vitamins' && clock(r) === '10:00'));
  assert.equal(new Set(list.map(r => r.id)).size, list.length);
  assert.ok(list.some(r => r.title === 'Daily and weekly review'));
});
