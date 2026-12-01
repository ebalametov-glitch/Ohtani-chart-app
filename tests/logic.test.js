const test = require('node:test');
const assert = require('node:assert');
const L = require('../app/logic.js');

// Made-up data only. Never put real goals or schedules in tests.
const item = (id, slots, extra = {}) => ({ id, title: id, kind: 'fixed', slots, ...extra });
const slot = (day, a, b) => ({ day, start: L.toMin(a), end: L.toMin(b) });
const withItems = (...items) => ({ ...L.empty(), items: Object.fromEntries(items.map(i => [i.id, i])) });
const MON = '2026-01-05';

test('week starts on Monday', () => {
  assert.equal(L.weekday(MON), 0);
  assert.equal(L.monday('2026-01-11'), MON);
});

test('overnight sleep carries into the next day, also Sunday to Monday', () => {
  const s = withItems(item('sleep', [slot(6, '22:00', '07:00')]));
  assert.deepEqual(L.occurrences(s, '2026-01-12').map(o => [o.from, o.to]), [[0, 420]]);
  assert.equal(L.conflicts(s, item('run', [slot(0, '06:30', '07:30')])).length, 1);
  assert.equal(L.conflicts(s, item('run', [slot(0, '07:00', '08:00')])).length, 0);
});

test('fixed items clash, background items never do', () => {
  const s = withItems(item('work', [slot(0, '09:00', '17:00')]));
  assert.equal(L.conflicts(s, item('gym', [slot(0, '16:30', '18:00')])).length, 1);
  assert.equal(L.conflicts(s, item('water', [slot(0, '10:00', '10:30')], { kind: 'background' })).length, 0);
});

test('offers the nearest free slot of the same length', () => {
  const s = withItems(item('work', [slot(0, '09:00', '17:00')]));
  const got = L.nearestFree(s, item('gym', []), slot(0, '16:30', '18:00'));
  assert.deepEqual(got, slot(0, '17:00', '18:30'));
  assert.ok(L.freeSlots(s, item('gym', []), 0, 60).every(x => x.end <= 540 || x.start >= 1020));
});

test('one-off change affects only that date', () => {
  const s = withItems(
    item('gym', [slot(0, '20:00', '21:00')], { skips: [MON] }),
    item('once', [slot(0, '18:00', '19:00')], { date: MON }));
  assert.deepEqual(L.occurrences(s, MON).map(o => o.item.id), ['once']);
  assert.deepEqual(L.occurrences(s, '2026-01-12').map(o => o.item.id), ['gym']);
});

test('free time counts overlaps once and ignores background', () => {
  const s = withItems(item('a', [slot(0, '09:00', '11:00')]), item('b', [slot(0, '10:00', '12:00')]),
    item('w', [slot(0, '13:00', '14:00')], { kind: 'background' }));
  assert.equal(L.freeMinutes(s, MON), 1440 - 180);
  assert.equal(L.clashes(s, MON).length, 2);
});

test('shared actions are linked and scheduled actions count on their day', () => {
  const s = withItems(item('gym', [slot(0, '20:00', '21:00')], { actionId: 'g' }));
  s.actions = { g: { id: 'g', freq: 'schedule' }, w: { id: 'w', freq: 'daily' }, k: { id: 'k', freq: 'weekly' } };
  s.areas = { x: { id: 'x', actionIds: ['g'] } };
  s.goals = [{ areaIds: ['x'] }, { areaIds: ['x'] }];
  assert.equal(L.actionGoals(s, 'g').length, 2);
  assert.deepEqual(L.actionsOn(s, MON).map(a => a.id), ['g', 'w']);
  assert.deepEqual(L.actionsOn(s, '2026-01-06').map(a => a.id), ['w']);
  L.deleteAction(s, 'g');
  assert.deepEqual(s.areas.x.actionIds, [null]);
  assert.equal(s.items.gym.actionId, undefined);
});

test('a damaged backup is rejected', () => {
  assert.ok(L.validate(L.empty()));
  assert.ok(!L.validate({ version: 1 }));
  assert.ok(!L.validate({ ...L.empty(), goals: [{ areaIds: ['missing'] }] }));
});

test('schedule items get stable, distinct colours; the same name shares one', () => {
  const L = require('../app/logic.js');
  const item = (id, title, color) => ({ id, title, color, slots: [] });
  const map = L.colors({ a: item('a', 'Gym'), b: item('b', 'Work', 0), c: item('c', 'gym '), d: item('d', 'Sleep') });
  require('node:assert').deepEqual([map.a, map.b, map.c, map.d], [1, 0, 1, 2]);
});
