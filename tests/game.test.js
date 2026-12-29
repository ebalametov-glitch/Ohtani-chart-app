const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const Sim = require('../app/sim.js'), { play } = require('./bot.js'), app = path.join(__dirname, '../app');
const L = Sim.buildLevel(1);
test('a careful player finishes the test level without a mistake', () => { const s = play(L); assert.equal(s.done, 'home'); assert.equal(s.falls + s.bumps, 0); assert.ok(s.time > 85 && s.time < 130, 'about a minute and a half: ' + s.time); });
test('the hidden upper way works and gives a better result', () => { const a = play(L), b = play(L, { secret: 1 }); assert.equal(b.done, 'home'); assert.equal(b.falls, 0); assert.ok(Sim.result(b) < Sim.result(a) - 3); });
test('doing nothing loses: the lantern goes out', () => { const s = Sim.create(L); while (!s.done && s.t < 300) Sim.step(s, {}); assert.equal(s.done, 'dark'); assert.ok(Sim.progress(s) < 0.2); });
test('the same input always gives the same result', () => assert.equal(play(L).time, play(L).time));
test('wind: jumps are clearly shorter in the north wind and longer in the south wind', () => {
  const far = w => { const s = Sim.create({ start: 0, roofs: [{ x: -100, y: 0, w: 5000, n: 0 }], plats: [], things: [], zones: [{ x: -999, wind: w }], hints: [], finish: 9e9, length: 9e9 }); s.wind = w; let i = 0; while (i < 3 || !s.ground) Sim.step(s, { press: i++ === 0, hold: true }); return s.x; };
  const [n, c, d] = ['north', 'calm', 'south'].map(far); assert.ok(n < c * 0.85, n + ' ' + c); assert.ok(d > c * 1.25, d + ' ' + c); });
test('forty other levels can also be finished (ready for daily levels)', () => { for (let i = 2; i < 42; i++) { const s = play(Sim.buildLevel(i)); assert.equal(s.done, 'home', 'level ' + i); assert.equal(s.falls, 0, 'level ' + i); } });
test('rules never mention a country, so every country plays the same level', () => assert.ok(!/theme\.|THEMES/.test(fs.readFileSync(app + '/sim.js', 'utf8'))));
test('all languages and both countries are complete', () => {
  const w = {}; new Function('window', ['text.js', 'themes/az.js', 'themes/tr.js'].map(f => fs.readFileSync(path.join(app, f), 'utf8')).join('\n'))(w);
  const keys = Object.keys(w.TEXT.en).sort(); for (const l in w.TEXT) assert.deepEqual(Object.keys(w.TEXT[l]).sort(), keys, l);
  const tk = Object.keys(w.THEMES.az).filter(k => k !== 'arch').sort(); assert.deepEqual(Object.keys(w.THEMES.tr).filter(k => k !== 'win').sort(), tk); });
