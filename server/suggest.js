// Claude's suggestions. Claude writes rows with the Cloudflare connector; the app only reads and decides.
const STATUSES = ['accepted', 'rejected'];
const text = (v, max) => typeof v === 'string' && v.length <= max;

export async function api(method, body, db) {
  if (method === 'GET') {
    const { results } = await db.prepare("SELECT id, created, kind, title, body, status, note FROM suggestions WHERE status = 'new' OR decided > ? ORDER BY id DESC LIMIT 60")
      .bind(new Date(Date.now() - 30 * 86400000).toISOString()).all();
    return [200, { items: results }];
  }
  const id = Number(body?.id);
  if (body?.action !== 'decide' || !Number.isInteger(id) || !STATUSES.includes(body.status) || !text(body.note ?? '', 1000) || !text(body.body ?? '', 2000))
    return [400, { error: 'Bad request' }];
  // An edited suggestion keeps the person's wording.
  const result = await db.prepare("UPDATE suggestions SET status = ?, note = ?, body = CASE WHEN ? <> '' THEN ? ELSE body END, decided = ? WHERE id = ? AND status = 'new'")
    .bind(body.status, body.note || null, body.body || '', body.body || '', new Date().toISOString(), id).run();
  return result.meta.changes ? [200, { ok: true }] : [404, { error: 'Not found or already decided' }];
}
