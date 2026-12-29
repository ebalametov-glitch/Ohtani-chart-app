/* Country theme: looks, words and music only. It cannot change the rules or the level. */
(window.THEMES = window.THEMES || {}).tr = {
  name: { en: 'Türkiye', az: 'Türkiyə', tr: 'Türkiye', ru: 'Турция' }, lang: 'tr',
  winds: { north: { en: 'Poyraz', az: 'Poyraz', tr: 'Poyraz', ru: 'Пойраз' }, south: { en: 'Lodos', az: 'Lodos', tr: 'Lodos', ru: 'Лодос' } },
  flag(p, moon) { p('#e30a17', 0, 0, 36, 24); moon(p, '#fff', 13, 12, 6, 2, 4.8); p('#fff', 20, 11, 5, 2); p('#fff', 21, 10, 2, 5); },
  signs: ['KAHVE', 'FIRIN', 'BALIK', 'ÇİÇEK', 'KİTAP'],
  sky: [
    ['#2f5a86', '#5d7ea0', '#c58d8b', '#f2a477', '#fbd09a'],
    ['#1b355f', '#34507f', '#76638f', '#c0727a', '#eaa273'],
    ['#0a1a36', '#11284f', '#1d3a68', '#30507e', '#4d6b93']
  ],
  sea: ['#6f93a5', '#40628c', '#14305a'], far: ['#8a7a95', '#465580', '#132a52'], mid: ['#5b5a80', '#2f3f6a', '#0d2044'],
  hero: { H: '#2f7d7a', h: '#1f5856', S: '#dfa273', K: '#2a1b14', C: '#28518f', c: '#1b3868', W: '#f3ead6', P: '#c9b083', B: '#4e2f20', sash: '#e8a02c' },
  hat: ['.............', '...HHHHH.....', '..HHHHHHHh...', '..hhhhhhhh...'],
  cat: ['#e39a4a', '#b46b27'], gull: ['#ffffff', '#9fb0c2'],
  sprites: {
    sweet: { map: ['..aaaaa..', '.abcbcba.', 'abca.acba', 'acb...bca', 'ab.....ba', 'acb...bce', 'abca.acbe', '.abcbcbe.', '..aeeee..'], pal: { a: '#e8a552', b: '#c97a2b', c: '#ffe3a6', e: '#8d4f17' } },
    toss: { map: ['...a...', '..bbb..', '.bbbbb.', 'bblbbbd', 'bbbbbbd', '.ccccc.', '..ccc..'], pal: { a: '#e9c48c', b: '#7b3a1e', l: '#c47a4c', d: '#4d2210', c: '#d9ab74' } },
    tea: { map: ['.....s...s......', '....s...s.......', '.....s...s......', '................', '................', '..cccccccccc....', '..ckkkkkkkkc....', '..clccccccccaaa.', '..clcrccrccc..a.', '..clrrrrrrcc..a.', '..clcrccrccc..a.', '..clccccccccaaa.', '...cccccccc.....', '....cccccc......', '.....cccc.......', '.pppppppppppppp.', 'pbbppbbppbbppbbp', '.pppppppppppppp.', '...dddddddddd...', '................'], pal: { s: '#ffffff88', c: '#f6f3ea', l: '#ffffff', k: '#4a2413', r: '#2d6fae', a: '#d8d2c2', p: '#f6f3ea', b: '#2d6fae', d: '#9aa3ab' } }
  },
  // painted wooden houses, tiled roofs, bay windows
  roof(p, w, r) {
    p('#ffd2a1', 0, 0, w, 2); p('#d9623c', 0, 2, w, 7);
    for (let x = 0; x < w; x += 6) { p('#f08a55', x, 2, 3, 6); p('#9c3d25', x + 5, 2, 1, 7); p('#9c3d25', x, 8, 5, 1); }
    p('#5d2a20', 0, 9, w, 1);
  },
  wall(p, w, h, r, sign) {
    const [base, dk, lt] = [['#d9a441', '#b98429', '#efc36a'], ['#4f8f8b', '#3b7370', '#6fb0ab'], ['#c4685a', '#a24e43', '#de8a7b'], ['#8aa05a', '#6d8243', '#a8bd78'], ['#cdbfa4', '#aea085', '#e6dabf']][Math.floor(r() * 5)];
    p(base, 0, 10, w, h); for (let y = 16; y < h; y += 5) p(dk, 0, y, w, 1);
    p('#f4ead2', 0, 10, 4, h); p('#f4ead2', w - 4, 10, 4, h);
    let x = 14;
    while (x < w - 54) {
      if (r() < .45) { // bay window (cumba)
        const y = 22, bw = 54; p('#5d2a20', x - 3, y - 3, bw + 6, 3); p(lt, x, y, bw, 46); p('#f4ead2', x, y, 2, 46); p('#f4ead2', x + bw - 2, y, 2, 46);
        for (let i = 0; i < 3; i++) this.win(p, x + 5 + i * 16, y + 8, r, 12);
        p('#f4ead2', x, y + 44, bw, 3); for (let k = 0; k < 5; k++) p(dk, x + 4 + k * 3, y + 47 + k, bw - 8 - k * 6, 1); x += bw + 20;
      } else { this.win(p, x + 4, 30, r, 16); this.win(p, x + 34, 30, r, 16); x += 68; }
    }
    if (sign && w > 120) sign(p, Math.min(w - 70, 22 + r() * (w - 110)) | 0, 88, '#7d2a2a', '#fff0cf');
    for (let yy = 120; yy < h; yy += 56) for (let xx = 18 + (yy % 3) * 5; xx < w - 24; xx += 44) this.win(p, xx, yy, r, 16);
  },
  win(p, x, y, r, ww) { const on = r() < .6; p('#f4ead2', x - 2, y - 2, ww + 4, 30); p(on ? '#ffc95e' : '#2c3a58', x, y, ww, 26); p(on ? '#ffe7a0' : '#3b4b6d', x + 1, y + 1, ww / 2 - 2 | 0, 9); p('#f4ead2', x + (ww / 2 | 0) - 1, y, 2, 26); p('#f4ead2', x, y + 11, ww, 2); p('#f4ead2', x - 3, y + 27, ww + 6, 3); },
  farLayer(p, w, h, c, r) { for (let x = 0; x < w; x++) { const y = 10 + 7 * Math.sin(x / 512 * 6.283 * 2) + 5 * Math.sin(x / 512 * 6.283 * 5 + 1) | 0; p(c, x, h - y - 6, 1, y + 6); } for (let i = 0; i < 26; i++) { const x = r() * w | 0; p(c, x, h - 24 - r() * 8 | 0, 8, 20); } },
  midLayer(p, w, h, c, r, lit) {
    for (let x = 0; x < w; x += 24) { const t = 22 + 14 * Math.sin(x / 512 * 6.283) + r() * 16 | 0; p(c, x, h - t, 23, t); for (let k = 0; k < 5; k++) p(c, x + k * 2 + 1, h - t - k - 1, 21 - k * 4, 1); }
    this.landmark(p, 220, h - 112, c, c, c, 112);
    for (let i = 0; i < 40; i++) p(lit, 6 + r() * (w - 12) | 0, h - 20 + r() * 16 | 0, 2, 3);
  },
  landmark(p, x, y, base, dk, lt, h) { // Galata Tower: round body, gallery and pointed roof
    const roof = base === dk ? base : '#4d6374', ed = base === dk ? base : '#394b59';
    for (let k = 0; k < 24; k++) { const hw = 1 + k * .72 | 0; p(roof, x + 27 - hw, y - 26 + k, hw * 2, 1); p(ed, x + 27 + (hw / 2 | 0), y - 26 + k, hw - (hw / 2 | 0), 1); }
    p(base, x + 26, y - 31, 2, 6); p(base, x + 11, y - 2, 32, 12); p(dk, x + 8, y + 10, 38, 4); p(base, x + 9, y + 14, 36, h - 14);
    p(lt, x + 11, y + 14, 8, h - 14); p(dk, x + 36, y + 14, 9, h - 14);
    if (dk !== base) { for (let k = 20; k < h; k += 7) p(dk, x + 9, y + k, 36, 1); for (let i = 0; i < 4; i++) p('#ffd27a', x + 14 + i * 7, y + 1, 4, 7); for (let k = 0; k < 3; k++) p('#3a3444', x + 25, y + 24 + k * 22, 4, 8); }
  },
  tower: ['#c9b9a0', '#9f8f78', '#e5d8c0'],
  music: { bpm: 150, beats: 9, lead: [[0, 7, 2], [2, 5, 1], [3, 4, 1], [4, 5, 2], [6, 4, 1], [7, 1, 2], [9, 4, 2], [11, 5, 2], [13, 7, 2], [15, 8, 3], [18, 12, 2], [20, 11, 1], [21, 8, 1], [22, 7, 2], [24, 8, 1], [25, 7, 2], [27, 5, 2], [29, 4, 2], [31, 1, 2], [33, 0, 3]], len: 36, bass: [0, 0, 0, 5, -2, 0, 5, 0], root: 64, low: [0, 4], high: [2, 6, 7, 8] }
};
