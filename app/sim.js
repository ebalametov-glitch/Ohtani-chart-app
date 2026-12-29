/* Game rules only: no drawing and nothing about countries. Same input always gives the same result. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.Sim = make(); })(typeof self !== 'undefined' ? self : this, function () {
  const DT = 1 / 120;
  const P = {
    w: 10, h: 20, runMin: 98, runMax: 134, accel: 4.5,
    jumpV: 268, gUp: 640, gCut: 1700, gFall: 900, maxFall: 330,
    coyote: 0.09, buffer: 0.14, ledge: 10, bounceV: 372,
    drain: 2.95, oilDrop: 15, bumpOil: 8, fallOil: 13, throwCd: 0.32, sweetSec: 0.25
  };
  // The wind only acts in the air. push = px/s added to a jump, fall = how fast you drop.
  const WIND = {
    calm: { push: 0, gust: 0, fall: 1, dir: 0 },
    north: { push: -28, gust: 9, fall: 1.05, dir: -1 },
    south: { push: 26, gust: 4, fall: 0.55, dir: 1 }
  };
  const ZONES = [
    { wind: 'calm', len: 1750, hard: 0 },
    { wind: 'north', len: 2100, hard: 1 },
    { wind: 'calm', len: 1500, hard: 2 },
    { wind: 'south', len: 2500, hard: 1 },
    { wind: 'north', len: 2000, hard: 2 },
    { wind: 'south', len: 1500, hard: 3 },
    { wind: 'calm', len: 1000, hard: 3 }
  ];
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const SIZE = { chimney: [14, 16], cat: [16, 9], jars: [13, 46], gull: [14, 9], awning: [44, 24], oil: [9, 11], sweet: [9, 9], tea: [16, 20] };

  function buildLevel(seed) {
    const r = rng(seed), R = (a, b) => Math.round(a + r() * (b - a));
    const L = { seed, roofs: [], plats: [], things: [], zones: [], hints: [] };
    let x = -260, y = 0, lastOil = 0, lastKind = '';
    const add = (kind, px, py, o) => { const s = SIZE[kind]; L.things.push(Object.assign({ kind, x: px, y: py - s[1], w: s[0], h: s[1] }, o)); };
    const roof = (w) => { const o = { x, y, w, n: L.roofs.length }; L.roofs.push(o); return o; };
    const gap = (wind, hard, small) => {
      const g = wind === 'north' ? R(25, 30 + hard * 2) : wind === 'south' ? R(58, 72 + hard * 5) : R(34, 44 + hard * 5);
      const up = wind === 'north' ? 8 : 14, prev = L.roofs[L.roofs.length - 1], gx = x;
      x += small || g;
      const ny = Math.max(-22, Math.min(22, y + R(-up, 16)));
      const top = Math.min(prev.y, ny) - 44, gw = small || g;
      if (gx - lastOil > 380) { add('oil', gx + gw / 2 - 4, top + 6); lastOil = gx; }
      else if (r() < 0.55) for (let i = 0; i < 3; i++) add('sweet', gx + gw / 2 - 18 + i * 14, top + (i === 1 ? 2 : 8));
      y = ny;
    };
    // Opening: teach one thing at a time.
    let o = roof(620); L.start = 40;
    for (let i = 0; i < 4; i++) add('sweet', 130 + i * 16, y - 4);
    L.hints.push({ x: 215, id: 'jump', until: x + 640 });
    x += 620; gap('calm', 0, 34);
    o = roof(420); add('chimney', x + 170, y); L.hints.push({ x: x + 200, id: 'throw', until: x + 420 }); add('jars', x + 335, y, { oil: 1 }); x += 420; gap('calm', 0, 38); lastOil = x - 90;
    let zx = 0;
    ZONES.forEach((z, zi) => {
      const zone = { x: zi ? x - 6 : -9999, wind: z.wind, n: zi }; L.zones.push(zone);
      const end = zx + z.len; zx = end;
      if (zi) { // each new wind starts on a roof with a tea stop
        o = roof(300); add('tea', x + 44, y); L.hints.push({ x: x - 4, id: z.wind, until: x + 300 }); x += 300; gap(z.wind, 0);
      }
      let first = true;
      while (x < end) {
        const sp = z.wind === 'south' ? 185 : 158;
        const upper = !first && r() < 0.24 && x + 690 < end + 200;
        if (upper) { // hidden upper way: jump on the awning
          const w = z.wind === 'south' ? 690 : 600; o = roof(w);
          add("awning", x + 118, y);
          const px = x + (z.wind === 'south' ? 262 : z.wind === "north" ? 196 : 222), py = y - 78, pw = z.wind === 'south' ? 300 : 270;
          L.plats.push({ x: px, y: py, w: pw });
          for (let i = 0; i < 9; i++) add('sweet', px + 26 + i * 26, py - 5);
          add('oil', px + pw - 14, py - 4); lastOil = x + 300;
          add('jars', x + 290, y, { oil: r() < 0.6 ? 1 : 0 }); add('cat', x + 290 + sp, y);
          x += w; lastKind = 'cat';
        } else {
          const n = z.hard === 0 ? 1 : r() < 0.35 ? 1 : z.hard < 3 && r() < 0.8 ? 2 : 3;
          const w = 96 + n * sp + R(0, 24); o = roof(w);
          for (let i = 0; i < n; i++) {
            const pool = z.hard === 0 ? ['chimney', 'cat', 'jars'] : ['chimney', 'cat', 'jars', 'gull', 'gull'];
            let k; do k = pool[R(0, pool.length - 1)]; while (k === lastKind); lastKind = k;
            const px = x + 104 + i * sp + R(0, 14);
            if (k === 'jars') add('jars', px, y, { oil: r() < 0.45 ? 1 : 0 });
            else if (k === 'gull') { add('gull', px + 50, y - 34); for (let j = 0; j < 3; j++) add('sweet', px + j * 15, y - 4); }
            else { add(k, px, y); if (r() < 0.5) for (let j = 0; j < 3; j++) add('sweet', px - 14 + j * 15, y - 44 + (j === 1 ? -5 : 0)); }
          }
          x += w;
        }
        first = false; gap(z.wind, z.hard);
      }
    });
    // Finish roof with the tower door.
    y = Math.max(-6, Math.min(10, y)); L.roofs.push({ x, y, w: 900, n: L.roofs.length, last: true });
    for (let i = 0; i < 6; i++) add('sweet', x + 90 + i * 18, y - 4);
    L.finish = x + 330; L.length = L.finish - L.start;
    L.things.sort((a, b) => a.x - b.x); L.things.forEach((t, i) => { t.id = i; });
    return L;
  }

  function create(level) {
    return {
      level, t: 0, x: level.start, y: level.roofs[0].y, px: level.start, py: 0, vy: 0, speed: P.runMin, ground: true, air: 0, jumping: false, bounce: false,
      buf: 9, cool: 0, stun: 0, safe: 0, wait: 0, falling: false, oil: 100, sweets: 0, falls: 0, bumps: 0, broken: 0, gone: {}, gulls: {}, shots: [],
      roof: 0, wind: 'calm', zone: 0, done: '', time: 0, events: []
    };
  }
  function windNow(s) {
    const w = WIND[s.wind]; return w.push + w.gust * Math.sin(s.t * 2.1) * Math.sign(w.push || 1);
  }
  const hit = (ax, ay, aw, ah, b, bx) => ax < bx + b.w && ax + aw > bx && ay < b.y + b.h && ay + ah > b.y;

  /* input: {hold, press, toss}. press and toss are true only on the tick they happen. */
  function step(s, input) {
    if (s.done) return;
    const L = s.level, ev = s.events; s.t += DT; s.px = s.x; s.py = s.y;
    s.buf = input.press ? 0 : s.buf + DT; s.cool -= DT; s.safe -= DT;
    if (s.wait > 0) { s.wait -= DT; s.time += DT; return; }
    s.time += DT; s.oil -= P.drain * DT;
    if (s.oil <= 0) { s.oil = 0; s.done = 'dark'; ev.push(['dark']); return; }

    // zone and wind
    const mid = s.x + P.w / 2;
    for (let i = s.zone + 1; i < L.zones.length && mid >= L.zones[i].x; i++) { s.zone = i; s.wind = L.zones[i].wind; ev.push(['wind', s.wind]); }
    const push = windNow(s);

    // run
    if (s.stun > 0) { s.stun -= DT; s.speed = 62; if (s.stun <= 0) s.speed = P.runMin; } else s.speed = Math.min(P.runMax, s.speed + P.accel * DT);

    // jump
    s.air = s.ground ? 0 : s.air + DT;
    if (s.buf < P.buffer && !s.falling && (s.ground || (s.air < P.coyote && !s.jumping))) {
      s.vy = -P.jumpV; s.ground = false; s.jumping = true; s.bounce = false; s.buf = 9; s.air = 1; ev.push(['jump']);
    }
    if (!s.ground) {
      const g = s.vy < 0 ? (s.jumping && !input.hold && !s.bounce ? P.gCut : P.gUp) : P.gFall * WIND[s.wind].fall;
      s.vy = Math.min(P.maxFall * (WIND[s.wind].fall < 1 ? 0.7 : 1), s.vy + g * DT);
    }
    const vx = s.falling ? 0 : s.ground ? s.speed : Math.max(40, s.speed + push);
    s.x += vx * DT; const feet0 = s.y; if (!s.ground) s.y += s.vy * DT;

    // roofs
    let under = null; const l = s.x + 1, rgt = s.x + P.w - 1;
    if (!s.falling) for (let i = Math.max(0, s.roof - 1); i < Math.min(L.roofs.length, s.roof + 4); i++) {
      const o = L.roofs[i]; if (rgt < o.x || l > o.x + o.w) continue;
      if (s.ground && Math.abs(s.y - o.y) < 0.01) { under = o; s.roof = i; break; }
      if (s.vy >= 0 && s.y >= o.y) {
        if (s.y <= o.y + P.ledge || feet0 <= o.y + 0.01) { land(s, o.y); s.roof = i; under = o; }
        else { s.falling = true; ev.push(['wall']); }
        break;
      } else if (s.y > o.y + P.ledge && l < o.x + 6) { s.falling = true; ev.push(['wall']); break; }
    }
    if (!under && !s.falling) for (const o of L.plats) {
      if (rgt < o.x || l > o.x + o.w) continue;
      if (s.ground && Math.abs(s.y - o.y) < 0.01) { under = o; break; }
      if (s.vy >= 0 && feet0 <= o.y + 0.01 && s.y >= o.y) { land(s, o.y); under = o; break; }
    }
    if (s.ground && !under) { s.ground = false; s.jumping = false; s.bounce = false; s.vy = 0; s.air = 0; }

    // fell
    if (s.y > L.roofs[s.roof].y + 150) {
      const o = L.roofs[s.roof]; s.oil -= P.fallOil; s.falls++; s.falling = false; s.gulls = {};
      s.x = Math.max(o.x + 14, o.x + o.w - 118); s.y = o.y; s.px = s.x; s.py = s.y; s.vy = 0; s.ground = true; s.jumping = false; s.speed = P.runMin; s.stun = 0; s.safe = 1.3; s.wait = 0.55; s.buf = 9; s.shots = [];
      ev.push(['fall']); return;
    }

    // throw
    if (input.toss && s.cool <= 0 && !s.falling) { s.cool = P.throwCd; s.shots.push({ x: s.x + 9, y: s.y - 15, vx: vx + 175, vy: -55, t: 0 }); ev.push(['throw']); }

    // things
    for (const b of L.things) {
      if (b.x > s.x + 420) break; if (b.x + 260 < s.x || s.gone[b.id]) continue;
      let bx = b.x;
      if (b.kind === 'gull') {
        if (s.gulls[b.id] === undefined) { if (b.x - s.x < 250) s.gulls[b.id] = 0; } else s.gulls[b.id] += 38 * DT;
        bx -= s.gulls[b.id] || 0;
      }
      const solid = b.kind === 'jars' || b.kind === 'gull' || b.kind === 'cat' || b.kind === 'chimney';
      if (b.kind === 'jars' || b.kind === 'gull' || b.kind === 'chimney') for (const q of s.shots) if (!q.dead && hit(q.x - 3, q.y - 3, 7, 7, b, bx)) {
        q.dead = true; if (b.kind === 'chimney') { ev.push(['tick', q.x, q.y]); continue; }
        s.gone[b.id] = 1; s.broken++; ev.push([b.kind === 'jars' ? 'break' : 'shoo', bx + b.w / 2, b.y + b.h / 2]);
        if (b.oil) { s.oil = Math.min(100, s.oil + P.oilDrop); ev.push(['oil', bx, b.y + 10]); }
      }
      if (s.gone[b.id]) continue;
      if (solid) {
        if (s.safe > 0 || !hit(s.x + 1, s.y - P.h + 3, P.w - 2, P.h - 4, { w: b.w - 4, h: b.h - 2, y: b.y + 2 }, bx + 2)) continue;
        s.stun = 0.42; s.safe = 1.1; s.bumps++; s.oil -= P.bumpOil; if (b.kind !== 'chimney') s.gone[b.id] = 1; ev.push(['bump', b.kind, bx + b.w / 2, b.y + b.h / 2]);
      } else if (b.kind === 'awning') {
        if (!s.ground && s.vy > 0 && !s.falling && feet0 <= b.y + 7 && s.y >= b.y && rgt > bx && l < bx + b.w) { s.y = b.y; s.vy = -P.bounceV; s.bounce = true; s.jumping = false; ev.push(['bounce', bx + b.w / 2, b.y]); }
      } else if (hit(s.x - 3, s.y - P.h - 2, P.w + 6, P.h + 4, b, bx)) {
        s.gone[b.id] = 1;
        if (b.kind === 'oil') { s.oil = Math.min(100, s.oil + P.oilDrop); ev.push(['oil', bx, b.y]); }
        if (b.kind === 'tea') { s.oil = Math.min(100, s.oil + 22); ev.push(['tea', bx, b.y]); }
        if (b.kind === 'sweet') { s.sweets++; ev.push(['sweet', bx, b.y]); }
      }
    }
    for (const q of s.shots) {
      q.t += DT; q.vy += 430 * DT; q.vx += push * 3 * DT; q.x += q.vx * DT; q.y += q.vy * DT; if (q.t > 1.3) q.dead = true;
      for (const o of L.roofs) if (q.x > o.x && q.x < o.x + o.w && q.y > o.y) { if (!q.dead) ev.push(['tick', q.x, o.y]); q.dead = true; }
    }
    if (s.shots.length) s.shots = s.shots.filter(q => !q.dead);
    if (s.x >= L.finish) { s.done = 'home'; ev.push(['home']); }
  }
  function land(s, y) { const v = s.vy; s.y = y; s.vy = 0; s.ground = true; s.jumping = false; s.bounce = false; s.events.push(['land', v]); }
  const result = s => Math.max(0, s.time - s.sweets * P.sweetSec);
  const progress = s => Math.max(0, Math.min(1, (s.x - s.level.start) / s.level.length));
  return { DT, P, WIND, SIZE, rng, buildLevel, create, step, windNow, result, progress };
});
