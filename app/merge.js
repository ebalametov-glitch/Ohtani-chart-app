/* Combines two devices' changes: base = what both last agreed on, mine = this device, theirs = server.
   Whoever changed a value wins; if both changed the same value, this device wins. */
(function (root) {
  const same = (a, b) => stable(a) === stable(b);
  const stable = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x)
    ? Object.fromEntries(Object.keys(x).sort().map(key => [key, x[key]])) : x);
  const plain = v => v && typeof v === 'object' && !Array.isArray(v);
  const byId = v => Array.isArray(v) && v.every(x => plain(x) && x.id);

  function value(base, mine, theirs, key) {
    if (same(mine, theirs)) return mine;
    if (same(mine, base)) return theirs;
    if (same(theirs, base)) return mine;
    // A finished day's action list stays as first recorded.
    if (key === 'due' || key === 'close') return theirs ?? mine;
    // Correction history is never dropped.
    if (key === 'history') {
      const all = [...(theirs || []), ...(mine || [])];
      return all.filter((x, i) => all.findIndex(y => same(x, y)) === i).sort((a, b) => a.at - b.at);
    }
    if (byId(mine) && byId(theirs)) {
      const map = list => Object.fromEntries((list || []).map(x => [x.id, x]));
      const merged = value(map(base), map(mine), map(theirs));
      const order = [...theirs, ...mine].map(x => x.id);
      return [...new Set(order)].filter(id => merged[id]).map(id => merged[id]);
    }
    if (plain(mine) && plain(theirs)) {
      const out = {};
      for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
        const v = value(base?.[k], mine[k], theirs[k], k);
        if (v !== undefined) out[k] = v;
      }
      return out;
    }
    return mine;
  }

  // Removes links to things that another device deleted.
  function repair(data) {
    for (const goal of data.goals) goal.areaIds = goal.areaIds.map(id => (id && data.areas[id] ? id : null));
    for (const area of Object.values(data.areas)) area.actionIds = area.actionIds.map(id => (id && data.actions[id] ? id : null));
    for (const item of Object.values(data.items)) if (item.actionId && !data.actions[item.actionId]) delete item.actionId;
    return data;
  }

  function merge(base, mine, theirs) {
    const out = value(base || { version: 1, goals: [], areas: {}, actions: {}, items: {} }, mine, theirs);
    const since = [mine.since, theirs.since].filter(Boolean).sort()[0]; // tracking starts at the earliest date
    return repair(JSON.parse(JSON.stringify(since ? { ...out, since } : out)));
  }

  const api = { merge, same };
  if (typeof module !== 'undefined') module.exports = api; else root.Merge = api;
})(this);
