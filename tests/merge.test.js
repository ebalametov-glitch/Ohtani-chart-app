const test = require('node:test');
const assert = require('node:assert');
const { merge } = require('../app/merge.js');
const L = require('../app/logic.js');

// Made-up data only.
const base = () => ({ ...L.empty(), since: '2026-01-05', goals: [{ id: 'g', name: 'Goal', areaIds: [null] }],
  actions: { a: { id: 'a', name: 'A' }, b: { id: 'b', name: 'B' } }, log: {} });

test('ticks from two devices on the same day are both kept', () => {
  const b = base(), mine = base(), theirs = base();
  mine.log['2026-01-05'] = { entries: { a: { status: 'done' } }, history: [{ at: 2, what: 'a' }] };
  theirs.log['2026-01-05'] = { entries: { b: { value: 3 } }, history: [{ at: 1, what: 'b' }] };
  const got = merge(b, mine, theirs).log['2026-01-05'];
  assert.deepEqual(Object.keys(got.entries).sort(), ['a', 'b']);
  assert.deepEqual(got.history.map(x => x.at), [1, 2]);
});

test('a deletion is kept, and goals added on both devices survive', () => {
  const b = base(), mine = base(), theirs = base();
  delete mine.actions.b;
  mine.goals.push({ id: 'm', name: 'Mine', areaIds: [] });
  theirs.goals.push({ id: 't', name: 'Theirs', areaIds: [] });
  const got = merge(b, mine, theirs);
  assert.deepEqual(Object.keys(got.actions), ['a']);
  assert.deepEqual(got.goals.map(g => g.id).sort(), ['g', 'm', 't']);
});

test('a new empty device takes the server data and its start date', () => {
  const theirs = base(), mine = { ...L.empty(), since: '2026-02-01', log: {} };
  const got = merge(undefined, mine, theirs);
  assert.equal(got.since, '2026-01-05');
  assert.equal(got.goals.length, 1);
  assert.ok(L.validate(got));
});
