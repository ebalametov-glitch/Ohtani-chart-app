/* Country theme: looks, words and music only. It cannot change the rules or the level. */
(window.THEMES = window.THEMES || {}).tr = {
  name: { en: 'Türkiye', az: 'Türkiyə', tr: 'Türkiye', ru: 'Турция' }, lang: 'tr',
  winds: { north: { en: 'Poyraz', az: 'Poyraz', tr: 'Poyraz', ru: 'Пойраз' }, south: { en: 'Lodos', az: 'Lodos', tr: 'Lodos', ru: 'Лодос' } },
  flag(p, moon) { p('#e30a17', 0, 0, 36, 24); moon(p, '#fff', 13, 12, 6, 2, 4.8); p('#fff', 20, 11, 5, 2); p('#fff', 21, 10, 2, 5); },
  signs: ['KAHVE', 'FIRIN', 'BALIK', 'ÇİÇEK', 'KİTAP'],
  // colours of the street and of each hero: [dark, middle, light, highlight]
  ground: { stone: ['#4e5866', '#6b7787', '#8793a2', '#a4b0bc'], gap: '#343c4a', rug: ['#1c4a7a', '#2d7ab0', '#f2ead4', '#c2453c'] },
  cloth: ['#2d6fae', '#fff3dc'], hat: 'cap',
  dress: { messenger: { hat: ['#12403f', '#1f6b68', '#38a097', '#8fe0cc'], coat: ['#16284e', '#28518f', '#4a80c8', '#9cc6f4'], sash: '#e8a02c' }, dancer: { hat: ['#8a5a14', '#d8962a', '#f8cc5c', '#fff2b0'], coat: ['#5a1840', '#97306a', '#d25a92', '#f8a8c4'], sash: '#fff0d2' }, smith: { hat: ['#2c2320', '#4c3a30', '#6c5442', '#8d7058'], coat: ['#3a3a44', '#5e606e', '#888c9a', '#b8becb'], sash: '#7a3a22' }, cat: { hat: ['#7a3c10', '#c8722a', '#f0a650', '#ffd89a'], coat: ['#8e4a16', '#d98434', '#f8b462', '#ffe0a8'], sash: '#2d6fae' } },
  foes: { imp: ['#33103a', '#7a2070', '#c04090', '#ff9ac0'], spit: ['#17314e', '#2a5f88', '#4aa0c0', '#b0ecf4'], ram: ['#2a2018', '#5e4630', '#94704a', '#d8b482'], pot: ['#1c3c5e', '#2f6b98', '#5ea6cc', '#d4f0fa'], boss: ['#123830', '#226650', '#48a076', '#b0eab0'] },
  bossName: { en: 'The Mountain Giant', az: 'Dağ Divi', tr: 'Dağ Devi', ru: 'Горный великан' },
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
  music: { bpm: 150, beats: 9, lead: [[0, 7, 2], [2, 5, 1], [3, 4, 1], [4, 5, 2], [6, 4, 1], [7, 1, 2], [9, 4, 2], [11, 5, 2], [13, 7, 2], [15, 8, 3], [18, 12, 2], [20, 11, 1], [21, 8, 1], [22, 7, 2], [24, 8, 1], [25, 7, 2], [27, 5, 2], [29, 4, 2], [31, 1, 2], [33, 0, 3]], len: 36, bass: [0, 0, 0, 5, -2, 0, 5, 0], root: 64, low: [0, 4], high: [2, 6, 7, 8] }
};
