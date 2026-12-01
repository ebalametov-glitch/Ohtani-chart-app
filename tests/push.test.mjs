import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { createECDH, createDecipheriv, createPublicKey, hkdfSync, randomBytes, verify } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { api, sendDue } from '../server/push.js';
import worker from '../server/worker.js';

function d1() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../server/schema.sql', import.meta.url), 'utf8'));
  const prepare = sql => {
    let args = [];
    const stmt = {
      bind: (...a) => { args = a; return stmt; },
      first: async () => db.prepare(sql).get(...args) || null,
      all: async () => ({ results: db.prepare(sql).all(...args) }),
      run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } })
    };
    return stmt;
  };
  return { prepare, batch: async list => { for (const s of list) await s.run(); } };
}

// A pretend phone, decrypting with Node's own crypto rather than the code under test.
const phone = createECDH('prime256v1');
phone.generateKeys();
const auth = randomBytes(16);
const subscription = { endpoint: 'https://web.push.apple.com/abc', keys: { p256dh: phone.getPublicKey().toString('base64url'), auth: auth.toString('base64url') } };

function decrypt(body) {
  const salt = body.subarray(0, 16), length = body[20], theirs = body.subarray(21, 21 + length), sealed = body.subarray(21 + length);
  const h = (s, ikm, info, n) => Buffer.from(hkdfSync('sha256', ikm, s, info, n));
  const secret = h(auth, phone.computeSecret(theirs), Buffer.concat([Buffer.from('WebPush: info\0'), phone.getPublicKey(), theirs]), 32);
  const decipher = createDecipheriv('aes-128-gcm', h(salt, secret, 'Content-Encoding: aes128gcm\0', 16), h(salt, secret, 'Content-Encoding: nonce\0', 12));
  decipher.setAuthTag(sealed.subarray(-16));
  const plain = Buffer.concat([decipher.update(sealed.subarray(0, -16)), decipher.final()]);
  assert.equal(plain.at(-1), 2);
  return JSON.parse(plain.subarray(0, -1));
}

test('only real push services are accepted', async () => {
  const db = d1();
  for (const endpoint of ['http://web.push.apple.com/a', 'https://evil.example/a', 'https://web.push.apple.com.evil.example/a', 'https://fcm.googleapis.com:8443/a'])
    assert.equal((await api('POST', { action: 'subscribe', subscription: { ...subscription, endpoint } }, db))[0], 400, endpoint);
  assert.equal((await api('POST', { action: 'subscribe', subscription }, db))[0], 200);
  assert.equal((await api('POST', { action: 'test', endpoint: 'https://web.push.apple.com/other' }, db))[0], 404);
});

test('a queued test is sent once, signed and readable only by the device', async () => {
  const db = d1(), sent = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => { sent.push({ url, ...options }); return new Response(null, { status: 201 }); };
  try {
    const [, { publicKey }] = await api('GET', null, db);
    assert.equal((await api('GET', null, db))[1].publicKey, publicKey);
    await api('POST', { action: 'subscribe', subscription }, db);
    await api('POST', { action: 'test', endpoint: subscription.endpoint }, db);
    await sendDue(db);
    await sendDue(db);
    assert.equal(sent.length, 1);
    assert.equal((await api('GET', null, db))[1].test.status, '201');
    assert.match(decrypt(Buffer.from(sent[0].body)).body, /Test notification/);

    const [, token, k] = sent[0].headers.authorization.match(/^vapid t=(.+), k=(.+)$/);
    assert.equal(k, publicKey);
    const [head, claims, signature] = token.split('.');
    const raw = Buffer.from(publicKey, 'base64url');
    const key = createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: raw.subarray(1, 33).toString('base64url'), y: raw.subarray(33).toString('base64url') } });
    assert.ok(verify('sha256', Buffer.from(head + '.' + claims), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url')));
    assert.equal(JSON.parse(Buffer.from(claims, 'base64url')).aud, 'https://web.push.apple.com');
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('a device the service no longer knows is forgotten', async () => {
  const db = d1(), realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(null, { status: 410 });
  try {
    await api('POST', { action: 'subscribe', subscription }, db);
    await api('POST', { action: 'test', endpoint: subscription.endpoint }, db);
    await sendDue(db);
    assert.equal((await api('POST', { action: 'test', endpoint: subscription.endpoint }, db))[0], 404);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('queued reminders are sent once, late ones dropped, a new plan replaces the old', async () => {
  const db = d1(), sent = [], realFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => { sent.push(options); return new Response(null, { status: 201 }); };
  const item = (id, minutes) => ({ id, title: id, body: 'x', due: new Date(Date.now() + minutes * 60000).toISOString() });
  const plan = items => api('POST', { action: 'plan', items }, db);
  try {
    await api('POST', { action: 'subscribe', subscription }, db);
    assert.equal((await plan([item('old', -60), item('now', -1), item('later', 60)]))[0], 200);
    await sendDue(db);
    await plan([item('now', -1), item('other', 60)]);
    await sendDue(db);
    assert.deepEqual(sent.map(o => decrypt(Buffer.from(o.body)).id), ['now']);
    assert.equal((await api('POST', { action: 'snooze', id: 'now', title: 't', text: 'x' }, db))[0], 200);
    await plan([]);
    const left = (await db.prepare("SELECT id FROM push_queue WHERE sent IS NULL").all()).results;
    assert.equal(left.length, 1);
    assert.match(left[0].id, /^snooze\|\d+\|now$/);
    assert.equal((await plan([{ id: 'bad' }]))[0], 400);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('the notification address needs sign-in', async () => {
  assert.equal((await worker.fetch(new Request('https://app.example/api/push'), { DB: d1() })).status, 403);
});
