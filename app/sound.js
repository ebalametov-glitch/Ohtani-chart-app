/* Small 8-bit sound: everything is generated, no audio files. */
window.Sound = (function () {
  let hot = false, ac, out, noise, timer, next = 0, beat = 0, song, on = true;
  const f = n => 440 * Math.pow(2, (n - 69) / 12);
  function unlock() {
    if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); out = ac.createGain(); out.gain.value = on ? .5 : 0; out.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate * .4, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    if (ac.state !== 'running') ac.resume().catch(() => {});
  }
  function tone(type, a, b, t, len, v) { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(a, t); if (b !== a) o.frequency.exponentialRampToValueAtTime(b, t + len); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len + .02); }
  function hiss(t, len, v, hz, type) { if (!ac) return; const s = ac.createBufferSource(), g = ac.createGain(), q = ac.createBiquadFilter(); s.buffer = noise; q.type = type || 'bandpass'; q.frequency.value = hz; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(q); q.connect(g); g.connect(out); s.start(t); s.stop(t + len + .02); }
  function tick() {
    if (!ac || !song || ac.state !== 'running') return; const sp = 60 / (song.bpm * (hot ? 1.22 : 1.06)) / 2, dn = hot ? -5 : 0; if (next < ac.currentTime) next = ac.currentTime + .05;
    while (next < ac.currentTime + .25) {
      const b = beat % song.beats, n = beat % song.len, bar = Math.floor(beat / song.beats), up = Math.floor(beat / song.len) % 4 === 3 ? 12 : 0;
      for (const [at, note, len] of song.lead) if (at === n) { tone('square', f(song.root + dn + note + up), f(song.root + dn + note + up), next, sp * len * .95 + .08, .075); tone('square', f(song.root + dn + note + up + .08), f(song.root + dn + note + up + .08), next + .02, sp * len * .6 + .05, .03); }
      if (b === 0 || b === song.low[1]) { const k = f(song.root + dn - 24 + song.bass[bar % song.bass.length]); tone('triangle', k, k, next, sp * 2.2, .26); }
      if (song.low.includes(b)) tone('sine', 150, 55, next, .14, .4); if (song.high.includes(b)) hiss(next, .045, .13, 3800);
      next += sp; beat++;
    }
  }
  const S3 = (t, l, w, v, g) => l.forEach((h, i) => tone(w || 'triangle', h, h, t + i * (g || .07), .16, v || .2));
  const fx = {
    shoot: t => tone('square', 620, 240, t, .07, .035), hit: t => tone('square', 190, 120, t, .04, .04), kill: (t, n) => { hiss(t, .1, .16, 1500); tone('square', 300 * Math.pow(1.045, Math.min(24, n || 0)), 120, t, .1, .08); },
    boom: t => { hiss(t, .4, .5, 420, 'lowpass'); tone('sine', 120, 34, t, .35, .5); }, smash: t => { hiss(t, .13, .2, 2600); }, hurt: t => { tone('sawtooth', 260, 60, t, .3, .2); hiss(t, .16, .28, 700); }, coin: (t, n) => tone('square', 1180 + 50 * (n % 8), 1180 + 50 * (n % 8), t, .05, .03),
    roll: t => hiss(t, .16, .16, 1200), spit: t => tone('triangle', 520, 180, t, .14, .12), snort: t => { hiss(t, .25, .2, 320); tone('sawtooth', 90, 60, t, .3, .1); }, thud: t => { tone('sine', 110, 40, t, .2, .4); hiss(t, .1, .2, 400, 'lowpass'); }, gust: t => { hiss(t, .4, .3, 800); hiss(t + .08, .3, .2, 1600); }, zap: t => { tone('sawtooth', 1700, 200, t, .12, .07); hiss(t, .08, .14, 4200); }, claw: t => hiss(t, .06, .16, 3200),
    tea: t => S3(t, [523, 659, 784, 1046]), power: t => S3(t, [392, 523, 659, 784, 1046], 'square', .08, .06), clear: t => S3(t, [523, 659, 784], 'square', .09, .09), secret: t => S3(t, [392, 370, 311, 220, 208, 330, 415, 523], 'square', .08, .09), chest: t => S3(t, [784, 988, 1175, 1568], 'triangle', .2, .08), streak: t => S3(t, [880, 1175, 1480], 'square', .07, .05), revive: t => S3(t, [262, 392, 523, 784, 1046], 'triangle', .3, .08),
    roar: t => { tone('sawtooth', 130, 48, t, .9, .3); tone('sawtooth', 97, 40, t, 1, .25); hiss(t, .8, .3, 500, 'lowpass'); }, bossin: t => { S3(t, [147, 139, 147, 110], 'sawtooth', .16, .28); }, slam: t => { tone('sine', 90, 28, t, .4, .6); hiss(t, .25, .35, 300, 'lowpass'); }, lost: t => S3(t, [440, 392, 330, 262, 196], 'triangle', .28, .2), won: t => S3(t, [523, 659, 784, 1046, 784, 1046, 1318, 1568], 'square', .1, .12), buy: t => S3(t, [659, 988], 'square', .08, .07), ui: t => tone('square', 660, 660, t, .04, .04), no: t => tone('square', 160, 120, t, .12, .08)
  };
  let last = {};
  return { unlock, play(n, v) { if (!(ac && on && ac.state === 'running' && fx[n])) return; const t = ac.currentTime; if (last[n] && t - last[n] < .035) return; last[n] = t; fx[n](t, v); }, music(s) { song = s; beat = 0; next = 0; clearInterval(timer); if (s) timer = setInterval(tick, 60); }, heat(v) { hot = v; }, toggle() { on = !on; if (out) out.gain.value = on ? .5 : 0; return on; }, setOn(v) { on = v; if (out) out.gain.value = v ? .5 : 0; }, isOn: () => on };
})();
