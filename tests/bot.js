const Sim = require('../app/sim.js');
/* A robot player. late = seconds of reaction error, miss = chance to not react at all. */
function play(level, opt = {}) {
  const r = Sim.rng(opt.seed || 1), s = Sim.create(level), jit = opt.jit || 0, miss = opt.miss || 0, seen = {}; let hold = 0, log = [];
  const n = () => (r() + r() + r() - 1.5) * jit * 1.4;
  while (!s.done && s.t < 400) {
    const roof = level.roofs[s.roof], v = s.speed; let press = false, toss = false;
    const plan = (key, lead) => { if (!(key in seen)) seen[key] = r() < miss ? -1e9 : lead + n() * v; return seen[key]; };
    if (s.ground && s.wait <= 0) {
      const up = level.plats.find(p => s.x + 9 > p.x && s.x < p.x + p.w && Math.abs(p.y - s.y) < 1);
      const edge = up ? 1e9 : roof.x + roof.w - (s.x + 9); let blockGap = false;
      for (const b of level.things) {
        if (s.gone[b.id] || b.x < s.x - 20 || b.x > s.x + 260 || Math.abs(b.y + b.h - s.y) > 3 && b.kind !== 'gull') continue;
        const d = b.x - (s.x + 9);
        if (d > 0 && (b.kind === 'cat' || b.kind === 'chimney') && d < plan('o' + b.id + '/' + s.falls, 24)) { press = true; hold = 0.16; }
        if (opt.secret && b.kind === 'awning' && d > 0 && d < (s.wind === 'south' ? 92 : s.wind === 'north' ? 44 : 60)) { press = true; hold = 0.5; }
        if (d > 0 && b.kind === 'jars' && d < plan('j' + b.id, 105)) toss = true;
      }
      if (!roof.last && edge < plan('g' + s.roof + '/' + s.falls, 12)) { press = true; hold = 0.6; }
    }
    if (press) seen.h = hold; hold -= Sim.DT;
    const f = s.falls, b = s.bumps; Sim.step(s, { hold: hold > 0, press, toss });
    if (s.falls > f) log.push('fall@' + Math.round(s.x) + ' ' + s.wind); if (s.bumps > b) log.push('bump@' + Math.round(s.x) + ' ' + s.events[s.events.length - 1][1]);
    s.events.length = 0;
  }
  s.log = log; return s;
}
module.exports = { play };
if (require.main === module) {
  const base = Number(process.argv[2] || 1), many = Number(process.argv[3] || 12);
  for (let sd = base; sd < base + many; sd++) {
    const L = Sim.buildLevel(sd), p = play(L), q = play(L, { secret: 1 });
    const c = {}; L.things.forEach(t => c[t.kind] = (c[t.kind] || 0) + 1);
    const g = [[.05, .02], [.09, .07], [.13, .14]].map(([jit, miss]) => { let ok = 0, t = 0, pr = 0; for (let i = 0; i < 40; i++) { const s = play(L, { jit, miss, seed: i + 9 }); if (s.done === 'home') { ok++; t += Sim.result(s); } else pr += Sim.progress(s); } return `${Math.round(ok / .4)}%${ok < 40 ? '(' + Math.round(pr / (40 - ok) * 100) + ')' : ''}`; });
    console.log(sd, 'len', L.length, p.done, p.time.toFixed(1), 'oil', Math.round(p.oil), 'f', p.falls, 'b', p.bumps, 'sw', p.sweets, '| secret', q.done, Sim.result(q).toFixed(1), 'sw', q.sweets, 'f', q.falls, 'b', q.bumps, '| plats', L.plats.length, '| good/ok/new', g.join(' '), '|', p.log.slice(0, 4).join('; '));
  }
}
