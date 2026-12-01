// Web push without libraries: RFC 8291 (message encryption) and RFC 8292 (VAPID).
// The signing key pair is created on first use and lives only in the database, never in the repository.
const SUBJECT = 'https://ohtani-chart-app.pages.dev';
// Only real push services may be contacted.
const SERVICES = ['web.push.apple.com', 'fcm.googleapis.com', 'updates.push.services.mozilla.com', 'notify.windows.com'];
const EC = { name: 'ECDH', namedCurve: 'P-256' };
const SIGN = { name: 'ECDSA', namedCurve: 'P-256' };

const bytes = text => new TextEncoder().encode(text);
export const b64 = data => btoa(String.fromCharCode(...new Uint8Array(data))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64 = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const join = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
};

async function hkdf(salt, secret, info, length) {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8));
}

export async function encrypt(text, p256dh, auth) {
  const theirs = unb64(p256dh);
  const mine = await crypto.subtle.generateKey(EC, true, ['deriveBits']);
  const minePublic = new Uint8Array(await crypto.subtle.exportKey('raw', mine.publicKey));
  const theirKey = await crypto.subtle.importKey('raw', theirs, EC, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: theirKey }, mine.privateKey, 256));
  const secret = await hkdf(unb64(auth), shared, join(bytes('WebPush: info\0'), theirs, minePublic), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await crypto.subtle.importKey('raw', await hkdf(salt, secret, bytes('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const iv = await hkdf(salt, secret, bytes('Content-Encoding: nonce\0'), 12);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cek, join(bytes(text), new Uint8Array([2]))));
  // Header: salt, record size 4096, then our public key.
  return join(salt, new Uint8Array([0, 0, 16, 0, minePublic.length]), minePublic, sealed);
}

async function vapidKeys(db) {
  const read = () => db.prepare('SELECT public, private FROM push_keys WHERE id = 1').first();
  let row = await read();
  if (!row) {
    const pair = await crypto.subtle.generateKey(SIGN, true, ['sign']);
    await db.prepare('INSERT OR IGNORE INTO push_keys (id, public, private) VALUES (1, ?, ?)')
      .bind(b64(await crypto.subtle.exportKey('raw', pair.publicKey)), JSON.stringify(await crypto.subtle.exportKey('jwk', pair.privateKey))).run();
    row = await read();
  }
  return row;
}

export async function send(db, subscription, message) {
  const keys = await vapidKeys(db);
  const part = value => b64(bytes(JSON.stringify(value)));
  const unsigned = part({ typ: 'JWT', alg: 'ES256' }) + '.' +
    part({ aud: new URL(subscription.endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SUBJECT });
  const signer = await crypto.subtle.importKey('jwk', JSON.parse(keys.private), SIGN, false, ['sign']);
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, signer, bytes(unsigned));
  const res = await fetch(subscription.endpoint, {
    method: 'POST',
    redirect: 'manual',
    headers: {
      authorization: `vapid t=${unsigned}.${b64(signature)}, k=${keys.public}`,
      'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '600', urgency: 'high'
    },
    body: await encrypt(JSON.stringify(message), subscription.p256dh, subscription.auth)
  });
  if (res.status === 404 || res.status === 410) await db.prepare('DELETE FROM push_subs WHERE endpoint = ?').bind(subscription.endpoint).run();
  return res.status;
}

function pushService(endpoint) {
  try {
    const url = new URL(endpoint);
    return url.protocol === 'https:' && !url.port && SERVICES.some(s => url.hostname === s || url.hostname.endsWith('.' + s));
  } catch (e) {
    return false;
  }
}
const validSub = s => s && typeof s.endpoint === 'string' && s.endpoint.length < 2000 && pushService(s.endpoint) &&
  /^[\w-]{87}=?$/.test(s.keys?.p256dh) && /^[\w-]{22}(==)?$/.test(s.keys?.auth);

const lastTest = db => db.prepare('SELECT due, sent, status FROM push_tests ORDER BY id DESC LIMIT 1').first();

/** Requests from the app (sign-in and same-origin are checked by the caller). */
export async function api(method, body, db) {
  if (method === 'GET') return [200, { publicKey: (await vapidKeys(db)).public, test: await lastTest(db) }];
  if (body?.action === 'subscribe') {
    const s = body.subscription;
    if (!validSub(s)) return [400, { error: 'Bad subscription' }];
    await db.prepare('INSERT OR REPLACE INTO push_subs (endpoint, p256dh, auth, created) VALUES (?, ?, ?, ?)')
      .bind(s.endpoint, s.keys.p256dh, s.keys.auth, new Date().toISOString()).run();
    return [200, { ok: true }];
  }
  if (body?.action === 'test') {
    const known = await db.prepare('SELECT endpoint FROM push_subs WHERE endpoint = ?').bind(String(body.endpoint)).first();
    if (!known) return [404, { error: 'This device is not registered' }];
    // Only the newest test waits to be sent.
    await db.batch([
      db.prepare('DELETE FROM push_tests'),
      db.prepare('INSERT INTO push_tests (endpoint, due) VALUES (?, ?)').bind(known.endpoint, new Date().toISOString())
    ]);
    return [200, { ok: true }];
  }
  if (body?.action === 'plan') {
    const items = body.items;
    const text = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max;
    if (!Array.isArray(items) || items.length > 200 ||
      !items.every(r => r && text(r.id, 200) && text(r.title, 100) && text(r.body, 200) && !Number.isNaN(Date.parse(r.due))))
      return [400, { error: 'Bad request' }];
    // Replace what is still waiting. What was already sent stays, so it is never sent twice.
    await db.batch([
      db.prepare("DELETE FROM push_queue WHERE (sent IS NULL AND id NOT LIKE 'snooze|%') OR due < ?").bind(ago(72 * 60)),
      ...items.map(r => db.prepare('INSERT OR IGNORE INTO push_queue (id, due, title, body) VALUES (?, ?, ?, ?)')
        .bind(r.id, new Date(r.due).toISOString(), r.title, r.body))
    ]);
    return [200, { ok: true }];
  }
  if (body?.action === 'snooze') {
    const { id, title, text } = body;
    if (![id, title, text].every(v => typeof v === 'string' && v.length > 0 && v.length <= 200)) return [400, { error: 'Bad request' }];
    const due = new Date(Date.now() + 15 * 60000).toISOString();
    await db.prepare('INSERT OR IGNORE INTO push_queue (id, due, title, body) VALUES (?, ?, ?, ?)')
      .bind('snooze|' + Date.now() + '|' + id.replace(/^(snooze\|\d+\|)+/, ''), due, title, text).run();
    return [200, { ok: true }];
  }
  return [400, { error: 'Bad request' }];
}

const ago = minutes => new Date(Date.now() - minutes * 60000).toISOString();

/** Run by the Worker's timer every minute. */
export async function sendDue(db) {
  if (!(await sendTest(db))) await sendReminder(db);
}

// One reminder per run, to stay inside the free plan's processing time.
async function sendReminder(db) {
  // Anything over half an hour late is no longer useful.
  const late = await db.prepare("UPDATE push_queue SET sent = ?, status = 'too late' WHERE sent IS NULL AND due < ?").bind(new Date().toISOString(), ago(30)).run();
  const next = await db.prepare('SELECT id, title, body FROM push_queue WHERE sent IS NULL AND due <= ? ORDER BY due LIMIT 1').bind(new Date().toISOString()).first();
  if (!next) return late;
  const claim = await db.prepare('UPDATE push_queue SET sent = ? WHERE id = ? AND sent IS NULL').bind(new Date().toISOString(), next.id).run();
  if (!claim.meta.changes) return;
  // Reminders go to the iPhone only: the most recently opened registration, so none arrives twice.
  const { results } = await db.prepare("SELECT endpoint, p256dh, auth FROM push_subs WHERE endpoint LIKE 'https://web.push.apple.com/%' ORDER BY created DESC LIMIT 1").all();
  const statuses = [];
  for (const subscription of results) {
    try {
      statuses.push(await send(db, subscription, { title: next.title, body: next.body, id: next.id }));
    } catch (e) {
      statuses.push('error: ' + String(e.message).slice(0, 100));
    }
  }
  await db.prepare('UPDATE push_queue SET status = ? WHERE id = ?').bind(statuses.join(', ') || 'no devices', next.id).run();
}

async function sendTest(db) {
  const test = await db.prepare('SELECT id, endpoint FROM push_tests WHERE sent IS NULL AND due <= ? LIMIT 1').bind(new Date().toISOString()).first();
  if (!test) return false;
  // Claim it first, so it can never be sent twice.
  const claim = await db.prepare('UPDATE push_tests SET sent = ? WHERE id = ? AND sent IS NULL').bind(new Date().toISOString(), test.id).run();
  if (!claim.meta.changes) return true;
  const subscription = await db.prepare('SELECT endpoint, p256dh, auth FROM push_subs WHERE endpoint = ?').bind(test.endpoint).first();
  let status = 'not registered';
  if (subscription) {
    try {
      status = String(await send(db, subscription, { title: 'Goal Chart', body: 'Test notification: reminders can reach this device.' }));
    } catch (e) {
      status = 'error: ' + String(e.message).slice(0, 200);
    }
  }
  await db.prepare('UPDATE push_tests SET status = ? WHERE id = ?').bind(status, test.id).run();
  return true;
}
