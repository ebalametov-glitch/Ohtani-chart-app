// Sync API. Cloudflare Access signs the user in; this code checks Access's token again
// and refuses everything if sign-in is not set up.
// Settings (dashboard only, never in the repository): TEAM_DOMAIN, POLICY_AUD, ALLOWED_EMAIL.
import * as push from './push.js';
import * as suggest from './suggest.js';

const MAX_BYTES = 1_500_000;
const KEEP_VERSIONS = 50;
let keyCache = { url: '', at: 0, keys: [] };

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }
});
const decode = part => Uint8Array.from(atob(part.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const parsePart = part => JSON.parse(new TextDecoder().decode(decode(part)));

async function publicKeys(team, kid) {
  const url = team + '/cdn-cgi/access/certs';
  const fresh = keyCache.url === url && Date.now() - keyCache.at < 3600_000 && keyCache.keys.some(k => k.kid === kid);
  if (!fresh) {
    const res = await fetch(url);
    if (!res.ok) throw new Error('certs');
    keyCache = { url, at: Date.now(), keys: (await res.json()).keys };
  }
  return keyCache.keys;
}

async function signedIn(request, env) {
  const { TEAM_DOMAIN, POLICY_AUD, ALLOWED_EMAIL } = env;
  const token = request.headers.get('cf-access-jwt-assertion');
  if (!TEAM_DOMAIN || !POLICY_AUD || !ALLOWED_EMAIL || !token) return false;
  try {
    const team = TEAM_DOMAIN.replace(/\/+$/, '');
    const [head, body, signature] = token.split('.');
    const header = parsePart(head), claims = parsePart(body);
    if (header.alg !== 'RS256') return false;
    const jwk = (await publicKeys(team, header.kid)).find(k => k.kid === header.kid);
    if (!jwk) return false;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, decode(signature), new TextEncoder().encode(head + '.' + body));
    const audiences = [].concat(claims.aud);
    return valid && claims.iss === team && audiences.includes(POLICY_AUD) && claims.exp * 1000 > Date.now() &&
      String(claims.email).toLowerCase() === ALLOWED_EMAIL.toLowerCase();
  } catch (e) {
    return false;
  }
}

const looksLikeData = d => d && d.version === 1 && Array.isArray(d.goals) &&
  ['areas', 'actions', 'items'].every(k => d[k] && typeof d[k] === 'object');

const current = async db => {
  const row = await db.prepare('SELECT version, data FROM state WHERE id = 1').first();
  return row ? { version: row.version, data: JSON.parse(row.data) } : { version: 0, data: null };
};

export default {
  // The Worker is also the timer: Pages cannot run on a schedule.
  async scheduled(event, env) {
    await push.sendDue(env.DB);
  },

  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (!(await signedIn(request, env))) return json({ error: 'Not signed in' }, 403);
    const ownPage = () => request.headers.get('origin') === url.origin && String(request.headers.get('content-type')).startsWith('application/json');
    if (url.pathname === '/api/suggestions') {
      let body = null;
      if (request.method === 'POST') {
        if (!ownPage()) return json({ error: 'Refused' }, 403);
        try { body = JSON.parse(await request.text()); } catch (e) { return json({ error: 'Bad request' }, 400); }
      } else if (request.method !== 'GET') return json({ error: 'Method not allowed' }, 405);
      const [status, reply] = await suggest.api(request.method, body, env.DB);
      return json(reply, status);
    }
    if (url.pathname === '/api/push') {
      let body = null;
      if (request.method === 'POST') {
        if (!ownPage()) return json({ error: 'Refused' }, 403);
        const text = await request.text();
        if (text.length > 60000) return json({ error: 'Too large' }, 413);
        try { body = JSON.parse(text); } catch (e) { return json({ error: 'Bad request' }, 400); }
      } else if (request.method !== 'GET') return json({ error: 'Method not allowed' }, 405);
      const [status, reply] = await push.api(request.method, body, env.DB);
      return json(reply, status);
    }
    if (url.pathname !== '/api/state') return json({ error: 'Not found' }, 404);
    if (request.method === 'GET') return json(await current(env.DB));
    if (request.method !== 'PUT') return json({ error: 'Method not allowed' }, 405);

    // Only this app's own pages may write.
    if (!ownPage())
      return json({ error: 'Refused' }, 403);
    const text = await request.text();
    if (new TextEncoder().encode(text).length > MAX_BYTES) return json({ error: 'Too large' }, 413);
    let body;
    try { body = JSON.parse(text); } catch (e) { return json({ error: 'Bad request' }, 400); }
    if (!Number.isInteger(body.baseVersion) || !looksLikeData(body.data)) return json({ error: 'Bad request' }, 400);

    const data = JSON.stringify(body.data), now = new Date().toISOString(), next = body.baseVersion + 1;
    // Write only if nobody else has written since this device last read.
    const result = body.baseVersion === 0
      ? await env.DB.prepare('INSERT OR IGNORE INTO state (id, version, data, updated) VALUES (1, 1, ?, ?)').bind(data, now).run()
      : await env.DB.prepare('UPDATE state SET version = ?, data = ?, updated = ? WHERE id = 1 AND version = ?').bind(next, data, now, body.baseVersion).run();
    if (!result.meta.changes) return json(await current(env.DB), 409);
    await env.DB.batch([
      env.DB.prepare('INSERT OR REPLACE INTO state_history (version, data, updated) VALUES (?, ?, ?)').bind(next, data, now),
      env.DB.prepare('DELETE FROM state_history WHERE version <= ?').bind(next - KEEP_VERSIONS)
    ]);
    return json({ version: next });
  }
};
