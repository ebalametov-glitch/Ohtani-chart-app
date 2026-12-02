/* 3D grid: every cell is a cube. Cubes drift slowly around their place, as if on short invisible tethers,
   and now and then roll a full turn. The goal cube barely moves; area cubes stay tight to it; each separate
   area cluster hangs on a longer tether. Text sits on the front face only. */
(function () {
  const P = 100, S = 68, GAP = 120, CLUSTER = 3 * P;
  const rand = (a, b) => a + Math.random() * (b - a);
  const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  // A slow, wandering offset: three sines of different speed and phase per axis.
  const drift = (amp, speed) => {
    const wave = () => ({ f1: rand(0.5, 1) * speed, f2: rand(1.1, 1.9) * speed, p1: rand(0, 6.3), p2: rand(0, 6.3) });
    const axes = [wave(), wave(), wave()];
    return (t, scale) => axes.map(w => amp * scale * (0.65 * Math.sin(t * w.f1 + w.p1) + 0.35 * Math.sin(t * w.f2 + w.p2)));
  };

  function face(transform, front, source) {
    const el = front ? document.createElement('button') : document.createElement('div');
    el.className = 'face' + (front ? '' : ' side');
    el.style.width = el.style.height = S + 'px';
    el.style.transform = transform;
    if (front) {
      el.type = 'button';
      el.textContent = source.textContent;
      el.title = source.textContent;
      el.onclick = source.onclick;
    }
    return el;
  }

  window.CubeScene = function (blocks, positions) {
    const scene = document.createElement('div'), world = document.createElement('div');
    scene.className = 'scene';
    world.className = 'world';
    scene.append(world);
    const half = S / 2, many = positions.length > 1;
    const cubes = [];

    positions.forEach((position, b) => {
      const cells = [...blocks[b].children], main = position === 4;
      const ox = many ? (position % 3 - 1) * (CLUSTER + GAP) : 0, oy = many ? (Math.floor(position / 3) - 1) * (CLUSTER + GAP) : 0;
      // The hub of a separate cluster (its area cube) hangs on the longer tether; its actions follow it.
      const hub = !main ? drift(0.42 * P, 0.32) : null;
      cells.forEach((cell, i) => {
        const kind = cell.classList.contains('goal') ? 'goal' : cell.classList.contains('area') ? 'area' : cell.classList.contains('empty') ? 'empty' : 'action';
        const el = document.createElement('div');
        el.className = 'cube ' + kind;
        el.style.width = el.style.height = S + 'px';
        el.style.left = el.style.top = -half + 'px';
        el.append(face(`translateZ(${half}px)`, true, cell), face(`rotateY(180deg) translateZ(${half}px)`),
          face(`rotateY(90deg) translateZ(${half}px)`), face(`rotateY(-90deg) translateZ(${half}px)`),
          face(`rotateX(90deg) translateZ(${half}px)`), face(`rotateX(-90deg) translateZ(${half}px)`));
        world.append(el);
        const self = i === 4 ? (main ? drift(0.02 * P, 0.2) : null) : drift(main ? 0.13 * P : 0.12 * P, main ? 0.35 : 0.4);
        cubes.push({
          el, kind, base: [ox + (i % 3 - 1) * P, oy + (Math.floor(i / 3) - 1) * P, 0],
          own: self, hub: !main && i !== 4 ? hub : null, centre: !main && i === 4 ? hub : null,
          next: rand(4000, 36000), roll: null
        });
      });
    });

    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const worldSize = many ? 3 * CLUSTER + 2 * GAP + 0.9 * P : CLUSTER + 0.5 * P;
    let tiltX = 34, tiltY = 0, last = 0;
    scene.onpointermove = e => {
      if (e.pointerType === 'touch') return;
      const box = scene.getBoundingClientRect();
      tiltY = ((e.clientX - box.left) / box.width - 0.5) * 30;
      tiltX = 34 - ((e.clientY - box.top) / box.height - 0.5) * 16;
    };

    function frame(now) {
      if (!scene.isConnected && last) return; // the screen changed: stop
      last = now;
      const t = reduced.matches ? 0 : now / 1000, width = scene.clientWidth || 600;
      const k = Math.min(1.1, 0.78 * width / worldSize);
      scene.style.height = Math.round(worldSize * k * (many ? 1.08 : 1.05)) + 'px';
      world.style.transform = `scale(${k}) rotateX(${tiltX}deg) rotateY(${tiltY}deg)`;
      for (const c of cubes) {
        const a = c.own ? c.own(t, 1) : [0, 0, 0], h = c.hub ? c.hub(t, 1) : c.centre ? c.centre(t, 1) : [0, 0, 0];
        let turn = '';
        if (!reduced.matches) {
          if (!c.roll && now > c.next) c.roll = { start: now, axis: ['X', 'Y', 'Z'][Math.floor(Math.random() * 3)], dir: Math.random() < 0.5 ? 1 : -1 };
          if (c.roll) {
            const p = (now - c.roll.start) / 1500;
            if (p >= 1) { c.roll = null; c.next = now + rand(10000, 40000); }
            else turn = ` rotate${c.roll.axis}(${c.roll.dir * 360 * ease(p)}deg)`;
          }
        }
        c.el.style.transform = `translate3d(${c.base[0] + a[0] + h[0]}px, ${c.base[1] + a[1] + h[1]}px, ${c.base[2] + a[2] * 0.6 + h[2] * 0.5 + (c.kind === 'goal' ? 30 : 0)}px)${turn}`;
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    return scene;
  };
})();
