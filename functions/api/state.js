// Cloudflare Pages entry for /api/state. The sign-in check and sync logic stay in server/worker.js.
// Pages settings are made in the dashboard (it ignores wrangler.jsonc): D1 binding DB,
// plus TEAM_DOMAIN, POLICY_AUD and ALLOWED_EMAIL.
import worker from '../../server/worker.js';

export const onRequest = ({ request, env }) => worker.fetch(request, env);
