import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { api } from '../server/suggest.js';

const raw = new DatabaseSync(':memory:');
raw.exec(readFileSync(new URL('../server/schema.sql', import.meta.url), 'utf8'));
const db = { prepare: sql => { let a = []; const s = { bind: (...x) => { a = x; return s; },
  all: async () => ({ results: raw.prepare(sql).all(...a) }), run: async () => ({ meta: { changes: Number(raw.prepare(sql).run(...a).changes) } }) }; return s; } };
const add = (title, body) => raw.prepare("INSERT INTO suggestions (created, kind, title, body) VALUES (?, 'daily', ?, ?)").run(new Date().toISOString(), title, body);

test('suggestions can be listed, edited, accepted or rejected once', async () => {
  add('Move gym', 'Try 19:00'); add('Sleep', 'Bed earlier');
  assert.equal((await api('GET', null, db))[1].items.length, 2);
  assert.equal((await api('POST', { action: 'decide', id: 1, status: 'accepted', body: 'Try 18:30', note: 'ok' }, db))[0], 200);
  assert.equal((await api('POST', { action: 'decide', id: 1, status: 'rejected' }, db))[0], 404);
  assert.equal((await api('POST', { action: 'decide', id: 2, status: 'rejected', note: 'no' }, db))[0], 200);
  const items = (await api('GET', null, db))[1].items;
  assert.deepEqual(items.map(i => [i.status, i.body]), [['rejected', 'Bed earlier'], ['accepted', 'Try 18:30']]);
  assert.equal((await api('POST', { action: 'decide', id: 'x', status: 'accepted' }, db))[0], 400);
  assert.equal((await api('POST', { action: 'decide', id: 1, status: 'deleted' }, db))[0], 400);
});
