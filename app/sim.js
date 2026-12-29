/* Game rules only: no drawing and nothing about countries. The same seed and input give the same run. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.Sim = make(); })(typeof self !== 'undefined' ? self : this, function () {
  const DT = 1 / 60, YW = 236, YH = 300, WALL = 80, PITCH = YH + WALL, GX = YW / 2, GW = 15, YARDS = 8;
  const top = i => -i * PITCH - YH, bottom = i => -i * PITCH;
  const HEROES = {
    messenger: { cost: 0, hp: 3, dmg: 1, rate: 1, speed: 1, start: null },
    dancer: { cost: 140, hp: 3, dmg: 0.85, rate: 0.85, speed: 1.16, start: 'wind' },
    smith: { cost: 320, hp: 4, dmg: 1.4, rate: 1.35, speed: 0.92, start: 'jar' },
    cat: { cost: -1, hp: 2, dmg: 1.1, rate: 0.8, speed: 1.22, start: 'cat' }
  };
  const META = { heart: { max: 3, cost: [60, 160, 320] }, might: { max: 5, cost: [30, 60, 110, 180, 280] }, feet: { max: 4, cost: [30, 70, 130, 220] }, purse: { max: 4, cost: [40, 80, 150, 250] }, luck: { max: 3, cost: [50, 120, 240] } };
  const POWERS = { multi: 3, might: 4, quick: 4, wind: 3, jar: 3, cat: 2, bounce: 2, burn: 3, orbs: 3, feet: 2, heart: 3, zap: 2, feather: 1 };
  const RARE = ['zap', 'feather'];
  const FOES = {
    imp: { hp: 19, r: 6, v: 54, coin: 1 }, spit: { hp: 32, r: 7, v: 36, coin: 2 }, ram: { hp: 88, r: 10, v: 30, coin: 4 }, pot: { hp: 24, r: 7, v: 64, coin: 1 }, boss: { hp: 2350, r: 22, v: 34, coin: 70 }
  };
  const PLAN = [
    [['imp', 5], ['imp', 7]],
    [['imp', 5, 'spit', 1], ['imp', 5, 'spit', 2]],
    [['pot', 3, 'imp', 5], ['spit', 2, 'pot', 4]],
    [['ram', 1, 'imp', 6], ['ram', 2, 'spit', 2]],
    [['spit*', 1, 'imp', 7], ['pot', 4, 'imp', 6, 'spit', 2]],
    [['ram', 2, 'spit', 3], ['imp', 9, 'pot', 4], ['ram', 1, 'spit', 3]],
    [['ram*', 1, 'spit', 3, 'imp', 5], ['ram', 2, 'pot', 4, 'imp', 6], ['spit*', 1, 'imp', 8]],
    [['boss', 1]]
  ];
  // Obstacles per yard shape: kind, x, y (from the yard's top), w, h
  const SHAPES = [
    [['stall', 30, 92, 46, 18], ['stall', 160, 92, 46, 18], ['well', 105, 172, 26, 18]],
    [['crates', 44, 120, 26, 18], ['tree', 110, 100, 14, 12], ['crates', 166, 190, 26, 18], ['stall', 26, 212, 46, 18]],
    [['cart', 92, 140, 50, 18], ['pillar', 38, 80, 12, 10], ['pillar', 186, 80, 12, 10], ['pillar', 38, 216, 12, 10], ['pillar', 186, 216, 12, 10]],
    [['stall', 0, 128, 58, 18], ['stall', 178, 188, 58, 18], ['well', 105, 92, 26, 18]],
    [['tree', 52, 104, 14, 12], ['tree', 170, 104, 14, 12], ['crates', 105, 156, 26, 18], ['tree', 52, 210, 14, 12], ['tree', 170, 210, 14, 12]]
  ];
  const ARENA = [['pillar', 44, 92, 12, 10], ['pillar', 180, 92, 12, 10], ['pillar', 44, 212, 12, 10], ['pillar', 180, 212, 12, 10]];

  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function create(o) {
    o = o || {}; const r = rng(o.seed || 1), hero = HEROES[o.hero] ? o.hero : 'messenger', meta = Object.assign({ heart: 0, might: 0, feet: 0, purse: 0, luck: 0 }, o.meta), night = o.night || 1;
    const yards = []; let last = -1;
    for (let i = 0; i < YARDS; i++) {
      let k; do k = Math.floor(r() * SHAPES.length); while (k === last); last = k; const boss = i === YARDS - 1, flip = r() < 0.5;
      const rects = (boss ? ARENA : SHAPES[k]).map(([kind, x, y, w, h]) => ({ kind, x: flip ? YW - x - w : x, y: top(i) + y, w, h, n: Math.floor(r() * 99) })), pots = [];
      if (!boss) for (let j = 0; j < 5; j++) { const p = { x: j % 2 ? 12 + r() * 26 : YW - 12 - r() * 26, y: top(i) + 26 + r() * (YH - 60), yard: i }; if (!rects.some(q => near(p.x, p.y, 13, q))) pots.push(p); }
      yards.push({ i, rects, pots, open: false, seen: i === 0, decor: Math.floor(r() * 1e6) });
    }
    const sy = 1 + Math.floor(r() * 5), side = r() < 0.5 ? 0 : 1;
    const s = {
      r, t: 0, hero, meta, night, yards, yard: 0, x: GX, y: -34, vx: 0, vy: 0, fx: 0, fy: -1, moving: false, hp: 0, inv: 0, roll: 0, rollCd: 0, rx: 0, ry: 0, fire: 0.3, tick: { wind: 1.5, jar: 1.2 }, hits: 0,
      pw: {}, foes: [], shots: [], bolts: [], blasts: [], fires: [], lobs: [], picks: [], cats: [], spawn: [], wave: 0, waveT: 0.7, coins: 0, kills: 0, combo: 0, comboT: 0, best: 0, choice: null, queue: [], rerolls: meta.luck, done: '', end: 0,
      secret: { yard: sy, side, x: side ? YW : 0, y: top(sy) + 60 + r() * 180, open: false }, found: 0, boss: null, events: [], id: 1, slow: 0
    };
    const st = HEROES[hero].start; if (st) s.pw[st] = 1; stats(s); s.hp = s.max; pets(s); return s;
  }
  function stats(s) {
    const h = HEROES[s.hero], p = k => s.pw[k] || 0, m = s.meta;
    s.dmg = 10 * h.dmg * (1 + 0.28 * p('might')) * (1 + 0.08 * m.might); s.rate = 0.42 * h.rate / (1 + 0.22 * p('quick')); s.speed = 84 * h.speed * (1 + 0.1 * p('feet')) * (1 + 0.035 * m.feet); s.max = h.hp + p('heart') + m.heart; s.rollWait = 1.25 - 0.3 * p('feet');
  }
  function pets(s) { while (s.cats.length < (s.pw.cat || 0)) s.cats.push({ x: s.x + 12, y: s.y + 8, cd: 0, jump: 0, f: 1 }); }
  const near = (x, y, r, q) => x + r > q.x && x - r < q.x + q.w && y + r > q.y && y - r < q.y + q.h;
  function push(b, r, q) { // circle out of a box
    const nx = clamp(b.x, q.x, q.x + q.w), ny = clamp(b.y, q.y, q.y + q.h), dx = b.x - nx, dy = b.y - ny, d2 = dx * dx + dy * dy; if (d2 >= r * r) return false;
    if (d2 > 0.0001) { const d = Math.sqrt(d2); b.x = nx + dx / d * r; b.y = ny + dy / d * r; } else { const l = b.x - q.x, rr = q.x + q.w - b.x, t = b.y - q.y, bb = q.y + q.h - b.y, m = Math.min(l, rr, t, bb); if (m === l) b.x = q.x - r; else if (m === rr) b.x = q.x + q.w + r; else if (m === t) b.y = q.y - r; else b.y = q.y + q.h + r; } return true;
  }
  function sees(s, x, y, x2, y2) { for (const q of s.yards[s.yard].rects) { let t0 = 0, t1 = 1; const dx = x2 - x, dy = y2 - y; let ok = true; for (const [p, d, a, b] of [[x, dx, q.x, q.x + q.w], [y, dy, q.y, q.y + q.h]]) { if (Math.abs(d) < 1e-6) { if (p < a || p > b) { ok = false; break; } } else { let u = (a - p) / d, v = (b - p) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) { ok = false; break; } } } if (ok) return false; } return true; }
  function nearest(s, x, y, range, need, not) { let b = null, bd = range; for (const f of s.foes) { if (f.dead || f === not) continue; const d = Math.hypot(f.x - x, f.y - y) - f.r; if (d < bd && (!need || sees(s, x, y, f.x, f.y))) { bd = d; b = f; } } return b; }

  /* ---------- run flow ---------- */
  function startWave(s) {
    const plan = PLAN[s.yard][s.wave], T = top(s.yard); let n = 0;
    for (let k = 0; k < plan.length; k += 2) { const elite = plan[k].endsWith('*'), kind = plan[k].replace('*', ''), extra = kind === 'boss' ? 0 : Math.floor((s.night - 1) * (kind === 'imp' ? 0.8 : 0.4)); for (let j = 0; j < plan[k + 1] + extra; j++) {
      let x, y, c = 0; if (kind === 'boss') { x = GX; y = T + 92; } else do { x = 18 + s.r() * (YW - 36); y = T + 20 + s.r() * (YH - 40); c++; } while (c < 40 && (Math.hypot(x - s.x, y - s.y) < 78 || s.yards[s.yard].rects.some(q => near(x, y, 14, q))));
      s.spawn.push({ kind, elite, x, y, t: kind === 'boss' ? 1.5 : 0.75 + n * 0.07 }); n++; } }
    s.wave++; s.events.push(['wave', s.wave]); if (plan[0] === 'boss') s.events.push(['bossin']);
  }
  function makeFoe(s, p) {
    const F = FOES[p.kind], late = 1 + 0.13 * Math.min(6, s.yard), hp = F.hp * (p.kind === 'boss' ? 1 : late) * (1 + 0.24 * (s.night - 1)) * (p.elite ? 5 : 1);
    const f = { id: s.id++, kind: p.kind, elite: p.elite, x: p.x, y: p.y, r: F.r * (p.elite ? 1.45 : 1), hp, full: hp, v: F.v * (1 + 0.04 * (s.night - 1)) * (0.92 + s.r() * 0.16), st: 'go', t: 0.3 + s.r() * 0.8, side: s.r() < 0.5 ? 1 : -1, turn: 0, burn: 0, burnD: 0, flash: 0, kx: 0, ky: 0, age: 0, face: 1, n: 0 };
    s.foes.push(f); if (p.kind === 'boss') { s.boss = f; f.t = 0.8; f.phase = 0; } s.events.push(['pop', p.x, p.y, p.kind]); return f;
  }
  function offer(s, rare) {
    const pool = Object.keys(POWERS).filter(k => (s.pw[k] || 0) < POWERS[k] && !RARE.includes(k) && !(k === 'heart' && s.pw.heart >= 3)), rares = RARE.filter(k => (s.pw[k] || 0) < POWERS[k]), out = [];
    for (let i = 0; i < 3; i++) { const rr = rares.length && (i === 0 && rare || s.r() < 0.05 + 0.04 * s.meta.luck), from = (rr ? rares : pool).filter(k => !out.includes(k)); if (!from.length) continue; out.push(from[Math.floor(s.r() * from.length)]); }
    // a hurt hero is always offered help
    if (s.hp === 1 && !out.includes('heart') && pool.includes('heart') && !rare) out[2] = 'heart'; return out;
  }
  function ask(s, rare) { s.queue.push(!!rare); if (!s.choice) next(s); }
  function next(s) { if (!s.queue.length) { s.choice = null; return; } const rare = s.queue.shift(); s.choice = { list: offer(s, rare), rare }; if (!s.choice.list.length) next(s); }
  function pick(s, id) { if (!s.choice || !s.choice.list.includes(id)) return; s.pw[id] = (s.pw[id] || 0) + 1; const m = s.max; stats(s); if (id === 'heart') s.hp = Math.min(s.max, s.hp + 1 + (s.max > m ? 1 : 0)); pets(s); s.events.push(['power', id]); next(s); }
  function reroll(s) { if (s.choice && s.rerolls > 0) { s.rerolls--; s.choice.list = offer(s, s.choice.rare); s.events.push(['reroll']); } }

  function hurtHero(s, x, y) {
    if (s.inv > 0 || s.roll > 0 || s.done) return; s.hp--; s.inv = 1.15; s.combo = 0; s.events.push(['hurt', x, y]); for (const f of s.foes) if (f.kind !== 'boss' && D(f, s) < 46) { const d = D(f, s) || 1; f.kx += (f.x - s.x) / d * 150; f.ky += (f.y - s.y) / d * 150; }
    if (s.hp <= 0) { if (s.pw.feather) { s.pw.feather = 0; s.hp = Math.min(s.max, 2); s.inv = 2.5; s.bolts = []; blast(s, s.x, s.y, 90, 60, 'hero'); s.events.push(['revive']); } else { s.done = 'lost'; s.events.push(['lost']); } }
  }
  function hurtFoe(s, f, dmg, kx, ky, src) {
    if (f.dead || f.kind === 'boss' && f.st === 'roar') return; f.hp -= dmg; f.flash = 0.09; const k = f.kind === 'boss' ? 0 : f.kind === 'ram' ? 0.25 : f.elite ? 0.3 : 1; f.kx += (kx || 0) * k; f.ky += (ky || 0) * k; s.events.push(['hit', f.x, f.y, src || '']);
    if (s.pw.burn && src === 'shot') { f.burn = 2.6; f.burnD = 5 * s.pw.burn * (s.dmg / 10); }
    if (s.pw.zap && src === 'shot' && ++s.hits % (6 - s.pw.zap) === 0) { let a = f; const seen = [f], pts = [[f.x, f.y]]; for (let i = 0; i < 2 + s.pw.zap; i++) { let b = null, bd = 85; for (const g of s.foes) if (!g.dead && !seen.includes(g) && D(g, a) < bd) { bd = D(g, a); b = g; } if (!b) break; seen.push(b); pts.push([b.x, b.y]); a = b; } if (pts.length > 1) { s.events.push(['zap', pts]); for (const g of seen.slice(1)) hurtFoe(s, g, s.dmg * 1.8, 0, 0, 'zap'); } else f.hp -= s.dmg; }
    if (f.hp <= 0) kill(s, f);
  }
  function kill(s, f) {
    if (f.dead) return; f.dead = true; s.kills++; s.combo++; s.comboT = 2.6; s.best = Math.max(s.best, s.combo); s.events.push(['kill', f.x, f.y, f.kind, f.elite]);
    if (s.combo % 15 === 0) { s.events.push(['streak', s.combo]); for (let i = 0; i < 5; i++) drop(s, 'coin', f.x, f.y); }
    if (f.kind === 'pot') s.lobs.push({ boom: true, x: f.x, y: f.y, t: 0.12, r: f.elite ? 52 : 38 });
    const n = f.elite ? 12 : f.kind === 'boss' ? 40 : s.r() < 0.72 ? FOES[f.kind].coin : 0; for (let i = 0; i < n; i++) drop(s, 'coin', f.x, f.y);
    if (f.elite && s.r() < 0.6) drop(s, 'tea', f.x, f.y);
    if (f.kind === 'boss') { s.done = 'won'; s.bolts = []; for (const g of s.foes) if (!g.dead) { g.dead = true; s.events.push(['kill', g.x, g.y, g.kind]); } s.coins += Math.round(FOES.boss.coin * (1 + 0.15 * s.meta.purse)); s.events.push(['won']); }
  }
  function drop(s, kind, x, y) { const a = s.r() * 6.28, v = 30 + s.r() * 60; s.picks.push({ kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, fly: false }); }
  function blast(s, x, y, r, dmg, by) { s.blasts.push({ x, y, r, t: 0 }); s.events.push(['boom', x, y, r, by]); for (const f of s.foes) if (!f.dead && D(f, { x, y }) < r + f.r) { const d = D(f, { x, y }) || 1; hurtFoe(s, f, dmg, (f.x - x) / d * 120, (f.y - y) / d * 120, 'boom'); } for (const p of s.yards[s.yard].pots) if (!p.gone && D(p, { x, y }) < r) smash(s, p); crack(s, x, y, r); if (by !== 'hero' && Math.hypot(s.x - x, s.y - y) < r + 2) hurtHero(s, x, y); }
  function smash(s, p) { p.gone = true; s.events.push(['smash', p.x, p.y]); const u = s.r(); if (u < 0.45) drop(s, 'coin', p.x, p.y); if (u < 0.12) drop(s, 'coin', p.x, p.y); if (u > 0.975) drop(s, 'tea', p.x, p.y); }
  function crack(s, x, y, r) { const c = s.secret; if (c.open || s.yard !== c.yard || Math.hypot(c.x - x, c.y - y) > r + 12) return; c.open = true; s.found = 1; s.events.push(['secret', c.x, c.y]); s.picks.push({ kind: 'chest', x: c.side ? YW - 16 : 16, y: c.y + 4, vx: 0, vy: 0, t: 0 }); }
  function bolt(s, x, y, a, v) { s.bolts.push({ x, y, vx: Math.cos(a) * v * (1 + 0.07 * (s.night - 1)), vy: Math.sin(a) * v * (1 + 0.07 * (s.night - 1)), t: 0 }); }

  /* ---------- one tick. input: {x, y, roll} with x,y from -1 to 1 ---------- */
  function step(s, input) {
    if (s.choice) return; s.t += DT; const Y = s.yards[s.yard], T = top(s.yard), B = bottom(s.yard);
    if (s.done) { s.end += DT; fly(s); return; }
    s.inv -= DT; s.rollCd -= DT; s.fire -= DT; if (s.comboT > 0 && (s.comboT -= DT) <= 0) s.combo = 0;

    // hero
    let ix = input.x || 0, iy = input.y || 0; const m = Math.hypot(ix, iy); if (m > 1) { ix /= m; iy /= m; } s.moving = m > 0.12; if (s.moving) { s.fx = ix / (m > 1 ? 1 : m); s.fy = iy / (m > 1 ? 1 : m); }
    if (input.roll && s.roll <= 0 && s.rollCd <= 0) { s.roll = 0.26; s.rollCd = s.rollWait; const l = Math.hypot(s.fx, s.fy) || 1; s.rx = s.fx / l; s.ry = s.fy / l; s.events.push(['roll', s.x, s.y]); }
    if (s.roll > 0) { s.roll -= DT; s.vx = s.rx * 235; s.vy = s.ry * 235; crack(s, s.x + s.rx * 10, s.y + s.ry * 10, 4); } else { const k = 1 - Math.pow(0.0001, DT); s.vx += ((s.moving ? ix * s.speed : 0) - s.vx) * k; s.vy += ((s.moving ? iy * s.speed : 0) - s.vy) * k; }
    s.x += s.vx * DT; s.y += s.vy * DT; const HR = 6;
    if (s.y < T + HR && Y.open) { s.x = s.y < T ? clamp(s.x, GX - GW + HR, GX + GW - HR) : Math.abs(s.x - GX) < GW ? s.x : (s.y = T + HR, s.x); if (s.y < bottom(s.yard + 1) - 20) enter(s); } else s.y = Math.max(T + HR, s.y);
    s.x = clamp(s.x, HR, YW - HR); s.y = Math.min(bottom(s.yard) - HR, s.y); for (const q of Y.rects) push(s, HR, q);
    for (const p of Y.pots) if (!p.gone && D(p, s) < 12) { if (s.roll > 0) smash(s, p); else { const d = D(p, s) || 1; s.x = p.x + (s.x - p.x) / d * 12; s.y = p.y + (s.y - p.y) / d * 12; } }

    // waves
    if (!Y.open) { for (const p of s.spawn) { p.t -= DT; if (p.t <= 0) { p.done = true; makeFoe(s, p); } } s.spawn = s.spawn.filter(p => !p.done);
      const left = s.foes.length + s.spawn.length; if (s.wave < PLAN[s.yard].length) { if (left <= (s.wave ? 1 : 0)) { s.waveT -= DT; if (s.waveT <= 0) { startWave(s); s.waveT = 0.6; } } } else if (!left && !s.lobs.some(l => l.boom)) clear(s); }

    // shooting
    const aim = nearest(s, s.x, s.y, 138, true); s.aim = aim;
    if (aim && s.fire <= 0 && s.roll <= 0) { s.fire = s.rate; const a = Math.atan2(aim.y - s.y, aim.x - s.x), n = 1 + (s.pw.multi || 0); for (let i = 0; i < n; i++) { const b = a + (i - (n - 1) / 2) * 0.17; s.shots.push({ x: s.x + Math.cos(b) * 7, y: s.y - 3 + Math.sin(b) * 7, vx: Math.cos(b) * 245, vy: Math.sin(b) * 245, t: 0, left: s.pw.bounce || 0, hit: [], d: i === Math.floor(n / 2) ? 1 : 0.75 }); } s.events.push(['shoot', s.x, s.y, a]); }
    for (const b of s.shots) { b.t += DT; b.x += b.vx * DT; b.y += b.vy * DT; if (b.t > 0.75 || b.x < 1 || b.x > YW - 1 || b.y < T - 4 || b.y > B) { b.dead = true; continue; } if (Y.rects.some(q => near(b.x, b.y, 1, q))) { b.dead = true; s.events.push(['spark', b.x, b.y]); continue; }
      for (const p of Y.pots) if (!p.gone && Math.hypot(p.x - b.x, p.y - b.y) < 8) smash(s, p);
      for (const f of s.foes) if (!f.dead && !b.hit.includes(f.id) && Math.hypot(f.x - b.x, f.y - 3 - b.y) < f.r + 4) { b.hit.push(f.id); hurtFoe(s, f, s.dmg * b.d, b.vx * 0.22, b.vy * 0.22, 'shot'); if (b.left-- > 0) { const g = nearest(s, b.x, b.y, 95, false, f); if (g && !b.hit.includes(g.id)) { const a = Math.atan2(g.y - b.y, g.x - b.x); b.vx = Math.cos(a) * 245; b.vy = Math.sin(a) * 245; b.t = 0.3; b.d *= 0.8; break; } } b.dead = true; break; } }

    // powers that work by themselves
    if (s.pw.wind) { s.tick.wind -= DT; if (s.tick.wind <= 0 && (nearest(s, s.x, s.y, 60) || s.bolts.some(b => D(b, s) < 44))) { const R = 60 + 9 * s.pw.wind; s.tick.wind = 4.2 - 0.6 * s.pw.wind; s.events.push(['gust', s.x, s.y, R]); for (const f of s.foes) if (!f.dead && D(f, s) < R + f.r) { const d = D(f, s) || 1; hurtFoe(s, f, s.dmg * (0.9 + 0.7 * s.pw.wind), (f.x - s.x) / d * 260, (f.y - s.y) / d * 260, 'wind'); } s.bolts = s.bolts.filter(b => D(b, s) > R); } }
    if (s.pw.jar) { s.tick.jar -= DT; if (s.tick.jar <= 0) { let b = null, bn = 0; for (const f of s.foes) { if (f.dead || D(f, s) > 150) continue; const n = s.foes.filter(g => !g.dead && D(g, f) < 34).length + (f.kind === 'boss' ? 3 : 0); if (n > bn) { bn = n; b = f; } } if (b) { s.tick.jar = 3.3 - 0.35 * s.pw.jar; s.lobs.push({ mine: true, x0: s.x, y0: s.y, x: b.x, y: b.y, t: 0.45, full: 0.45, r: 30 + 4 * s.pw.jar }); s.events.push(['lob']); } } }
    if (s.pw.orbs) { const n = 1 + s.pw.orbs; s.orbs = []; for (let i = 0; i < n; i++) { const a = s.t * 3.1 + i / n * 6.283, o = { x: s.x + Math.cos(a) * 31, y: s.y - 3 + Math.sin(a) * 27 }; s.orbs.push(o); for (const f of s.foes) if (!f.dead && !(f.orb > s.t) && D(f, o) < f.r + 6) { f.orb = s.t + 0.38; hurtFoe(s, f, s.dmg * 0.95, (f.x - s.x) * 2, (f.y - s.y) * 2, 'orb'); } for (const b of s.bolts) if (Math.hypot(b.x - o.x, b.y - o.y) < 7) { b.dead = true; s.events.push(['spark', b.x, b.y]); } } }
    for (const c of s.cats) { c.cd -= DT; c.jump -= DT; const g = nearest(s, s.x, s.y, 105), tx = g && c.cd <= 0 ? g : { x: s.x - s.fx * 18 + (c === s.cats[1] ? 16 : -10), y: s.y - s.fy * 18 + 6 }, d = Math.hypot(tx.x - c.x, tx.y - c.y); if (d > 4) { const v = g && c.cd <= 0 ? 190 : Math.min(150, d * 4); c.x += (tx.x - c.x) / d * v * DT; c.y += (tx.y - c.y) / d * v * DT; c.f = tx.x > c.x ? 1 : -1; } c.run = d > 6; if (g && c.cd <= 0 && d < g.r + 6) { c.cd = 0.75; c.jump = 0.2; hurtFoe(s, g, s.dmg * (1.1 + 0.3 * s.pw.cat), 0, 0, 'cat'); s.events.push(['claw', g.x, g.y]); } }

    // things in the air, explosions, fire
    for (const l of s.lobs) { l.t -= DT; if (l.t <= 0) { l.dead = true; if (l.boom) blast(s, l.x, l.y, l.r, 42, 'pot'); else if (l.mine) { blast(s, l.x, l.y, l.r, s.dmg * (2 + 0.9 * s.pw.jar), 'hero'); s.fires.push({ x: l.x, y: l.y, r: l.r * 0.72, t: 2.2, k: 0 }); } else { s.blasts.push({ x: l.x, y: l.y, r: l.r, t: 0 }); s.events.push(['boom', l.x, l.y, l.r, 'rock']); if (Math.hypot(s.x - l.x, s.y - l.y) < l.r) hurtHero(s, l.x, l.y); } } }
    for (const f of s.fires) { f.t -= DT; f.k -= DT; if (f.k <= 0) { f.k = 0.4; for (const g of s.foes) if (!g.dead && D(g, f) < f.r + g.r) hurtFoe(s, g, s.dmg * 0.4, 0, 0, 'fire'); } }
    for (const b of s.blasts) b.t += DT;
    for (const b of s.bolts) { b.t += DT; b.x += b.vx * DT; b.y += b.vy * DT; if (b.t > 5 || b.x < 2 || b.x > YW - 2 || b.y < T || b.y > B || Y.rects.some(q => near(b.x, b.y, 1, q))) { b.dead = true; s.events.push(['spark', b.x, b.y]); continue; } if (Math.hypot(b.x - s.x, b.y - s.y + 2) < 7.5 && s.roll <= 0) { if (s.inv <= 0) b.dead = true; hurtHero(s, b.x, b.y); } }

    for (const f of s.foes) if (!f.dead) foe(s, f, Y, T, B); if (s.done === 'won') s.foes = [];
    s.foes = s.foes.filter(f => !f.dead); for (const k of ['shots', 'bolts', 'lobs']) if (s[k].some(b => b.dead)) s[k] = s[k].filter(b => !b.dead); s.fires = s.fires.filter(f => f.t > 0); s.blasts = s.blasts.filter(b => b.t < 0.35); fly(s);
  }
  function fly(s) { // coins, tea and chests
    const Y = s.yards[s.yard]; for (const p of s.picks) { p.t += DT; const d = Math.hypot(s.x - p.x, s.y - p.y); if (p.kind !== 'chest' && p.t > 0.35 && (d < (p.kind === 'tea' ? 20 : 46) && (p.kind !== 'tea' || s.hp < s.max) || p.kind === 'coin' && (Y.open || s.done === 'won'))) p.fly = true; if (p.fly) { const v = 130 + p.t * 260; p.x += (s.x - p.x) / (d || 1) * v * DT; p.y += (s.y - p.y) / (d || 1) * v * DT; } else { p.x = clamp(p.x + p.vx * DT, 8, YW - 8); p.y = clamp(p.y + p.vy * DT, top(s.yard) + 10, bottom(s.yard) - 8); p.vx *= 0.9; p.vy *= 0.9; for (const q of Y.rects) push(p, 5, q); }
      if (d < (p.kind === 'chest' ? 17 : 9) && p.t > 0.25) { if (p.kind === 'tea' && s.hp >= s.max) continue; p.dead = true; if (p.kind === 'coin') { s.purse = (s.purse || 0) + 0.15 * s.meta.purse; let n = 1; if (s.purse >= 1) { s.purse--; n++; } s.coins += n; s.events.push(['coin']); } if (p.kind === 'tea') { s.hp++; s.events.push(['tea', s.x, s.y]); } if (p.kind === 'chest') { s.coins += 15; s.events.push(['chest', p.x, p.y]); ask(s, true); } } } s.picks = s.picks.filter(p => !p.dead);
  }
  function clear(s) { s.yards[s.yard].open = true; s.bolts = []; s.events.push(['clear', s.yard]); if (s.yard === 2 || s.yard === 5) s.picks.push({ kind: 'tea', x: GX, y: top(s.yard) + 46, vx: 0, vy: 0, t: 0 }); ask(s, false); }
  function enter(s) { s.yard++; s.yards[s.yard].seen = true; s.wave = 0; s.waveT = s.yard === YARDS - 1 ? 0.9 : 0.35; s.foes = []; s.spawn = []; s.bolts = []; s.fires = []; s.lobs = []; s.picks = s.picks.filter(p => p.kind === 'coin'); s.events.push(['enter', s.yard]); }

  function foe(s, f, Y, T, B) {
    f.age += DT; f.flash -= DT; f.t -= DT; if (f.burn > 0) { f.burn -= DT; f.hp -= f.burnD * DT; if (f.hp <= 0) return kill(s, f); }
    const dx = s.x - f.x, dy = s.y - f.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d; let mx = 0, my = 0, v = f.v; f.face = dx > 0 ? 1 : -1;
    if (f.kind === 'boss') return boss(s, f, T, B, d, ux, uy);
    if (f.kind === 'imp') { if (f.st === 'go') { mx = ux; my = uy; if (d < 34 && f.t <= 0) { f.st = 'wind'; f.t = 0.28; f.ax = ux; f.ay = uy; } } else if (f.st === 'wind') { if (f.t <= 0) { f.st = 'leap'; f.t = 0.26; } } else { mx = f.ax; my = f.ay; v = 165; if (f.t <= 0) { f.st = 'go'; f.t = 0.7; } } }
    if (f.kind === 'pot') { if (f.st === 'go') { mx = ux; my = uy; if (d < 26) { f.st = 'fuse'; f.t = 0.62; } } else if (f.t <= 0) { f.dead = true; s.events.push(['kill', f.x, f.y, 'pot']); blast(s, f.x, f.y, 36, 42, 'pot'); return; } }
    if (f.kind === 'spit') { const see = d < 165 && sees(s, f.x, f.y, s.x, s.y); if (f.st === 'go') { const w = d < 70 ? -1 : d > 115 || !see ? 1 : 0; mx = ux * w - uy * f.side * 0.6; my = uy * w + ux * f.side * 0.6; if (f.t <= 0 && see) { f.st = 'wind'; f.t = 0.55; } } else if (f.t <= 0) { const a = Math.atan2(dy, dx), n = f.elite ? 8 : s.yard >= 3 ? 3 : 1; if (f.elite) for (let i = 0; i < n; i++) bolt(s, f.x, f.y, a + i / n * 6.283, 82); else for (let i = 0; i < n; i++) bolt(s, f.x, f.y, a + (i - (n - 1) / 2) * 0.27, 92); s.events.push(['spit', f.x, f.y]); f.st = 'go'; f.t = (f.elite ? 1.1 : 1.7) + s.r() * 0.6; f.side = -f.side; } }
    if (f.kind === 'ram') { if (f.st === 'go') { mx = ux; my = uy; if (d < 130 && f.t <= 0 && sees(s, f.x, f.y, s.x, s.y)) { f.st = 'wind'; f.t = f.elite ? 0.5 : 0.7; f.ax = ux; f.ay = uy; s.events.push(['snort', f.x, f.y]); } } else if (f.st === 'wind') { if (f.t > 0.25) { f.ax = ux; f.ay = uy; } if (f.t <= 0) { f.st = 'dash'; f.t = 0.85; } } else if (f.st === 'dash') { mx = f.ax; my = f.ay; v = 215; f.kx = f.ky = 0; if (f.t <= 0) { f.st = 'go'; f.t = 1.1; } } else if (f.t <= 0) { f.st = 'go'; f.t = 0.6; } }
    // go round obstacles
    if (f.turn > 0 && f.st === 'go') { f.turn -= DT; const c = Math.cos(1.25 * f.side), z = Math.sin(1.25 * f.side); [mx, my] = [mx * c - my * z, mx * z + my * c]; }
    const ox = f.x, oy = f.y, l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
    f.x += (mx * v + f.kx) * DT; f.y += (my * v + f.ky) * DT; f.kx *= 0.86; f.ky *= 0.86;
    if (f.st !== 'dash') for (const g of s.foes) if (g !== f && !g.dead) { const q = D(f, g), w = (f.r + g.r) * 0.9; if (q < w && q > 0.01) { f.x += (f.x - g.x) / q * (w - q) * 0.25; f.y += (f.y - g.y) / q * (w - q) * 0.25; } }
    let bump = false; for (const q of Y.rects) if (push(f, f.r, q)) bump = true; const cx = clamp(f.x, f.r, YW - f.r), cy = clamp(f.y, T + f.r, B - f.r); if (cx !== f.x || cy !== f.y) { bump = true; f.x = cx; f.y = cy; }
    if (bump && f.st === 'dash') { f.st = 'dizzy'; f.t = 1; s.events.push(['thud', f.x, f.y]); crack(s, f.x, f.y, f.r + 6); } else if (bump && f.st === 'go' && Math.hypot(f.x - ox, f.y - oy) < v * DT * 0.6 && f.turn <= 0) f.turn = 0.5; f.moving = l > 0.1;
    if (d < f.r + 5 && f.st !== 'dizzy' && f.kind !== 'pot' && f.age > 0.25) hurtHero(s, f.x, f.y);
  }
  function boss(s, f, T, B, d, ux, uy) {
    const p = f.hp / f.full, ph = p < 0.33 ? 2 : p < 0.66 ? 1 : 0; if (ph > f.phase) { f.phase = ph; f.st = 'roar'; f.t = 1.1; s.bolts = []; s.events.push(['roar', f.x, f.y]); for (let i = 0; i < 4 + ph * 2; i++) { const a = i / (4 + ph * 2) * 6.283; s.spawn.push({ kind: i % 3 === 2 ? 'pot' : 'imp', x: clamp(f.x + Math.cos(a) * 62, 16, YW - 16), y: clamp(f.y + Math.sin(a) * 62, T + 16, B - 16), t: 1 }); } }
    for (const q of s.spawn) { q.t -= DT; if (q.t <= 0) { q.done = true; makeFoe(s, q); } } s.spawn = s.spawn.filter(q => !q.done);
    const fast = [1, 0.85, 0.7][f.phase]; let mx = 0, my = 0, v = f.v;
    if (f.st === 'go') { mx = ux; my = uy; if (f.t <= 0) { const all = ['slam', 'rocks', 'fan', 'rush'], c = all.filter(k => k !== f.lastDo); f.st = c[Math.floor(s.r() * c.length)]; f.lastDo = f.st; f.n = 0; f.t = { slam: 0.8, rocks: 0.6, fan: 0.6, rush: 0.75 }[f.st] * fast; if (f.st === 'rush') { f.ax = ux; f.ay = uy; } s.events.push(['tell', f.st, f.x, f.y]); } }
    else if (f.st === 'roar') { if (f.t <= 0) { f.st = 'go'; f.t = 0.5; } }
    else if (f.st === 'slam') { if (f.t <= 0) { const n = 14 + f.phase * 2; for (let i = 0; i < n; i++) bolt(s, f.x, f.y + 6, (i + (f.n % 2) * 0.5) / n * 6.283, 74); s.events.push(['slam', f.x, f.y]); if (d < 40) hurtHero(s, f.x, f.y); f.n++; if (f.n > f.phase) { f.st = 'go'; f.t = 1.2 * fast; } else f.t = 0.55; } }
    else if (f.st === 'rocks') { if (f.t <= 0) { const n = 3 + f.phase; for (let i = 0; i < n; i++) { const a = s.r() * 6.283, w = i ? 22 + s.r() * 42 : 0; s.lobs.push({ rock: true, x0: f.x, y0: f.y - 30, x: clamp(s.x + s.vx * 0.35 + Math.cos(a) * w, 12, YW - 12), y: clamp(s.y + s.vy * 0.35 + Math.sin(a) * w, T + 12, B - 12), t: 0.95, full: 0.95, r: 21 }); } s.events.push(['throw', f.x, f.y]); f.n++; if (f.n > 1) { f.st = 'go'; f.t = 1.3 * fast; } else f.t = 0.7; } }
    else if (f.st === 'fan') { if (f.t <= 0) { const a = Math.atan2(uy, ux), n = 5 + (f.phase ? 2 : 0); for (let i = 0; i < n; i++) bolt(s, f.x, f.y - 8, a + (i - (n - 1) / 2) * 0.23 + (f.n % 2) * 0.115, 100); s.events.push(['spit', f.x, f.y]); f.n++; if (f.n > 2) { f.st = 'go'; f.t = 1.1 * fast; } else f.t = 0.42; } }
    else if (f.st === 'rush') { if (!f.go) { if (f.t > 0.22) { f.ax = ux; f.ay = uy; } if (f.t <= 0) { f.go = true; f.t = 0.75; } } else { mx = f.ax; my = f.ay; v = 225; } if (f.go && f.t <= 0) { f.go = false; f.n++; if (f.n > f.phase) { f.st = 'go'; f.t = 1; } else f.t = 0.5; } }
    f.x += mx * v * DT; f.y += my * v * DT; const cx = clamp(f.x, f.r, YW - f.r), cy = clamp(f.y, T + f.r, B - f.r); if ((cx !== f.x || cy !== f.y) && f.go) { f.go = false; f.st = 'dizzy'; f.t = 1; s.events.push(['thud', f.x, f.y, 1]); } else if (f.st === 'dizzy' && f.t <= 0) { f.st = 'go'; f.t = 0.6; } f.x = cx; f.y = cy; f.moving = mx !== 0 || my !== 0;
    if (!f.go) for (const q of s.yards[s.yard].rects) push(f, f.r * 0.8, q); if (d < f.r + 4 && f.st !== 'dizzy' && f.st !== 'roar') hurtHero(s, f.x, f.y);
  }
  const DAYS = { near: YARDS };
  return { DT, YW, YH, WALL, PITCH, GX, GW, YARDS, HEROES, META, POWERS, RARE, FOES, top, bottom, rng, create, step, pick, reroll, sees, DAYS };
});
