/* Country theme: looks, words and music only. It cannot change the rules or the level. */
(window.THEMES = window.THEMES || {}).az = {
  name: { en: 'Azerbaijan', az: 'Azərbaycan', tr: 'Azerbaycan', ru: 'Азербайджан' }, lang: 'az',
  winds: { north: { en: 'Khazri', az: 'Xəzri', tr: 'Hazri', ru: 'Хазри' }, south: { en: 'Gilavar', az: 'Gilavar', tr: 'Gilavar', ru: 'Гилавар' } },
  flag(p, moon) { p('#00a3dd', 0, 0, 36, 8); p('#e4002b', 0, 8, 36, 8); p('#00a651', 0, 16, 36, 8); moon(p, '#fff', 17, 12, 3, 1.5, 2.3); p('#fff', 21, 11, 3, 2); p('#fff', 22, 10, 1, 4); },
  signs: ['ÇAYXANA', 'XALÇA', 'ÇÖRƏK', 'MİSGƏR'],
  // colours of the street and of each hero: [dark, middle, light, highlight]
  ground: { stone: ['#6b5a4c', '#8d7760', '#a68e70', '#bda582'], gap: '#4a3c38', rug: ['#8e2230', '#c23a3a', '#e8b04a', '#23405e'] },
  cloth: ['#c23a3a', '#fff0d2'], hat: 'papaq',
  dress: { messenger: { hat: ['#1d1517', '#35272a', '#4e3a3c', '#6b5352'], coat: ['#8f8069', '#cdbd9c', '#efe5cb', '#fffaf0'], sash: '#c8322c' }, dancer: { hat: ['#7a1530', '#c0284a', '#ef5a5e', '#ffc06a'], coat: ['#0f4a50', '#1c7a78', '#3fb0a0', '#9ae6cc'], sash: '#f0b03c' }, smith: { hat: ['#3a2418', '#5a3b26', '#7a5436', '#9c7048'], coat: ['#4a2c1c', '#7c4b2c', '#a86c40', '#cf965e'], sash: '#3a2a26' }, cat: { hat: ['#8a5a34', '#d9a25e', '#f7dfb4', '#fffaf0'], coat: ['#a08c70', '#e3d2b2', '#fff6e2', '#ffffff'], sash: '#c8322c' } },
  foes: { imp: ['#1d1440', '#43308a', '#7355c8', '#b79cff'], spit: ['#0e3a40', '#1b7070', '#38b098', '#a8f0c8'], ram: ['#3b1a1c', '#7a332c', '#b4583c', '#eea566'], pot: ['#6a2c1c', '#b05a34', '#dd8a54', '#ffd0a0'], boss: ['#23264e', '#434a8a', '#6d7cc4', '#b6c8f8'] },
  bossName: { en: 'The White Div', az: 'Ağ Div', tr: 'Ak Dev', ru: 'Белый Див' },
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
  music: { bpm: 126, beats: 6, lead: [[0, 7, 2], [2, 8, 1], [3, 7, 1], [4, 5, 1], [5, 4, 1], [6, 5, 2], [8, 4, 1], [9, 1, 2], [12, 0, 2], [14, 1, 1], [15, 4, 1], [16, 5, 1], [17, 7, 1], [18, 5, 3], [24, 12, 2], [26, 10, 1], [27, 8, 1], [28, 7, 1], [29, 8, 1], [30, 7, 3], [36, 5, 1], [37, 7, 1], [38, 5, 1], [39, 4, 1], [40, 1, 1], [41, 4, 1], [42, 0, 4]], len: 48, bass: [0, 0, 5, 0, -2, 0, 5, 0], root: 62, low: [0, 3], high: [2, 4, 5] }
};
