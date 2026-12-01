const test = require('node:test');
const assert = require('node:assert');
const L = require('../app/logic.js');
const T = require('../app/tracking.js');
const R = require('../app/report.js');

// Made-up data only. 2026-01-05 is a Monday.
function setup() {
  const state = T.ensure(L.empty(), '2026-01-05');
  state.actions = {
    r: { id: 'r', name: 'Read', mode: 'check', freq: 'daily', successPct: 80 },
    w: { id: 'w', name: 'Water', mode: 'number', target: 8, freq: 'daily', successPct: 80 },
    g: { id: 'g', name: 'Run', mode: 'check', freq: 'weekly', perWeek: 2, successPct: 100 }
  };
  const set = (d, entries, extra) => { state.log[d] = { entries, ...extra }; };
  set('2026-01-05', { r: { status: 'done' }, w: { value: 4 }, g: { status: 'done' } }, { review: { reasons: { w: 'forgot' } } });
  set('2026-01-06', { w: { value: 8 } }, { review: { reasons: { r: 'time', w: 'time' } } });
  set('2026-01-07', {}, { paused: true });
  return state;
}
const noon = d => T.at(d, 720);

test('day squares and score: partial counts as its share, paused days do not count', () => {
  const state = setup(), now = noon('2026-01-08');
  const strip = R.strip(state, state.actions.r, now);
  assert.deepEqual(strip.slice(0, 5).map(x => x.state), ['done', 'missed', 'paused', 'pending', 'upcoming']);
  assert.equal(strip.length, 3 + 1 + 7);
  const read = R.score(state, state.actions.r, now);
  assert.deepEqual([read.count, read.rate, read.below, read.needed], [2, 0.5, true, 3]);
  assert.equal(R.score(state, state.actions.w, now).rate, 0.75);
  assert.equal(R.level(read), 'bad');
});

test('weekly actions are judged only when the week is over or already met', () => {
  const state = setup(), run = state.actions.g;
  assert.equal(R.score(state, run, noon('2026-01-08')).rate, null);
  const s = R.score(state, run, noon('2026-01-13'));
  assert.deepEqual([s.count, s.rate, s.needed], [1, 0.5, null]);
});

test('days before an action was added are not counted against it', () => {
  const state = setup();
  state.actions.n = { id: 'n', name: 'New', mode: 'check', freq: 'daily', successPct: 80, created: '2026-01-08' };
  assert.equal(R.dayState(state, state.actions.n, '2026-01-06', noon('2026-01-09')), 'off');
  assert.equal(R.score(state, state.actions.n, noon('2026-01-09')).count, 1);
});

test('furthest below target, miss reasons and monthly export', () => {
  const state = setup(), now = noon('2026-01-08');
  assert.deepEqual(R.worst(state, ['w', 'r'], now).map(x => x.action.id), ['r', 'w']);
  assert.deepEqual(R.pareto(state, ['r', 'w']), [{ reason: 'time', count: 2, cumulative: 67 }, { reason: 'forgot', count: 1, cumulative: 100 }]);
  state.actions.r.name = '=SUM(A1)';
  assert.equal(R.monthDays('2026-02').length, 28);
  assert.equal(R.monthDays('2026-12').length, 31);
  const csv = R.monthCsv(state, '2026-01', ['r', 'w'], now);
  assert.ok(csv.includes('"\'=SUM(A1)","80%","50%","2 day(s)"'), csv.split('\r\n')[1]);
});
