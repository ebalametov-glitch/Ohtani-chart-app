/* Country theme: looks, words and music only. It cannot change the rules or the level. */
(window.THEMES = window.THEMES || {}).az = {
  name: { en: 'Azerbaijan', az: 'Azərbaycan', tr: 'Azerbaycan', ru: 'Азербайджан' }, lang: 'az',
  winds: { north: { en: 'Khazri', az: 'Xəzri', tr: 'Hazri', ru: 'Хазри' }, south: { en: 'Gilavar', az: 'Gilavar', tr: 'Gilavar', ru: 'Гилавар' } },
  flag(p, moon) { p('#00a3dd', 0, 0, 36, 8); p('#e4002b', 0, 8, 36, 8); p('#00a651', 0, 16, 36, 8); moon(p, '#fff', 17, 12, 3, 1.5, 2.3); p('#fff', 21, 11, 3, 2); p('#fff', 22, 10, 1, 4); },
  signs: ['ÇAYXANA', 'XALÇA', 'ÇÖRƏK', 'MİSGƏR'],
  sky: [
    ['#38406f', '#7a5583', '#c96f6e', '#f0a35e', '#f9d38a'],
    ['#1f2a55', '#3d3f74', '#7a507f', '#b9686d', '#e09a63'],
    ['#0d1533', '#16224a', '#243362', '#374678', '#55608c']
  ],
  sea: ['#c98a6c', '#5c5a86', '#1d2c56'], far: ['#8d5b74', '#4a4371', '#18244b'], mid: ['#6e4664', '#352f5c', '#111b3c'],
  hero: { H: '#2b211f', h: '#4d3b34', S: '#e3a878', K: '#241a18', C: '#eadfc6', c: '#bba98a', W: '#c73a34', P: '#4a4250', B: '#5f3a26', sash: '#d8322c' },
  hat: ['..HhHHhHH....', '.HHHhHHHHH...', '.hHHHHhHHH...', '.HHhHHHHhH...'],
  cat: ['#f4ead8', '#b98a5c'], gull: ['#f3f1ea', '#a9b2bd'],
  sprites: {
    sweet: { map: ['....a....', '...aba...', '..abcba..', '.abcdcba.', 'abcdddcba', '.ebcdcbe.', '..ebcbe..', '...ebe...', '....e....'], pal: { a: '#ffe09a', b: '#e9a83c', c: '#c97a22', d: '#7fae3f', e: '#9a5a18' } },
    toss: { map: ['..a.a..', '...a...', '.rrrrr.', 'rrwrrrr', 'rrrrrrd', 'rrrrrrd', '.rrrdd.'], pal: { a: '#e8b04a', r: '#d4263a', w: '#ff9aa0', d: '#8f1428' } },
    tea: { map: ['....s...s.......', '.....s...s......', '....s...s.......', '................', '...gggggggggg...', '...gttttttttg...', '...gttttttttg...', '....gttttttg....', '.....gttttg.....', '.....gttttg.....', '....gttttttg....', '...gttlttttttg..', '...gtttttttttg..', '....gttttttg....', '.....gggggg.....', '.pppppppppppppp.', 'pprrpprrpprrpprp', '.pppppppppppppp.', '...dddddddddd...', '................'], pal: { s: '#ffffff88', g: '#fff3da', t: '#c4501c', l: '#f39a4d', p: '#fdf6e6', r: '#c73a34', d: '#a3957c' } }
  },
  // limestone houses, flat roofs with a stone edge, wooden glazed balconies
  roof(p, w, r) {
    p('#3c3540', 0, 0, w, 3); p('#fff0c9', 0, 0, w, 2); p('#e8c88f', 0, 2, w, 5); p('#b8925c', 0, 7, w, 2);
    for (let x = 4; x < w - 6; x += 12) p('#cfa76a', x, 3, 7, 3);
    p('#8a6a45', 0, 9, w, 1);
  },
  wall(p, w, h, r, sign) {
    const base = ['#d3ab72', '#c99d68', '#dbb680'][Math.floor(r() * 3)], dk = '#b08552', lt = '#e4c48f';
    p(base, 0, 10, w, h);
    for (let y = 18; y < h; y += 9) { p(dk, 0, y, w, 1); for (let x = (y / 9 % 2) * 9 | 0; x < w; x += 18) p(dk, x, y - 8, 1, 8); }
    for (let i = 0; i < w * h / 700; i++) p(r() < .5 ? lt : dk, r() * w | 0, 12 + r() * h | 0, 4, 1);
    let x = 14, first = true;
    while (x < w - 56) {
      if (r() < .5) { // wooden balcony with coloured glass
        const bw = 58, y = 30; p('#4b2c1c', x - 3, y - 4, bw + 6, 4); p('#7d4a2b', x, y, bw, 40); p('#a5683d', x, y, bw, 2);
        for (let i = 0; i < 5; i++) { const gx = x + 3 + i * 11; p('#2b1a14', gx, y + 5, 9, 18); p('#ffcf6b', gx + 1, y + 9, 7, 13); p(['#d8433a', '#3a8fb0', '#4d9a58', '#e2a53a', '#8a4b9a'][i], gx + 1, y + 6, 7, 3); p('#7d4a2b', gx + 4, y + 6, 1, 17); }
        for (let i = 0; i < 14; i++) { p('#5d3520', x + 2 + i * 4, y + 27, 2, 10); }
        p('#4b2c1c', x - 3, y + 40, bw + 6, 4); p('#4b2c1c', x + 5, y + 44, 4, 6); p('#4b2c1c', x + bw - 9, y + 44, 4, 6); x += bw + 22;
      } else { this.arch(p, x, 32, r); this.arch(p, x + 28, 32, r); x += 66; }
      first = false;
    }
    if (sign && w > 120) sign(p, Math.min(w - 70, 22 + r() * (w - 110)) | 0, 92, '#2f6f73', '#ffe9b8');
    for (let yy = 124; yy < h; yy += 58) for (let xx = 18 + (yy % 3) * 5; xx < w - 24; xx += 46) this.arch(p, xx, yy, r);
  },
  arch(p, x, y, r) { const on = r() < .6; p('#f0d3a0', x - 2, y - 2, 20, 34); p('#8a623a', x, y + 4, 16, 26); p('#8a623a', x + 2, y + 1, 12, 3); p('#8a623a', x + 5, y - 1, 6, 2); p(on ? '#ffc95e' : '#3d3550', x + 2, y + 5, 12, 23); p(on ? '#ffe7a0' : '#4b4263', x + 4, y + 2, 8, 3); p('#6b4627', x + 7, y + 2, 2, 26); p('#6b4627', x + 2, y + 14, 12, 1); p('#b08552', x - 3, y + 32, 22, 3); },
  // far: Caspian sails; mid: old city wall and the Maiden Tower
  farLayer(p, w, h, c, r) { for (let i = 0; i < 3; i++) { const x = 40 + i * 170; p(c, x, h - 9, 20, 4); p(c, x + 3, h - 5, 14, 2); p(c, x + 9, h - 28, 2, 20); for (let k = 0; k < 9; k++) p(c, x + 12, h - 26 + k * 2, 1 + k, 2); for (let k = 0; k < 6; k++) p(c, x + 8 - k, h - 22 + k * 2, k, 2); } },
  midLayer(p, w, h, c, r, lit) {
    for (let x = 0; x < w; x += 11) { p(c, x, h - 34, 7, 34); p(c, x, h - 30, 11, 30); }
    for (let i = 0; i < 4; i++) { const x = 30 + i * 128; p(c, x, h - 48, 26, 48); for (let k = 0; k < 4; k++) p(c, x + k * 7, h - 53, 5, 5); }
    this.landmark(p, 214, h - 118, c, c, c, 118);
    for (let i = 0; i < 22; i++) p(lit, 10 + r() * (w - 20) | 0, h - 24 + r() * 18 | 0, 2, 3);
  },
  landmark(p, x, y, base, dk, lt, h) { // Maiden Tower: round body with a long buttress
    p(base, x + 8, y, 38, h); p(base, x + 5, y + 6, 44, h - 6); p(base, x + 49, y + 10, 17, h - 10);
    p(lt, x + 9, y + 1, 9, h - 1); p(dk, x + 38, y + 4, 11, h - 4); p(dk, x + 60, y + 12, 6, h - 12);
    if (dk !== base) { for (let k = 14; k < h; k += 6) p(dk, x + 5, y + k, 44, 1); for (let k = 0; k < 4; k++) p('#3a2c33', x + 24, y + 18 + k * 20, 4, 8); }
    p(base, x + 6, y - 3, 42, 4);
  },
  tower: ['#d2a56a', '#a97c48', '#efcf98'],
  music: { bpm: 126, beats: 6, lead: [[0, 7, 2], [2, 8, 1], [3, 7, 1], [4, 5, 1], [5, 4, 1], [6, 5, 2], [8, 4, 1], [9, 1, 2], [12, 0, 2], [14, 1, 1], [15, 4, 1], [16, 5, 1], [17, 7, 1], [18, 5, 3], [24, 12, 2], [26, 10, 1], [27, 8, 1], [28, 7, 1], [29, 8, 1], [30, 7, 3], [36, 5, 1], [37, 7, 1], [38, 5, 1], [39, 4, 1], [40, 1, 1], [41, 4, 1], [42, 0, 4]], len: 48, bass: [0, 0, 5, 0, -2, 0, 5, 0], root: 62, low: [0, 3], high: [2, 4, 5] }
};
