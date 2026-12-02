(function () {
  const L = Logic;
  const KEY = 'goal-chart-v1';
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const narrow = matchMedia('(max-width: 760px)');
  const view = document.getElementById('view');
  const dialog = document.getElementById('dialog');

  const now = new Date();
  const today = new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

  let state = load();
  const ui = { tab: 'today', date: null, report: 0, month: null, week: L.monday(today), day: L.weekday(today), goal: 0, zoom: 4, view3d: (() => { try { return localStorage.getItem('goal-chart-3d') === '1'; } catch (e) { return false; } })(), scroll: 12 * 24 };

  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(KEY));
      if (L.validate(data)) return data;
    } catch (e) { /* storage unavailable or damaged: start empty */ }
    return L.empty();
  }
  let saveFailed = false;
  function save() {
    persist();
    sync.soon();
    render();
  }

  // Tiny element builder; text is always inserted as text, never as HTML.
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k === 'style') el.style.cssText = v;
      else if (k in el) el[k] = v;
      else el.setAttribute(k, v);
    }
    el.append(...kids.flat().filter(x => x !== null && x !== undefined && x !== false));
    return el;
  }
  const btn = (text, onclick, cls = '') => h('button', { type: 'button', textContent: text, onclick, className: cls });
  const field = (label, control) => h('label', { className: 'field' }, label, control);
  const input = (value, props = {}) => h('input', { value, ...props });
  const select = (options, value) => {
    const el = h('select', {}, options.map(([v, t]) => h('option', { value: v, textContent: t })));
    el.value = value;
    return el;
  };
  const check = (text, checked) => {
    const box = h('input', { type: 'checkbox', checked });
    return { box, el: h('label', { className: 'check' }, box, text) };
  };

  function open(title, ...content) {
    dialog.replaceChildren(h('div', { className: 'row' }, h('strong', { className: 'grow', textContent: title }), btn('Close', () => dialog.close())), ...content.flat().filter(Boolean));
    if (!dialog.open) dialog.showModal();
  }
  function confirmThen(question, yes) {
    open('Please confirm', h('p', { textContent: question }), btn('Yes, do it', () => { dialog.close(); yes(); }, 'danger'));
  }

  const screens = TrackingScreens({
    h, btn, field, input, select, open, save, ui, state: () => state, render: () => render(), close: () => dialog.close(),
    snooze: (...args) => notifications.snooze(...args)
  });
  const reports = ReportScreens({ h, btn, field, select, ui, state: () => state, render: () => render() });
  const advice = AdviceScreen({ h, btn, field, input, open, close: () => dialog.close(), render: () => render() });
  const notifications = PushCard({ h, btn, field, input, state: () => state, save });
  let syncStatus = '';
  let sync = { soon() {} };
  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); saveFailed = false; }
    catch (e) { saveFailed = true; }
  }

  function render() {
    if (screens.refresh()) { persist(); sync.soon(); } // record what was due on days that have just closed
    document.getElementById('tabs').replaceChildren(...[['today', 'Today'], ['history', 'History'], ['progress', 'Progress'], ['schedule', 'Schedule'], ['grid', 'Grid'], ['actions', 'Actions'], ['advice', 'Advice'], ['data', 'Settings']]
      .map(([id, name]) => btn(name, () => { ui.tab = id; ui.date = null; ui.month = null; render(); }, ui.tab === id ? 'on' : '')));
    view.replaceChildren(...[
      syncStatus === 'signin' && h('p', { className: 'warn' }, 'Sign-in expired. Changes are kept on this device. ', btn('Sign in again', () => location.reload())),
      (syncStatus === 'error' || syncStatus === 'offline') && h('p', { className: 'muted', textContent: (syncStatus === 'offline' ? 'Offline.' : 'Could not sync.') + ' Changes are kept on this device and will sync later.' }),
      saveFailed && h('p', { className: 'warn', textContent: 'This browser could not save. Copy a backup before closing.' }),
      ...{ today: screens.today, history: screens.history, progress: reports.progress, advice: advice.screen, schedule, grid, actions, data }[ui.tab]()
    ].filter(Boolean));
    const scroller = view.querySelector('.scroll');
    if (scroller) { scroller.scrollTop = ui.scroll; scroller.onscroll = () => { ui.scroll = scroller.scrollTop; }; }
  }

  /* ---------- Schedule ---------- */
  const short = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const hours = m => (m / 60).toFixed(1).replace('.0', '') + ' h';

  function loadWarning() {
    const over = DAYS.map((name, i) => [name, L.actionsOn(state, L.addDays(ui.week, i)).length]).filter(([, n]) => n > L.LIMIT_PER_DAY);
    return over.length > 0 && h('p', { className: 'warn', textContent: 'Heavy load (over ' + L.LIMIT_PER_DAY + ' actions): ' + over.map(([d, n]) => d + ' ' + n).join(', ') });
  }

  function schedule() {
    const shown = narrow.matches ? [ui.day] : [0, 1, 2, 3, 4, 5, 6];
    const dates = DAYS.map((_, i) => L.addDays(ui.week, i));
    const weekFree = dates.reduce((n, d) => n + L.freeMinutes(state, d), 0);
    const background = Object.values(state.items).filter(i => i.kind === 'background');
    const chipsFor = (date, day) => background.filter(i => (i.date ? i.date === date : !(i.skips || []).includes(date) && (!i.slots.length || i.slots.some(s => s.day === day))));

    const color = L.colors(state.items);
    const column = day => {
      const date = dates[day];
      const bad = new Set(L.clashes(state, date).map(o => o.item.id + o.from));
      const col = h('div', { className: 'col', onclick: e => {
        if (e.target !== col) return;
        const start = Math.floor(e.offsetY / 24) * 30;
        editItem(null, date, { day, start, end: (start + 60) % L.DAY });
      } });
      // Background items are listed as chips above the day instead.
      for (const o of L.occurrences(state, date).filter(o => L.blocking(o.item))) {
        const clash = bad.has(o.item.id + o.from);
        col.append(h('button', {
          type: 'button',
          className: ['block', 'c' + color[o.item.id], o.item.type, o.item.kind, clash ? 'clash' : ''].join(' '),
          style: `top:${o.from * 0.8}px;height:${Math.max(18, (o.to - o.from) * 0.8)}px`,
          title: (clash ? 'Clash. ' : '') + o.item.title,
          onclick: () => editItem(o.item, o.startDate, o.slot)
        }, (o.item.actionId ? '◉ ' : '') + (clash ? '⚠ ' : '') + o.item.title, h('br'), ' ' + L.toTime(o.slot.start) + '–' + L.toTime(o.slot.end)));
      }
      return col;
    };

    return [
      h('div', { className: 'row' },
        btn('‹', () => { ui.week = L.addDays(ui.week, -7); render(); }),
        h('strong', { textContent: short(dates[0]) + ' – ' + short(dates[6]) }),
        btn('›', () => { ui.week = L.addDays(ui.week, 7); render(); }),
        btn('This week', () => { ui.week = L.monday(today); ui.day = L.weekday(today); render(); }),
        h('span', { className: 'grow' }),
        btn('+ Add item', () => editItem(null, dates[ui.day], { day: ui.day, start: 1080, end: 1140 }), 'primary')),
      h('p', { className: 'muted', textContent: 'Free this week: ' + hours(weekFree) + ' · ◉ = also an action · tap an empty time to add' }),
      loadWarning(),
      narrow.matches && h('div', { className: 'row days' }, DAYS.map((d, i) => btn(d, () => { ui.day = i; render(); }, i === ui.day ? 'on' : ''))),
      h('div', { className: 'week', style: '--days:' + shown.length },
        h('div'),
        shown.map(i => h('div', { className: 'head' }, DAYS[i] + ' ' + short(dates[i]),
          h('small', { textContent: 'free ' + hours(L.freeMinutes(state, dates[i])) }),
          h('div', { className: 'chips' }, chipsFor(dates[i], i).map(item => {
            const s = item.slots.find(x => item.date || x.day === i);
            return btn((s ? L.toTime(s.start) + ' ' : '') + item.title, () => editItem(item, dates[i], s), 'c' + color[item.id]);
          }))))),
      h('div', { className: 'scroll' },
        h('div', { className: 'week', style: '--days:' + shown.length },
          h('div', { className: 'hours' }, Array.from({ length: 24 }, (_, i) => h('span', { style: `top:${i * 48}px`, textContent: L.toTime(i * 60) }))),
          shown.map(column)))
    ];
  }

  function editItem(item, date, slot) {
    const isNew = !item;
    const allDayNow = !isNew && !item.slots.length;
    const draft = item || { id: L.uid(), title: '', kind: 'fixed', type: 'normal', slots: [slot] };
    const first = slot || draft.slots[0] || { day: L.weekday(date), start: 1080, end: 1140 };
    const title = input(draft.title, { placeholder: 'e.g. Gym' });
    const kind = select([['fixed', 'Fixed: no overlaps'], ['flexible', 'Flexible: placed in free time'], ['background', 'Background: can overlap']], draft.kind);
    const type = select([['normal', 'Activity'], ['travel', 'Travel'], ['rest', 'Rest'], ['sleep', 'Sleep']], draft.type || 'normal');
    const start = input(L.toTime(first.start), { type: 'time', step: 1800 });
    const end = input(L.toTime(first.end), { type: 'time', step: 1800 });
    const days = DAYS.map((d, i) => check(d, isNew ? i === first.day : draft.slots.some(s => s.day === i && s.start === first.start && s.end === first.end)));
    const once = check('Only on ' + short(date), !!draft.date);
    const track = select([['', 'No, schedule only'], ['new', 'Yes, as a new action'],
      ...Object.values(state.actions).map(a => [a.id, 'Yes: ' + a.name])], draft.actionId || '');
    const allDay = check('All day, no set time (background items only)', allDayNow);
    const message = h('div', { className: 'warn' });
    let picked = null; // null: keep or choose automatically
    const current = isNew ? undefined : L.colors(state.items)[item.id];
    const swatches = L.COLORS.map((name, n) => {
      const el = btn(n === current ? '✓' : '', () => {
        picked = n;
        swatches.forEach(s => { s.textContent = s === el ? '✓' : ''; });
      }, 'swatch c' + n);
      el.title = name;
      el.setAttribute('aria-label', name);
      return el;
    });

    // Slots at other times of the week are kept as they are.
    const others = isNew || draft.date ? [] : draft.slots.filter(s => !(s.start === first.start && s.end === first.end));

    function build() {
      const time = t => Math.round(L.toMin(t) / 30) * 30 % L.DAY;
      const timed = !(kind.value === 'background' && allDay.box.checked);
      if (!title.value.trim()) return { error: 'Give the item a name.' };
      if (timed && (!start.value || !end.value)) return { error: 'Set both start and end.' };
      const chosen = once.box.checked ? [L.weekday(draft.date || date)] : days.map((c, i) => (c.box.checked ? i : -1)).filter(i => i >= 0);
      if (timed && !chosen.length) return { error: 'Choose at least one day.' };
      const mine = timed ? chosen.map(day => ({ day, start: time(start.value), end: time(end.value) })) : [];
      const kept = once.box.checked ? [] : others.filter(s => !chosen.includes(s.day));
      const next = { ...draft, title: title.value.trim(), kind: kind.value, type: type.value, slots: [...kept, ...mine] };
      if (once.box.checked) next.date = draft.date || date; else delete next.date;
      return { next };
    }

    function commit(next) {
      if (track.value === 'new') {
        const id = L.uid();
        next.actionId = id;
        state.actions[id] = { id, name: next.title, mode: 'check', successPct: 80, freq: next.slots.length ? 'schedule' : 'daily' };
      } else if (track.value) next.actionId = track.value;
      else delete next.actionId;
      if (picked !== null) next.color = picked;
      state.items[next.id] = next;
      // The same name shares one colour; every item then keeps its colour when others are deleted.
      if (picked !== null) for (const other of Object.values(state.items))
        if (other.title.trim().toLowerCase() === next.title.toLowerCase()) other.color = picked;
      const color = L.colors(state.items);
      for (const other of Object.values(state.items)) other.color = color[other.id];
    }

    function trySave() {
      const { next, error } = build();
      if (error) { message.textContent = error; return; }
      const found = L.conflicts(state, next);
      if (found.length) {
        message.replaceChildren(...found.map(f => {
          const s = next.slots[f.index];
          const near = L.nearestFree(state, next, s);
          return h('div', {}, `${DAYS[s.day]}: overlaps ${f.other.title}. `,
            near ? `Nearest free: ${L.toTime(near.start)}–${L.toTime(near.end)}` : 'No free slot that day.');
        }));
        const s = next.slots[found[0].index];
        const near = L.nearestFree(state, next, s);
        if (near) message.append(btn('Use that time', () => { start.value = L.toTime(near.start); end.value = L.toTime(near.end); message.replaceChildren(); }));
        return;
      }
      commit(next);
      dialog.close();
      save();
    }

    function suggest() {
      const { next, error } = build();
      if (error) { message.textContent = error; return; }
      const day = next.slots.length ? next.slots[next.slots.length - 1].day : first.day;
      const duration = next.slots.length ? L.length(next.slots[next.slots.length - 1]) : 60;
      const free = L.freeSlots(state, { ...next, kind: 'flexible' }, day, duration);
      message.replaceChildren(h('div', { className: 'muted', textContent: free.length ? 'Free on ' + DAYS[day] + ':' : 'No free slot on ' + DAYS[day] + ' between 07:00 and 22:00.' }),
        h('div', { className: 'row' }, free.map(s => btn(L.toTime(s.start), () => { start.value = L.toTime(s.start); end.value = L.toTime(s.end); }))));
    }

    // Replace one date of a weekly item with a one-off copy, or just remove that date.
    function thisDateOnly(move) {
      const skipped = { ...draft, skips: [...(draft.skips || []), date] };
      state.items[draft.id] = skipped;
      const copy = { ...draft, id: L.uid(), date, slots: [{ ...first, day: L.weekday(date) }] };
      delete copy.skips;
      if (move) { state.items[copy.id] = copy; save(); editItem(copy, date); }
      else { dialog.close(); save(); }
    }

    open(isNew ? 'New item' : 'Edit item',
      field('Name', title),
      h('div', { className: 'muted', textContent: isNew ? 'Colour (automatic if you do not pick one)' : 'Colour (applies to all items with this name)' }),
      h('div', { className: 'row' }, swatches), field('How it behaves', kind), field('Type', type),
      h('div', { className: 'row' }, field('Start', start), field('End', end)),
      h('div', {}, days.map(d => d.el)),
      h('p', { className: 'muted', textContent: 'An end earlier than the start runs past midnight.' }),
      h('div', {}, allDay.el),
      h('div', {}, once.el), field('Track as an action for my goals?', track), message,
      h('div', { className: 'row' }, btn('Save', trySave, 'primary'), btn('Find free time', suggest)),
      !isNew && !draft.date && h('div', { className: 'row' }, btn('Change only ' + short(date), () => thisDateOnly(true)), btn('Skip ' + short(date), () => thisDateOnly(false))),
      !isNew && btn('Delete item', () => confirmThen('Delete "' + draft.title + '" from the schedule? Its action stays in the Actions list.', () => { delete state.items[draft.id]; save(); }), 'danger'));
  }

  /* ---------- Grid ---------- */
  const around = i => (i < 4 ? i : i - 1); // 3x3 position (centre excluded) -> slot 0..7

  function grid() {
    if (!state.goals.length) return [h('p', { textContent: 'No goals yet. Add your first goal (up to 3).' }), btn('+ Add goal', () => editGoal(null), 'primary')];
    ui.goal = Math.min(ui.goal, state.goals.length - 1);
    const goal = state.goals[ui.goal];
    const linked = (n, text) => (n > 1 ? '🔗 ' : '') + text;
    const cell = (text, cls, onclick) => h('button', { type: 'button', className: 'cell ' + cls, textContent: text, onclick });
    const areaCell = (slot, onclick) => {
      const id = goal.areaIds[slot];
      return id ? cell(linked(L.areaGoals(state, id).length, state.areas[id].name), 'area', onclick) : cell('+ area', 'empty', onclick);
    };

    const block = position => {
      const kids = [];
      for (let i = 0; i < 9; i++) {
        if (position === 4) {
          kids.push(i === 4 ? cell(goal.name, 'goal', () => editGoal(goal))
            : areaCell(around(i), () => (narrow.matches && goal.areaIds[around(i)] ? (ui.zoom = i, render()) : editArea(goal, around(i)))));
          continue;
        }
        const slot = around(position), areaId = goal.areaIds[slot];
        if (i === 4) { kids.push(areaCell(slot, () => editArea(goal, slot))); continue; }
        if (!areaId) { kids.push(cell('', 'empty', () => editArea(goal, slot))); continue; }
        const actionId = state.areas[areaId].actionIds[around(i)];
        const edit = () => pickAction(areaId, around(i));
        kids.push(actionId ? cell(linked(L.actionGoals(state, actionId).length, state.actions[actionId].name), '', edit) : cell('+', 'empty', edit));
      }
      return h('div', { className: 'block3' }, kids);
    };

    // Mouse movement tilts the 3D view; on a phone it sways by itself.
    const tilt = e => {
      if (e.pointerType === 'touch') return;
      const box = e.currentTarget.getBoundingClientRect(), chart = e.currentTarget.firstChild;
      chart.style.setProperty('--ry', ((e.clientX - box.left) / box.width - 0.5) * 36 + 'deg');
      chart.style.setProperty('--rx', 42 - ((e.clientY - box.top) / box.height - 0.5) * 24 + 'deg');
      chart.classList.add('steer');
    };
    const level = h('div', { className: narrow.matches ? 'chart single' + (ui.view3d ? ' d3' : '') : 'chart' + (ui.view3d ? ' d3' : '') },
      narrow.matches ? block(ui.zoom) : Array.from({ length: 9 }, (_, i) => block(i)));
    const flip = () => {
      ui.view3d = !ui.view3d;
      try { localStorage.setItem('goal-chart-3d', ui.view3d ? '1' : '0'); } catch (e) { /* the choice is kept until the page closes */ }
      render();
    };

    return [
      h('div', { className: 'row' },
        state.goals.map((g, i) => btn(g.name, () => { ui.goal = i; ui.zoom = 4; render(); }, i === ui.goal ? 'on' : '')),
        state.goals.length < 3 && btn('+ Goal', () => editGoal(null)),
        btn(ui.view3d ? 'View: 3D' : 'View: flat', flip)),
      loadWarning(),
      narrow.matches && ui.zoom !== 4 && h('div', { className: 'row' }, btn('‹ Back to goal', () => { ui.zoom = 4; render(); })),
      ui.view3d ? h('div', { className: 'stage', onpointermove: tilt, onpointerleave: e => e.currentTarget.firstChild.classList.remove('steer') }, level) : level,
      h('p', { className: 'muted', textContent: '🔗 = shared with another goal. Tap a cell to edit it.' + (narrow.matches ? ' Tap an area to open its actions.' : '') })
    ];
  }

  function editGoal(goal) {
    const name = input(goal ? goal.name : '');
    open(goal ? 'Edit goal' : 'New goal', field('Goal', name),
      btn('Save', () => {
        if (!name.value.trim()) return;
        if (goal) goal.name = name.value.trim();
        else { state.goals.push({ id: L.uid(), name: name.value.trim(), areaIds: Array(8).fill(null) }); ui.goal = state.goals.length - 1; ui.zoom = 4; }
        dialog.close(); save();
      }, 'primary'),
      goal && btn('Delete goal', () => confirmThen('Delete the goal "' + goal.name + '"? Areas and actions are kept for reuse.', () => { state.goals.splice(state.goals.indexOf(goal), 1); save(); }), 'danger'));
  }

  function editArea(goal, slot) {
    const current = goal.areaIds[slot] && state.areas[goal.areaIds[slot]];
    const spare = Object.values(state.areas).filter(a => !goal.areaIds.includes(a.id));
    const name = input(current ? current.name : '');
    const existing = select([['', '— new area —'], ...spare.map(a => [a.id, a.name])], '');
    open('Area',
      !current && spare.length > 0 && field('Reuse an area (shares its actions)', existing),
      field(current ? 'Name' : 'Or new name', name),
      btn('Save', () => {
        if (!current && existing.value) goal.areaIds[slot] = existing.value;
        else if (!name.value.trim()) return;
        else if (current) current.name = name.value.trim();
        else { const id = L.uid(); state.areas[id] = { id, name: name.value.trim(), actionIds: Array(8).fill(null) }; goal.areaIds[slot] = id; }
        dialog.close(); save();
      }, 'primary'),
      current && btn('Remove from this goal', () => { goal.areaIds[slot] = null; ui.zoom = 4; dialog.close(); save(); }, 'danger'));
  }

  function pickAction(areaId, slot) {
    const area = state.areas[areaId];
    const id = area.actionIds[slot];
    if (id) return editAction(state.actions[id], () => { area.actionIds[slot] = null; });
    const spare = Object.values(state.actions).filter(a => !area.actionIds.includes(a.id));
    const put = actionId => { area.actionIds[slot] = actionId; dialog.close(); save(); };
    open('Add action to ' + area.name,
      btn('+ New action', () => editAction(null, null, put), 'primary'),
      spare.length > 0 && h('p', { className: 'muted', textContent: 'Or reuse one (ticked once, counts everywhere):' }),
      h('div', { className: 'row' }, spare.map(a => btn(a.name, () => put(a.id)))));
  }

  /* ---------- Actions ---------- */
  function editAction(action, unlink, created) {
    const a = action || { id: L.uid(), name: '', mode: 'check', successPct: 80, freq: 'daily' };
    const name = input(a.name);
    const mode = select([['check', 'Yes / no / partial'], ['number', 'Number against a target']], a.mode);
    const target = input(a.target || '', { type: 'number', min: 1, inputMode: 'decimal' });
    const unit = input(a.unit || '', { placeholder: 'glasses, minutes, pages' });
    const freq = select([['daily', 'Every day'], ['weekly', 'Times per week'], ['schedule', 'When it is in the schedule']], a.freq);
    const perWeek = input(a.perWeek || 3, { type: 'number', min: 1, max: 7 });
    const pct = input(a.successPct, { type: 'number', min: 1, max: 100 });
    const message = h('div', { className: 'warn' });
    const numberFields = h('div', { className: 'row' }, field('Target', target), field('Unit', unit));
    const weekField = field('Times per week', perWeek);
    const toggle = () => { numberFields.hidden = mode.value !== 'number'; weekField.hidden = freq.value !== 'weekly'; };
    mode.onchange = freq.onchange = toggle;
    toggle();
    open(action ? 'Edit action' : 'New action',
      field('Action', name), field('Result', mode), numberFields, field('How often', freq), weekField,
      field('Success target, %', pct), message,
      btn('Save', () => {
        if (!name.value.trim()) { message.textContent = 'Give the action a name.'; return; }
        if (mode.value === 'number' && !(+target.value > 0)) { message.textContent = 'Enter a target above zero.'; return; }
        state.actions[a.id] = { id: a.id, name: name.value.trim(), mode: mode.value, target: +target.value || undefined, unit: unit.value.trim(),
          freq: freq.value, perWeek: Math.min(7, Math.max(1, +perWeek.value || 1)), successPct: Math.min(100, Math.max(1, +pct.value || 80)),
          created: action ? action.created : today }; // days before this are not counted as missed
        if (created) created(a.id); else { dialog.close(); save(); }
      }, 'primary'),
      unlink && btn('Remove from this area', () => { unlink(); dialog.close(); save(); }),
      action && btn('Delete everywhere', () => confirmThen('Delete the action "' + a.name + '" from all goals? Schedule items stay.', () => { L.deleteAction(state, a.id); save(); }), 'danger'));
  }

  function actions() {
    const list = Object.values(state.actions).sort((a, b) => a.name.localeCompare(b.name));
    const how = a => ({ daily: 'every day', weekly: a.perWeek + '× a week', schedule: 'on scheduled days' })[a.freq];
    return [
      h('div', { className: 'row' }, h('span', { className: 'grow', textContent: list.length + ' actions' }), btn('+ New action', () => editAction(null), 'primary')),
      loadWarning(),
      ...list.map(a => {
        const goals = L.actionGoals(state, a.id);
        const unslotted = a.freq === 'schedule' && !Object.values(state.items).some(i => i.actionId === a.id);
        return h('div', { className: 'card', onclick: () => editAction(a), style: 'cursor:pointer' },
          h('strong', { textContent: (goals.length > 1 ? '🔗 ' : '') + a.name }),
          h('div', { className: 'muted', textContent: [how(a), a.mode === 'number' ? a.target + ' ' + (a.unit || '') : 'yes / no / partial', 'target ' + a.successPct + '%', goals.length ? goals.map(g => g.name).join(', ') : 'not in a grid yet'].join(' · ') }),
          unslotted && h('div', { className: 'warn', textContent: 'No time in the schedule yet.' }));
      })
    ];
  }

  /* ---------- Backup ---------- */
  function data() {
    const text = JSON.stringify(state);
    const box = h('textarea', { value: text, readOnly: true });
    const incoming = h('textarea', { placeholder: 'Paste a backup here' });
    const message = h('div', { className: 'muted' });
    function restore(raw) {
      let parsed;
      try { parsed = JSON.parse(raw); } catch (e) { parsed = null; }
      if (!L.validate(parsed)) { message.textContent = 'That is not a valid Goal Chart backup.'; return; }
      confirmThen('Replace everything on this device with the backup?', () => { state = parsed; save(); });
    }
    return [
      notifications.card(),
      h('p', { textContent: syncStatus === 'ok' ? 'Synced with your Cloudflare database. A change or erase here reaches your other devices too.' : 'Data is stored in this browser on this device and is not syncing right now.' }),
      h('div', { className: 'card' }, h('strong', { textContent: 'Export' }), box,
        h('div', { className: 'row' },
          btn('Copy', () => { box.select(); navigator.clipboard.writeText(text).then(() => { message.textContent = 'Copied.'; }, () => { message.textContent = 'Press and hold the text to copy it.'; }); }),
          window.self === window.top && h('a', { href: 'data:application/json;charset=utf-8,' + encodeURIComponent(text), download: 'goal-chart-backup-' + today + '.json', textContent: 'Download file' }))),
      h('div', { className: 'card' }, h('strong', { textContent: 'Import' }), incoming,
        h('div', { className: 'row' }, btn('Import pasted text', () => restore(incoming.value)),
          h('input', { type: 'file', accept: '.json,application/json', onchange: e => e.target.files[0] && e.target.files[0].text().then(restore) }))),
      message,
      btn('Erase all data', () => confirmThen('Erase all goals, actions, the schedule and history? If this device syncs, they are erased everywhere. This cannot be undone.', () => { state = L.empty(); save(); }), 'danger')
    ];
  }

  sync = Sync({
    getState: () => state,
    setState: next => { state = next; persist(); render(); },
    busy: () => dialog.open,
    onStatus: status => {
      if (status === 'ok') notifications.upload(); // only from data that is up to date
      if (status !== syncStatus) { syncStatus = status; if (!dialog.open) render(); }
    }
  });
  narrow.addEventListener('change', render);
  // Opening, closing and reminders on screen follow the clock.
  const tick = () => { if (!dialog.open && (ui.tab === 'today' || ui.tab === 'history')) render(); };
  setInterval(tick, 60000);
  document.addEventListener('visibilitychange', tick);
  render();

  // A tapped notification opens its buttons.
  function fromHash() {
    const match = location.hash.match(/^#r=(.+)$/);
    if (!match) return;
    history.replaceState(null, '', location.pathname);
    screens.remind(decodeURIComponent(match[1]));
  }
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', e => e.data?.remind && screens.remind(e.data.remind));
  window.addEventListener('hashchange', fromHash);
  fromHash();
})();
