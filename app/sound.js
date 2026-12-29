/* Small 8-bit sound: everything is generated, no audio files. */
window.Sound = (function () {
  let ac, out, noise, timer, next = 0, beat = 0, song, on = true;
  const f = n => 440 * Math.pow(2, (n - 69) / 12);
  function unlock() {
    if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); out = ac.createGain(); out.gain.value = on ? .5 : 0; out.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate * .4, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    if (ac.state !== 'running') ac.resume().catch(() => {});
  }
  function tone(type, a, b, t, len, v) { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(a, t); if (b !== a) o.frequency.exponentialRampToValueAtTime(b, t + len); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len + .02); }
  function hiss(t, len, v, hz, type) { if (!ac) return; const s = ac.createBufferSource(), g = ac.createGain(), q = ac.createBiquadFilter(); s.buffer = noise; q.type = type || 'bandpass'; q.frequency.value = hz; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(q); q.connect(g); g.connect(out); s.start(t); s.stop(t + len + .02); }
  function tick() {
    if (!ac || !song || ac.state !== 'running') return; const sp = 60 / song.bpm / 2; if (next < ac.currentTime) next = ac.currentTime + .05;
    while (next < ac.currentTime + .25) {
      const b = beat % song.beats, n = beat % song.len, bar = Math.floor(beat / song.beats), up = Math.floor(beat / song.len) % 4 === 3 ? 12 : 0;
      for (const [at, note, len] of song.lead) if (at === n) { tone('square', f(song.root + note + up), f(song.root + note + up), next, sp * len * .95 + .08, .075); tone('square', f(song.root + note + up + .08), f(song.root + note + up + .08), next + .02, sp * len * .6 + .05, .03); }
      if (b === 0 || b === song.low[1]) { const k = f(song.root - 24 + song.bass[bar % song.bass.length]); tone('triangle', k, k, next, sp * 2.2, .26); }
      if (song.low.includes(b)) tone('sine', 150, 55, next, .14, .4); if (song.high.includes(b)) hiss(next, .045, .13, 3800);
      next += sp; beat++;
    }
  }
  const fx = {
    jump: t => tone('square', 260, 560, t, .13, .09), throw: t => tone('square', 700, 330, t, .08, .06), land: t => hiss(t, .05, .12, 500, 'lowpass'),
    break: t => { hiss(t, .18, .3, 2200); tone('square', 420, 120, t, .12, .08); }, shoo: t => { tone('square', 900, 1300, t, .07, .07); tone('square', 1100, 700, t + .08, .1, .07); },
    bump: t => { tone('sawtooth', 200, 60, t, .22, .16); hiss(t, .12, .2, 700); }, fall: t => tone('square', 500, 70, t, .5, .1), sweet: t => { tone('square', 990, 990, t, .05, .05); tone('square', 1320, 1320, t + .05, .08, .05); },
    oil: t => [523, 659, 784].forEach((h, i) => tone('triangle', h, h, t + i * .06, .14, .2)), tea: t => [523, 659, 784, 1046].forEach((h, i) => tone('triangle', h, h, t + i * .08, .22, .22)), bounce: t => tone('square', 220, 990, t, .25, .1),
    wind: t => { hiss(t, .4, .22, 900); hiss(t + .25, .38, .16, 600); }, dark: t => [440, 392, 330, 262].forEach((h, i) => tone('triangle', h, h * .97, t + i * .2, .3, .25)), home: t => [523, 659, 784, 1046, 784, 1046, 1318].forEach((h, i) => tone('square', h, h, t + i * .11, .2, .1)), tick: () => {}
  };
  return { unlock, play(n) { if (ac && on && ac.state === 'running' && fx[n]) fx[n](ac.currentTime); }, music(s) { song = s; beat = 0; next = 0; clearInterval(timer); if (s) timer = setInterval(tick, 60); }, toggle() { on = !on; if (out) out.gain.value = on ? .5 : 0; return on; }, setOn(v) { on = v; if (out) out.gain.value = v ? .5 : 0; }, isOn: () => on };
})();
