const Sim = require('../app/sim.js');
/* Robot players. skill 0..1: how quickly and how carefully it reacts. */
function run(o) {
  const s = Sim.create({ seed: o.seed, night: o.night, hero: o.hero, meta: o.meta }), b = brain(o.skill, o.seed);
  while (!s.done && s.t < 900) { const i = b(s); if (!i) continue; Sim.step(s, i); if (o.onStep) o.onStep(s); s.events.length = 0; }
  return s;
}
function brain(sk, seed) {
  const r = Sim.rng(seed * 7 + 3), lag = Math.round((1 - sk) * 22 + 5); let out = { x: 0, y: 0 }, hist = [], n = 0, stuck = 0;
  return s => {
    out.roll = false; if (s.choice) { const good = ['multi', 'might', 'quick', 'orbs', 'cat', 'jar', 'zap', 'bounce'], l = s.choice.list; Sim.pick(s, sk > .6 && r() < .7 && l.find(k => good.includes(k)) || l[Math.floor(r() * l.length)]); return null; }
    if (n++ % lag === 0) {
      let best = 1e9; out = { x: 0, y: 0 }; const T = Sim.top(s.yard), B = Sim.bottom(s.yard), open = s.yards[s.yard].open;
      for (let k = 0; k < 17; k++) {
        const a = k / 16 * 6.283, mx = k < 16 ? Math.cos(a) : 0, my = k < 16 ? Math.sin(a) : 0; let c = r() * (1 - sk) * 5;
        for (const h of [.15, .3, .5]) { const x = s.x + mx * s.speed * h, y = s.y + my * s.speed * h;
          for (const b of s.bolts) { if (((b.x * 7 | 0) % 10) / 10 > sk + .35) continue; const d = Math.hypot(b.x + b.vx * h - x, b.y + b.vy * h - y); if (d < 15) c += (15 - d) * 1.5; }
          for (const f of s.foes) { const run = f.st === 'dash' || f.go, fx = f.x + (run ? f.ax * 215 * h : 0), fy = f.y + (run ? f.ay * 215 * h : 0), d = Math.hypot(fx - x, fy - y) - f.r, w = f.kind === 'pot' ? 40 : f.kind === 'boss' ? 46 : 28; if (d < w) c += (w - d) * .5; if (f.st === 'wind' && f.kind === 'ram' || f.st === 'rush') { const t = Math.max(0, (x - f.x) * f.ax + (y - f.y) * f.ay), q = Math.hypot(f.x + f.ax * t - x, f.y + f.ay * t - y); if (q < 20 && t > 0) c += 20 - q; } }
          for (const l of s.lobs) if (!l.mine) { const d = Math.hypot(l.x - x, l.y - y); if (d < l.r + 8) c += (l.r + 8 - d) * .7; }
          if (!open) { const e = Math.min(x, Sim.YW - x, y - T, B - y); if (e < 26) c += (26 - e) * .25; }
        }
        const x = s.x + mx * 25, y = s.y + my * 25;
        if (open) { const tea = s.picks.find(p => p.kind === 'tea' && s.hp < s.max), g = tea || (Math.abs(s.x - Sim.GX) > 5 && s.y > T - 5 ? { x: Sim.GX, y: T + 14 } : { x: Sim.GX, y: T - 200 }); c += Math.hypot(g.x - x, g.y - y) * .25; }
        else { let nd = 1e9; for (const f of s.foes) nd = Math.min(nd, Math.hypot(f.x - x, f.y - y)); if (nd < 1e8) c += Math.max(0, nd - 95) * .08; }
        for (const q of s.yards[s.yard].rects) { const X = s.x + mx * 14, Y = s.y + my * 14; if (X > q.x - 7 && X < q.x + q.w + 7 && Y > q.y - 7 && Y < q.y + q.h + 7) c += 8; }
        if (c < best) { best = c; out = { x: mx, y: my, c }; }
      }
      if (r() < stuck) out = { x: r() * 2 - 1, y: r() * 2 - 1 }; hist.push(s.y); stuck = open && hist.length > 60 && Math.abs(hist[hist.length - 60] - s.y) < 20 ? .5 : 0;
      out.roll = best > 14 && r() < sk * .8;
    }
    return out;
  };
}
module.exports = { run, brain };
if (require.main === module) {
  const N = +process.argv[2] || 60, line = (name, o) => { const rs = []; for (let i = 1; i <= N; i++) rs.push(run(Object.assign({ seed: i * 13 }, o))); const c = Array(9).fill(0); rs.forEach(s => c[s.done === 'won' ? 8 : s.yard]++); const av = f => (rs.reduce((a, s) => a + f(s), 0) / N); console.log(name.padEnd(22), 'win', Math.round(c[8] / N * 100) + '%', 'lost in yard', c.slice(0, 8).join(' '), '| min', (av(s => s.t) / 60).toFixed(1), 'coins', Math.round(av(s => s.coins)), 'kills', Math.round(av(s => s.kills)), 'timeouts', rs.filter(s => !s.done).length); };
  line('clumsy', { skill: .1 }); line('average', { skill: .45 }); line('good', { skill: .75 }); line('expert', { skill: 1 });
  const m = { heart: 2, might: 3, feet: 2, purse: 2, luck: 1 }; line('average + upgrades', { skill: .45, meta: m }); line('good, night 3 + upgr', { skill: .75, night: 3, meta: m }); for (const h of ['dancer', 'smith', 'cat']) line('good ' + h, { skill: .75, hero: h });
}
