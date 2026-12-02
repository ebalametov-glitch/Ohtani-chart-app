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
    const cubes = [], edges = [], goal = [], areaOf = {}, hubOf = {}, actionsOf = {};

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
        const node = {
          el, kind, base: [ox + (i % 3 - 1) * P, oy + (Math.floor(i / 3) - 1) * P, 0],
          own: self, hub: !main && i !== 4 ? hub : null, centre: !main && i === 4 ? hub : null,
          next: rand(4000, 36000), roll: null, links: []
        };
        cubes.push(node);
        if (kind === 'goal') goal.push(node);
        else if (main) areaOf[i] = node;
        else if (i === 4) hubOf[position] = node;
        else (actionsOf[position] = actionsOf[position] || []).push(node);
      });
    });

    // Invisible links: goal - areas (short), area - its cluster's area cube (long), area cube - actions (short).
    const link = (a, b, delay) => { if (a && b && a.kind !== 'empty' && b.kind !== 'empty') { a.links.push([b, delay]); b.links.push([a, delay]); } };
    goal.forEach(g => Object.values(areaOf).forEach(a => link(g, a, 260)));
    Object.keys(areaOf).forEach(i => link(areaOf[i], hubOf[i], 720));
    Object.keys(hubOf).forEach(i => (actionsOf[i] || []).forEach(a => link(hubOf[i], a, 300)));

    // Now and then an impulse runs along the links, lighting cubes one after another.
    const flash = node => { node.el.classList.add('pulse'); setTimeout(() => node.el.classList.remove('pulse'), 650); };
    function impulse() {
      const live = cubes.filter(c => c.links.length);
      if (!scene.isConnected || !live.length) return;
      const seen = new Set(), run = (node, wait, depth) => {
        seen.add(node);
        setTimeout(() => { if (scene.isConnected) flash(node); }, wait);
        if (depth >= 4) return;
        node.links.filter(([n]) => !seen.has(n)).sort(() => Math.random() - 0.5).slice(0, depth === 0 ? 2 : 1)
          .forEach(([n, d]) => run(n, wait + d, depth + 1));
      };
      run(Math.random() < 0.4 && goal[0] ? goal[0] : live[Math.floor(Math.random() * live.length)], 0, 0);
    }
    const pulses = setInterval(() => { if (!scene.isConnected) clearInterval(pulses); else if (!reduced.matches && !document.hidden) impulse(); }, 2600);

    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const worldSize = many ? 3 * CLUSTER + 2 * GAP + 0.9 * P : CLUSTER + 0.5 * P;
    // The whole board sways on its own; the mouse (or a finger drag) steers it, then it eases back.
    let last = 0, aimX = 0, aimY = 0, steerX = 0, steerY = 0, drag = null;
    scene.onpointermove = e => {
      const box = scene.getBoundingClientRect();
      if (e.pointerType !== 'touch') { aimY = ((e.clientX - box.left) / box.width - 0.5) * 50; aimX = -((e.clientY - box.top) / box.height - 0.5) * 24; }
      else if (drag) { aimY = Math.max(-40, Math.min(40, drag.y + (e.clientX - drag.x) * 0.25)); }
    };
    scene.onpointerdown = e => { if (e.pointerType === 'touch') drag = { x: e.clientX, y: aimY }; };
    scene.onpointerup = scene.onpointercancel = scene.onpointerleave = () => { drag = null; aimX = aimY = 0; };

    function frame(now) {
      if (!scene.isConnected && last) return; // the screen changed: stop
      last = now;
      const t = reduced.matches ? 0 : now / 1000, width = scene.clientWidth || 600;
      const k = Math.min(1.1, 0.78 * width / worldSize);
      scene.style.height = Math.round(worldSize * k * (many ? 1.08 : 1.05)) + 'px';
      steerX += (aimX - steerX) * 0.06;
      steerY += (aimY - steerY) * 0.06;
      const swayX = reduced.matches ? 0 : 5 * Math.sin(t * 0.21), swayY = reduced.matches ? 0 : 11 * Math.sin(t * 0.13) + 4 * Math.sin(t * 0.37 + 1);
      world.style.transform = `scale(${k}) rotateX(${36 + swayX + steerX}deg) rotateY(${swayY + steerY}deg)`;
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
