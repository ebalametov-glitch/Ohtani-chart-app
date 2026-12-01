import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker from '../server/worker.js';

// Stand-ins for Cloudflare: an in-memory database and a throwaway signing key.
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
  return { prepare, batch: async list => Promise.all(list.map(s => s.run())) };
}

const { publicKey, privateKey } = await crypto.subtle.generateKey(
  { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...(await crypto.subtle.exportKey('jwk', publicKey)), kid: 'k1' };
globalThis.fetch = async () => new Response(JSON.stringify({ keys: [jwk] }));

const b64 = x => Buffer.from(x).toString('base64url');
async function token(claims = {}) {
  const body = b64(JSON.stringify({ alg: 'RS256', kid: 'k1' })) + '.' + b64(JSON.stringify({
    iss: 'https://team.example', aud: ['aud1'], email: 'me@example.com', exp: Date.now() / 1000 + 60, ...claims }));
  return body + '.' + b64(Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', privateKey, new TextEncoder().encode(body))));
}
const env = { TEAM_DOMAIN: 'https://team.example', POLICY_AUD: 'aud1', ALLOWED_EMAIL: 'me@example.com', DB: d1() };
const data = { version: 1, goals: [], areas: {}, actions: {}, items: {} };
const call = async (method, body, jwt, e = env, origin = 'https://app.example') => worker.fetch(new Request('https://app.example/api/state', {
  method, body: body && JSON.stringify(body),
  headers: { origin, 'content-type': 'application/json', ...(jwt ? { 'cf-access-jwt-assertion': jwt } : {}) }
}), e);

test('refuses without a valid sign-in, and when sign-in is not set up', async () => {
  assert.equal((await call('GET')).status, 403);
  assert.equal((await call('GET', null, await token({ email: 'other@example.com' }))).status, 403);
  assert.equal((await call('GET', null, await token({ aud: ['x'] }))).status, 403);
  assert.equal((await call('GET', null, await token({ exp: 1 }))).status, 403);
  assert.equal((await call('GET', null, (await token()).slice(0, -8) + 'AAAAAAAA')).status, 403);
  assert.equal((await call('GET', null, await token(), { DB: env.DB })).status, 403);
});

test('stores data, rejects a stale write and a foreign page', async () => {
  const jwt = await token();
  assert.deepEqual(await (await call('GET', null, jwt)).json(), { version: 0, data: null });
  assert.deepEqual(await (await call('PUT', { baseVersion: 0, data }, jwt)).json(), { version: 1 });
  assert.equal((await call('PUT', { baseVersion: 0, data }, jwt)).status, 409);
  assert.deepEqual(await (await call('PUT', { baseVersion: 1, data }, jwt)).json(), { version: 2 });
  assert.equal((await call('PUT', { baseVersion: 1, data }, jwt)).status, 409);
  assert.equal((await call('PUT', { baseVersion: 2, data }, jwt, env, 'https://evil.example')).status, 403);
  assert.equal((await call('PUT', { baseVersion: 2, data: { x: 1 } }, jwt)).status, 400);
});

test('the Pages entry uses the same sign-in check', async () => {
  const { onRequest } = await import('../functions/api/state.js');
  const request = headers => new Request('https://app.example/api/state', { headers });
  assert.equal((await onRequest({ request: request({}), env })).status, 403);
  assert.equal((await onRequest({ request: request({ 'cf-access-jwt-assertion': await token() }), env })).status, 200);
});
