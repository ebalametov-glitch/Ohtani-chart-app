(function () {
  'use strict';
  const SEED = 1, LEVEL_ID = 'test1', S = window.Sim, TH = window.THEMES, $ = id => document.getElementById(id);
  const store = { get(k) { try { return localStorage.getItem('rm.' + k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem('rm.' + k, v); } catch (e) { } } };
  const q = new URLSearchParams(location.search), rival = (() => { const v = Number(q.get('t')) / 100; return v > 20 && v < 600 ? v : 0; })();
  const level = S.buildLevel(SEED), cv = $('c'), g = cv.getContext('2d');
  let W = 300, H = 200, scale = 3, base = 140, theme, lang, s = S.create(level), mode = 'menu', acc = 0, last = 0, clock = 0, camY = 0, shake = 0, parts = [], cache, press = false, toss = false, holds = new Set(), hintId = '', hintT = 0, shown = {}, flash = 0, endAt = 0;
  const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const T = (k, o) => (TEXT[lang][k] || TEXT.en[k]).replace(/\{(\w)\}/g, (_, x) => o && o[x] !== undefined ? o[x] : '');
  const fmt = v => { const m = Math.floor(v / 60), r = Math.floor((v - m * 60) * 10) / 10; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1); };

  /* ---------- drawing helpers ---------- */
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
  const pen = c => (col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x | 0, y | 0, w | 0, h | 0); };
  const P = pen(g);
  function sprite(map, pal, flip) { const w = Math.max(...map.map(r => r.length)), c = mk(w, map.length), p = pen(c.getContext('2d')); map.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (pal[r[x]]) p(pal[r[x]], flip ? w - 1 - x : x, y, 1, 1); }); return c; }
  const hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)), mixc = (a, b, t) => { const x = hex(a), y = hex(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join()})`; };
  const stage = p => p < .5 ? [0, p * 2] : [1, (p - .5) * 2];
  const BODY = ['..KSSSSSS....', '..KSSSKSS....', '..SSSSSSSS...', '...SSSSS.....', '..CCWWCCC....', '.CCCWCCCC....', '.CcCWCCCcCSS.', '.CcCCCCCcCSS.', '..RRRRRRR....', '..CCCCCCC....', '.cCCcCCCCC...'];
  const LEGS = [['..PP...PPP...', '.PP......PP..', 'PP........PP.', 'BB........BBB', '.B...........'], ['...PP.PP.....', '...PP..PP....', '..PP...PP....', '..BB...PB....', '...BB..BB....'], ['....PPP......', '....PPP......', '...BPPP......', '..BB.PP......', '.....BBB.....'], ['...PPPP......', '..PP..PP.....', '.PP...PP.....', '.BB....BB....', '..B....BBB...']];
  const LJUMP = ['...PP..PPP...', '..PP....PPP..', '.PP......BB..', 'BB........B..', '.............'], LFALL = ['...PP.PP.....', '...PP..PP....', '..PP....PP...', '..BB....BB...', '...B.....BB..'], LIDLE = ['...PP.PP.....', '...PP.PP.....', '...PP.PP.....', '...PP.PP.....', '...BBBBBB....'];
  const CAT = ['.......a.a', 'a......aaa', 'a.aaaaaaka', 'abaababaaa', '.aaaaaaaa.', '.aaaaaaaa.', '.ab.aba...', '.a...a.a..', '.a...a.a..'];
  const GULL = [['ww...........', '.www.....ww..', '..wwwwwwwkwo.', '..gwwwwwwww..', '.gg.wwwww....', '............ '], ['.............', '.........ww..', '..wwwwwwwkwo.', '.wwwwwwwwww..', 'www.wwwww....', 'gg...........']];
  const JAR = ['...bbbbb...', '....aaa....', '...aaaaa...', '..alaaaab..', '.alaaaaabb.', '.alaaaaabb.', '.accccccbb.', '.aacacacbb.', '.aaaaaaabb.', '.aaaaaaabb.', '..aaaaabb..', '..aaaaabb..', '...aaabb...', '...bbbbb...', '...bbbbb...'];
  const OIL = ['....y....', '...yyy...', '...ywy...', '..kkkkk..', '.kyyyyyk.', '.kywyoyk.', '.kywyoyk.', '.kyyooyk.', '.kyyyoyk.', '..kkkkk..', '..k...k..'];

  function build() {
    const t = theme, h = t.hero, pal = Object.assign({}, h, { R: h.sash }), body = t.hat.concat(BODY), c = {};
    c.run = LEGS.map(l => sprite(body.concat(l), pal)); c.up = sprite(body.concat(LJUMP), pal); c.down = sprite(body.concat(LFALL), pal); c.idle = sprite(body.concat(LIDLE), pal);
    c.cat = sprite(CAT, { a: t.cat[0], b: t.cat[1], k: '#1b1630' }, true); c.gull = GULL.map(m => sprite(m, { w: t.gull[0], g: t.gull[1], k: '#1b1630', o: '#f2a03d' }, true));
    c.jar = sprite(JAR, { a: '#c96f43', b: '#8c4226', l: '#f0a878', c: '#ffe2b0' }); c.oil = sprite(OIL, { y: '#ffd45e', w: '#fff7d6', o: '#f29a2e', k: '#4a2c1c' });
    for (const k of ['sweet', 'toss', 'tea']) c[k] = sprite(t.sprites[k].map, t.sprites[k].pal);
    const layer = (fn, hh, cols) => cols.map(col => { const k = mk(512, hh); t[fn](pen(k.getContext('2d')), 512, hh, col, S.rng(7), '#ffc95e'); return k; });
    c.far = layer('farLayer', 60, t.far); c.mid = layer('midLayer', 160, t.mid); c.walls = {};
    c.tower = mk(76, 170); t.landmark(pen(c.tower.getContext('2d')), 4, 40, t.tower[0], t.tower[1], t.tower[2], 130);
    cache = c; icon('ic-toss', c.toss); icon('ic-sweet', c.sweet); icon('ic-sweet2', c.sweet); icon('ic-oil', c.oil);
  }
  function icon(id, spr) { const e = $(id); if (!e) return; e.width = spr.width; e.height = spr.height; e.getContext('2d').drawImage(spr, 0, 0); }
  function sign(p, x, y, bg, fg, text) {
    const c = mk(90, 12), k = c.getContext('2d', { willReadFrequently: true }); k.font = '8px Tiny5'; k.textBaseline = 'alphabetic'; k.fillStyle = '#fff'; k.fillText(text, 2, 9); const w = Math.ceil(k.measureText(text).width) + 3, d = k.getImageData(0, 0, 90, 12).data;
    p('#1b1630', x - 3, y - 3, w + 6, 18); p(bg, x - 2, y - 2, w + 4, 16); p('#ffffff33', x - 2, y - 2, w + 4, 1);
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 110) p(fg, x + (i / 4) % 90, y + Math.floor(i / 360), 1, 1);
  }
  function wall(o) {
    if (cache.walls[o.n]) return cache.walls[o.n];
    const h = 330, c = mk(o.w, h), k = c.getContext('2d'), p = pen(k), r = S.rng(o.n * 77 + 5), txt = theme.signs[o.n % theme.signs.length];
    let used = 0; for (let x = 0; x < o.w; x += used) { used = Math.min(o.w - x, o.w - x > 330 ? 150 + r() * 110 | 0 : o.w - x); k.save(); k.beginPath(); k.rect(x, 0, used, h); k.clip(); k.translate(x, 0); theme.wall(p, used, h, r, o.n % 2 || o.last ? (pp, a, b, bg, fg) => sign(pp, a, b, bg, fg, txt) : null); k.restore(); if (x) p('#00000030', x, 10, 2, h); }
    theme.roof(p, o.w, r);
    p('#1b163055', 0, 10, o.w, 4); p('#1b163033', 0, 14, o.w, 3);
    for (let y = 60; y < h; y += 10) p(`rgba(20,16,48,${Math.min(.72, (y - 60) / 260)})`, 0, y, o.w, 10);
    p('#1b163044', o.w - 5, 10, 5, h);
    const keys = Object.keys(cache.walls); if (keys.length > 9) delete cache.walls[keys[0]];
    return cache.walls[o.n] = c;
  }

  /* ---------- scene ---------- */
  function draw(alpha) {
    const pr = S.progress(s), [st, mixT] = stage(pr), sx = s.px + (s.x - s.px) * alpha, sy = s.py + (s.y - s.py) * alpha;
    const hx = Math.min(84, W * .2), cx = Math.round(sx - hx), target = Math.min(0, sy + 62) + (sy > 26 ? 0 : 0);
    camY += (target - camY) * .1; const sh = shake > 0 && !calm ? Math.round(Math.sin(clock * 90) * shake * 5) : 0, by = Math.round(base - camY * .75) + sh;
    // sky
    const a = theme.sky[st], b = theme.sky[st + 1], hz = Math.round(base - 34 - camY * .15), n = Math.ceil(hz / 5) + 1;
    for (let i = 0; i < n; i++) { const u = Math.min(3.999, Math.pow(i / n, 1.15) * 4), k = Math.floor(u); g.fillStyle = mixc(rgbHex(mixc(a[k], a[k + 1], u - k)), rgbHex(mixc(b[k], b[k + 1], u - k)), mixT); g.fillRect(0, hz - (n - i) * 5, W, 8); }
    const night = Math.max(0, pr * 1.6 - .55); if (night > 0) { const r = S.rng(3); for (let i = 0; i < 70; i++) { const x = r() * 420 | 0, y = r() * (hz - 30) | 0, tw = Math.sin(clock * 2 + i) * .25; g.globalAlpha = Math.max(0, Math.min(1, night)) * (.55 + tw); P('#fff6d8', x, y, 1, 1); } g.globalAlpha = 1; }
    const mx = Math.round(W * .74 - pr * 40), my = Math.round(hz * .5 - pr * 20 + 14); if (pr < .45) { g.globalAlpha = 1 - pr * 2; disc('#ffe9ad', mx, hz - 14 + pr * 40, 17); g.globalAlpha = 1; } else { g.globalAlpha = Math.min(1, (pr - .45) * 4); disc('#fff3cf', mx, my, 11); disc(rgbHex(mixc(a[1], b[1], mixT)), mx - 5, my - 3, 10); g.globalAlpha = 1; }
    layer(cache.far, .08, hz + 2, cx, st, mixT); const sea = mixc(theme.sea[st], theme.sea[st + 1], mixT); g.fillStyle = sea; g.fillRect(0, hz + 2, W, 60);
    for (let i = 0; i < 16; i++) { g.globalAlpha = .35; P('#fff0cf', ((i * 67 - cx * .1 + Math.sin(clock + i) * 6) % W + W) % W, hz + 5 + i * 3 % 22, 6 + i % 5, 1); } g.globalAlpha = 1;
    layer(cache.mid, .28, hz + 40, cx, st, mixT); g.fillStyle = mixc(theme.mid[st], theme.mid[st + 1], mixT); g.fillRect(0, hz + 40, W, H);
    for (let i = 0; i < 6; i++) { P('rgba(12,10,34,.16)', 0, by + 30 + i * 22, W, H); }

    // roofs and houses
    for (const o of level.roofs) { const x = Math.round(o.x - cx); if (x > W || x + o.w < 0) continue; const y = by + o.y; if (y + 330 < H) P('#151230', x, y + 320, o.w, H); g.drawImage(wall(o), x, y); if (o.last) { const tx = Math.round(level.finish - cx - 8); g.drawImage(cache.tower, tx, y - 169); P('#2b1a14', tx + 20, y - 30, 20, 30); P('#ffcf6b', tx + 22, y - 28, 16, 28); P('#fff1bd', tx + 26, y - 22, 8, 22); } }
    for (const o of level.plats) { const x = Math.round(o.x - cx); if (x > W || x + o.w < 0) continue; const y = by + o.y; for (let k = 10; k < o.w; k += 62) { P('#4b2c1c', x + k, y + 5, 3, 74 + 0); P('#7d4a2b', x + k, y + 5, 1, 74); } P('#4b2c1c', x, y, o.w, 6); P('#c58a52', x, y, o.w, 2); for (let k = 0; k < o.w; k += 14) P('#7d4a2b', x + k, y + 2, 12, 3); for (let k = 0; k < o.w; k += 20) { P(theme.hero.sash, x + k + 3, y + 6, 9, 5); P('#ffe2a8', x + k + 5, y + 8, 5, 1); } }

    for (const t of level.things) { if (t.x > cx + W + 90 || t.x + 300 < cx) continue; thing(t, cx, by); }
    for (const z of s.shots) { g.drawImage(cache.toss, Math.round(z.x - cx - 3), Math.round(by + z.y - 3)); }
    hero(Math.round(sx - cx), Math.round(by + sy), alpha);
    for (const p of parts) { g.globalAlpha = Math.min(1, p.l * 3); P(p.c, p.x - cx, by + p.y, p.s, p.s); } g.globalAlpha = 1;
    windArt(cx); light(Math.round(sx - cx) + 11, Math.round(by + sy) - 10, pr, cx, by);
    if (flash > 0) { g.globalAlpha = Math.min(.35, flash); P('#ff6a4d', 0, 0, W, H); g.globalAlpha = 1; }
  }
  const memo = {}; function rgbHex(c) { if (c[0] === '#') return c; return memo[c] || (memo[c] = '#' + c.slice(4, -1).split(',').map(v => (+v).toString(16).padStart(2, '0')).join('')); }
  function disc(col, x, y, r) { for (let i = -r; i <= r; i++) { const w = Math.round(Math.sqrt(r * r - i * i)); P(col, x - w, y + i, w * 2, 1); } }
  function layer(set, k, bottom, cx, st, t) { const off = -(((cx * k) % 512) + 512) % 512; for (let x = Math.round(off); x < W; x += 512) { g.drawImage(set[st], x, bottom - set[st].height); g.globalAlpha = t; g.drawImage(set[st + 1], x, bottom - set[st].height); g.globalAlpha = 1; } }
  function thing(t, cx, by) {
    if (s.gone[t.id]) return; const x = Math.round(t.x - cx), y = by + t.y, bob = Math.round(Math.sin(clock * 4 + t.id) * 1.5);
    if (t.kind === 'chimney') { P('#1b163044', x - 2, y + 15, 18, 1); P('#7a4a38', x, y + 3, 14, 13); P('#a86a4e', x, y + 3, 10, 13); for (let k = 0; k < 3; k++) P('#7a4a38', x, y + 6 + k * 4, 14, 1); P('#e6c9a0', x - 2, y, 18, 4); P('#a3866a', x - 2, y + 3, 18, 1); for (let i = 0; i < 4; i++) { const u = (clock * .5 + i / 4 + t.id * .3) % 1; g.globalAlpha = .4 * (1 - u); P('#fff', x + 5 + u * 16 * (s.wind === 'north' ? -1.6 : s.wind === 'south' ? 1.6 : .3), y - 3 - u * 20, 3 + u * 3, 3 + u * 3); } g.globalAlpha = 1; }
    else if (t.kind === 'cat') { P('#1b163044', x - 1, y + 9, 18, 1); g.drawImage(cache.cat, x, y, 16, 10); P('#1b1630', x + 0, y + 0, 0, 0); }
    else if (t.kind === 'jars') { P('#1b163044', x - 2, y + 45, 17, 1); for (let k = 0; k < 3; k++) g.drawImage(cache.jar, x + 1, y + 1 + k * 15); if (t.oil) { g.globalAlpha = .5 + .4 * Math.sin(clock * 5); P('#ffd45e', x + 5, y + 24, 3, 3); g.globalAlpha = 1; } }
    else if (t.kind === 'gull') { const f = s.gulls[t.id] === undefined ? 0 : Math.floor(clock * 7) % 2; g.drawImage(cache.gull[f], x - Math.round(s.gulls[t.id] || 0), y + bob); }
    else if (t.kind === 'awning') { const w = t.w, up = 0; P('#4b2c1c', x + 2, y + 6, 2, 18); P('#4b2c1c', x + w - 4, y + 6, 2, 18); for (let k = 0; k < w; k += 6) { P(k / 6 % 2 ? '#fff0d2' : theme.hero.sash, x + k, y + up, Math.min(6, w - k), 7); P(k / 6 % 2 ? '#d9c39d' : '#8f2420', x + k, y + 7, Math.min(6, w - k), 2); P(k / 6 % 2 ? '#fff0d2' : theme.hero.sash, x + k + 1, y + 9, 4, 2); } const u = Math.floor(clock * 5) % 3; for (let k = 0; k < 3; k++) { g.globalAlpha = k === u ? 1 : .35; const yy = y - 9 - k * 6; P('#ffe08a', x + w / 2 - 1, yy, 3, 1); P('#ffe08a', x + w / 2 - 3, yy + 1, 7, 1); P('#ffe08a', x + w / 2 - 5, yy + 2, 3, 1); P('#ffe08a', x + w / 2 + 3, yy + 2, 3, 1); } g.globalAlpha = 1; }
    else if (t.kind === 'tea') g.drawImage(cache.tea, x, y); else g.drawImage(cache[t.kind], x, y + bob);
  }
  function hero(x, y) {
    if (s.safe > 0 && s.wait <= 0 && s.stun <= 0 && Math.floor(clock * 14) % 2) return;
    const idle = mode === 'menu', dir = s.wind === 'south' ? 1 : -1, str = s.wind === 'calm' ? .55 : 1;
    let spr = idle || s.wait > 0 ? cache.idle : !s.ground ? (s.vy < 20 ? cache.up : cache.down) : cache.run[Math.floor(s.x / 11) % 4]; const lift = s.ground && !idle && Math.floor(s.x / 11) % 2 ? 1 : 0;
    if (s.ground) P('#1b163055', x - 1, y, 13, 1);
    for (let i = 0; i < 9; i++) P(i > 6 ? '#fff0d2' : theme.hero.sash, x + (dir < 0 ? 0 : 7) + dir * i * 1.7 * (idle ? .5 : 1), y - 9 - lift + Math.sin(clock * (8 + 6 * str) - i * .8) * (i * .24) * str + (1 - str) * i * .7, 2, 2);
    const oy = y - 20 - lift; if (s.stun > 0) { g.save(); g.translate(x + 6, y - 8); g.rotate(-.35); g.drawImage(spr, -7, -12); g.restore(); } else g.drawImage(spr, x - 1, oy);
    // satchel with the letter, and the lantern
    P('#6b3f24', x + 1, y - 10 - lift, 5, 4); P('#fff6dc', x + 2, y - 12 - lift, 4, 2); P('#c73a34', x + 3, y - 11 - lift, 1, 1);
    const lx = x + 11, ly = y - 12 - lift + (s.ground ? Math.round(Math.sin(s.x / 7)) : 0), dim = s.oil < 22 && Math.floor(clock * 8) % 2; P('#2b1a14', lx, ly, 4, 1); P('#2b1a14', lx - 1, ly + 1, 6, 7); P(dim ? '#b8641e' : '#ffd45e', lx, ly + 2, 4, 5); P(dim ? '#e88b35' : '#fffbe0', lx + 1, ly + 3, 2, 3);
  }
  const lightC = mk(1, 1), lg = lightC.getContext('2d');
  function light(x, y, pr, cx, by) {
    const dark = Math.min(.62, .05 + pr * .4 + (1 - s.oil / 100) * .28); if (lightC.width !== W || lightC.height !== H) { lightC.width = W; lightC.height = H; }
    lg.globalCompositeOperation = 'source-over'; lg.clearRect(0, 0, W, H); lg.fillStyle = `rgba(10,10,42,${dark})`; lg.fillRect(0, 0, W, H); lg.globalCompositeOperation = 'destination-out';
    const R = 46 + s.oil * 1.25 + (calm ? 0 : Math.sin(clock * 11) * 1.5), hole = (px, py, r, k) => { for (let i = 0; i < 4; i++) { lg.fillStyle = `rgba(0,0,0,${k})`; lg.beginPath(); lg.arc(px, py, Math.max(2, r * (1 - i * .22)), 0, 7); lg.fill(); } };
    hole(x, y, R, .36); for (const t of level.things) { if (t.x > cx + W || t.x < cx - 20 || s.gone[t.id]) continue; if (t.kind === 'oil' || t.kind === 'tea') hole(t.x - cx + t.w / 2, by + t.y + t.h / 2, 24, .3); } const fx = level.finish - cx + 22; if (fx < W + 60) hole(fx, by + level.roofs[level.roofs.length - 1].y - 20, 60, .35);
    g.drawImage(lightC, 0, 0);
  }
  function windArt() { if (s.wind === 'calm') return; const d = s.wind === 'north' ? -1 : 1; for (let i = 0; i < 13; i++) { const sp = 150 + i * 23, span = W + 80, u = ((i * 97 + clock * sp * d) % span + span) % span - 40, y = (i * 53 % (base + 20)) + Math.sin(clock * 2 + i) * 5; g.globalAlpha = .22 + (i % 3) * .1; P('#fff', u, y, 16 + i % 4 * 6, 1); if (i % 4 === 0) { g.globalAlpha = .9; P(i % 8 ? '#e8a02c' : '#c9572f', u + 8, y + 7, 3, 2); } } g.globalAlpha = 1; }
  function burst(x, y, n, cols, v) { for (let i = 0; i < n; i++) parts.push({ x, y, vx: (Math.random() - .3) * v, vy: -Math.random() * v, l: .35 + Math.random() * .35, c: cols[i % cols.length], s: 1 + Math.random() * 2.4 | 0 || 1 }); if (parts.length > 160) parts.splice(0, parts.length - 160); }

  /* ---------- loop ---------- */
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; clock += dt; shake = Math.max(0, shake - dt * 2.4); flash = Math.max(0, flash - dt);
    if (mode === 'play') { acc += dt; while (acc >= S.DT) { acc -= S.DT; S.step(s, { hold: holds.size > 0, press, toss }); press = toss = false; events(); hints(); if (s.done) { finish(); break; } } hud(); }
    for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 320 * dt; p.l -= dt; } parts = parts.filter(p => p.l > 0);
    if (hintT > 0 && (hintT -= dt) <= 0) $('hint').classList.remove('on');
    draw(mode === 'play' ? acc / S.DT : 1);
  }
  function events() {
    for (const [k, a, b, c] of s.events) {
      Sound.play(k);
      if (k === 'jump') burst(s.x + 3, s.y, 4, ['#fff0d2'], 40); if (k === 'land' && a > 200) burst(s.x + 4, s.y, 5, ['#fff0d2', '#d9c39d'], 50);
      if (k === 'break') burst(a, b, 18, ['#c96f43', '#8c4226', '#f0a878'], 170); if (k === 'shoo') burst(a, b, 8, ['#fff', '#cfd8e2'], 90);
      if (k === 'bump') { burst(b, c, 12, a === 'jars' ? ['#c96f43', '#8c4226'] : ['#fff0d2', '#ffd45e'], 130); shake = .5; flash = .3; }
      if (k === 'sweet') burst(a + 4, b + 4, 4, ['#ffe09a', '#e9a83c'], 60); if (k === 'oil' || k === 'tea') { burst(a + 4, b + 4, 10, ['#ffd45e', '#fff7d6'], 90); pulse('oil'); } if (k === 'fall') { shake = .4; flash = .35; } if (k === 'bounce') burst(a, b, 8, ['#ffe08a', '#fff'], 90);
      if (k === 'wind') windTag();
    } s.events.length = 0;
  }
  function pulse(id) { const e = $(id); e.classList.remove('pulse'); void e.offsetWidth; e.classList.add('pulse'); }
  function windTag() { const e = $('wind'); e.dataset.w = s.wind; $('windname').textContent = s.wind === 'calm' ? '' : theme.winds[s.wind][lang] || theme.winds[s.wind].en; }
  function say(id, secs) { hintId = id; const w = theme.winds[id]; $('hint').textContent = T('h_' + id, { w: w ? w[lang] || w.en : '' }); $('hint').classList.add('on'); hintT = secs || 3.2; }
  function hints() { for (const h of level.hints) if (!shown[h.x] && s.x > h.x - 130 && s.x < h.until) { shown[h.x] = 1; say(h.id); } if (!shown.oil && s.oil < 55) { shown.oil = 1; say('oil'); } }
  let hudKey = ''; function hud() { const o = Math.ceil(s.oil), k = o + '|' + Math.floor(s.time * 10) + '|' + s.sweets; if (k === hudKey) return; hudKey = k; $('oilbar').style.transform = `scaleX(${s.oil / 100})`; $('oil').classList.toggle('low', o < 25); $('time').textContent = fmt(s.time); $('sweets').textContent = s.sweets; $('way').style.left = S.progress(s) * 100 + '%'; }

  /* ---------- screens ---------- */
  function show(m) { mode = m; document.body.dataset.mode = m; }
  function start() { Sound.unlock(); Sound.music(theme.music); s = S.create(level); shown = {}; parts = []; acc = 0; press = toss = false; holds.clear(); hudKey = ''; camY = 0; $('hint').classList.remove('on'); windTag(); show('play'); hud(); }
  function menu() { s = S.create(level); camY = 0; parts = []; $('hint').classList.remove('on'); Sound.music(null); show('menu'); }
  function finish() {
    const won = s.done === 'home', res = S.result(s), old = Number(store.get('best.' + LEVEL_ID)) || 0, isBest = won && (!old || res < old - .001); if (isBest) store.set('best.' + LEVEL_ID, res.toFixed(3));
    endAt = performance.now(); Sound.music(null); $('hint').classList.remove('on'); $('end').dataset.won = won ? 1 : 0; $('endtitle').textContent = T(won ? 'home' : 'dark');
    $('sum').hidden = !won; $('fail').hidden = won; $('share').hidden = !won; $('copied').textContent = '';
    if (won) { $('r-time').textContent = fmt(s.time); $('r-sweets').textContent = '−' + (s.sweets * S.P.sweetSec).toFixed(1); $('r-total').textContent = fmt(res); $('note').textContent = rival ? (res < rival ? T('beat') : T('behind', { s: (res - rival).toFixed(1) })) : isBest && old ? T('newBest') : T('best') + ': ' + fmt(isBest ? res : old); }
    else { const p = Math.floor(S.progress(s) * 100); $('failway').textContent = T('way', { p }); $('failbar').style.width = p + '%'; $('note').textContent = old ? T('best') + ': ' + fmt(old) : ''; }
    s.result = res; show('end');
  }
  async function share() {
    const url = location.origin + location.pathname + '?c=' + theme.id + '&t=' + Math.round(s.result * 100), text = T('msg', { t: fmt(s.result) });
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(text + ' ' + url); $('copied').textContent = T('copied'); } catch (e) { $('copied').textContent = T('copyFail') + ' ' + url; }
  }
  function words() {
    document.documentElement.lang = lang; document.querySelectorAll('[data-t]').forEach(e => { e.textContent = T(e.dataset.t); }); document.title = T('title');
    $('rival').hidden = !rival; $('rival').textContent = rival ? T('target', { t: fmt(rival) }) : ''; document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === lang)); document.querySelectorAll('[data-c]').forEach(b => { b.setAttribute('aria-pressed', b.dataset.c === theme.id); b.querySelector('span').textContent = TH[b.dataset.c].name[lang]; }); windTag();
  }
  function setTheme(id) { theme = TH[id]; theme.id = id; store.set('city', id); build(); words(); }
  function setLang(l) { lang = l; store.set('lang', l); words(); }
  function size() {
    const dpr = Math.min(4, window.devicePixelRatio || 1), w = innerWidth, h = innerHeight, dw = Math.round(w * dpr), dh = Math.round(h * dpr); scale = Math.max(1, Math.min(Math.floor(dw / 232), Math.floor(dh / 182)));
    W = Math.ceil(dw / scale); H = Math.ceil(dh / scale); cv.width = W; cv.height = H; cv.style.width = W * scale / dpr + 'px'; cv.style.height = H * scale / dpr + 'px'; g.imageSmoothingEnabled = false; base = Math.round(H > W ? H * .53 : H * .7); document.documentElement.style.setProperty('--px', scale / dpr + 'px');
  }

  /* ---------- input ---------- */
  function down(e) {
    if (e.target.closest('[data-ui]')) return; if (mode !== 'play') return; e.preventDefault(); Sound.unlock();
    if (e.target.closest('#b-toss')) { toss = true; $('b-toss').classList.add('hit'); setTimeout(() => $('b-toss').classList.remove('hit'), 110); return; } press = true; holds.add(e.pointerId); $('b-jump').classList.add('hit');
  }
  function up(e) { holds.delete(e.pointerId); if (!holds.size) $('b-jump').classList.remove('hit'); }
  addEventListener('pointerdown', down, { passive: false }); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  document.addEventListener('touchstart', e => { if (mode === 'play' && !e.target.closest('[data-ui]')) e.preventDefault(); }, { passive: false }); document.addEventListener('touchend', () => Sound.unlock()); document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault());
  addEventListener('keydown', e => {
    const k = e.code; if (mode === 'play') { if (['Space', 'ArrowUp', 'KeyW'].includes(k)) { e.preventDefault(); if (!e.repeat) { press = true; holds.add('k'); } } if (['KeyX', 'ArrowRight', 'KeyD', 'Enter'].includes(k)) { e.preventDefault(); if (!e.repeat) toss = true; } if (k === 'Escape') pause(); }
    else if ((k === 'Space' || k === 'Enter') && !e.repeat && !(document.activeElement && document.activeElement.tagName === 'BUTTON' && document.activeElement.offsetParent)) { e.preventDefault(); if (mode === 'pause') resume(); else if (mode === 'menu' || performance.now() - endAt > 600) start(); }
  });
  addEventListener('keyup', e => { if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) holds.delete('k'); });
  function pause() { if (mode === 'play') { Sound.music(null); holds.clear(); show('pause'); } } function resume() { Sound.unlock(); Sound.music(theme.music); acc = 0; show('play'); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); addEventListener('resize', size); addEventListener('orientationchange', () => setTimeout(size, 200));
  const click = (id, fn) => $(id).addEventListener('click', e => { fn(e); e.currentTarget && e.currentTarget.blur && e.currentTarget.blur(); });
  click('go', start); click('again', () => { if (performance.now() - endAt > 350) start(); }); click('share', share); click('tomenu', menu); click('resume', resume); click('pmenu', menu); click('b-pause', pause);
  const snd = () => { document.querySelectorAll('.snd').forEach(b => b.setAttribute('aria-pressed', Sound.isOn())); }; document.querySelectorAll('.snd').forEach(b => b.addEventListener('click', () => { Sound.unlock(); store.set('snd', Sound.toggle() ? 1 : 0); snd(); b.blur(); }));
  document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => { setLang(b.dataset.lang); b.blur(); })); document.querySelectorAll('[data-c]').forEach(b => b.addEventListener('click', () => { setTheme(b.dataset.c); b.blur(); }));

  // crescent and star for the small flags: a disc with a second disc cut out
  const moon = (p, col, x, y, r, dx, r2) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + 1 && (i - dx) * (i - dx) + j * j > r2 * r2) p(col, x + i, y + j, 1, 1); };

  /* ---------- start ---------- */
  const nav = (navigator.language || 'en').slice(0, 2); lang = TEXT[store.get('lang')] ? store.get('lang') : TEXT[nav] ? nav : 'en'; if (store.get('snd') === '0') Sound.setOn(false); snd();
  Object.keys(TH).forEach(id => TH[id].flag(pen($('flag-' + id).getContext('2d')), moon)); const first = TH[q.get('c')] ? q.get('c') : TH[store.get('city')] ? store.get('city') : nav === 'tr' ? 'tr' : 'az';
  size(); setTheme(first); show('menu'); requestAnimationFrame(frame);
  if (document.fonts) document.fonts.load('8px Tiny5', 'ÇƏƏ').then(() => { cache.walls = {}; }).catch(() => { });
  window.__game = { get s() { return s; }, get mode() { return mode; }, level, start, setTheme, setLang, set(o) { Object.assign(s, o); }, input(h, p, t) { if (h) holds.add('bot'); else holds.delete('bot'); if (p) press = true; if (t) toss = true; } };
})();
