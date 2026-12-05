/* Countdown timer used for rest between sets and for guided warm-up / cool-down.
 * A timer is a list of segments ({ label, sec, meta }) run one after another.
 * Time is kept as an end timestamp, so it stays correct if the phone locks or the app is reopened
 * (serialize() / restore()). The app calls tick() a few times a second and repaints from view().
 * Pure logic, no DOM: tests/timer.test.js drives it with a fake clock.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HT = Object.assign(root.HT || {}, factory());
})(typeof self !== 'undefined' ? self : this, function () {
  /** Seconds for a warm-up / cool-down dose like "2 min", "45 sec / side", "10 reps". */
  function doseSegments(name, dose, meta) {
    const d = String(dose || '');
    let sec = null; let m;
    if ((m = /(\d+)\s*min/.exec(d))) sec = Number(m[1]) * 60;
    else if ((m = /(\d+)(?:-(\d+))?\s*sec/.exec(d))) sec = Number(m[2] || m[1]);
    const side = /\/\s*side/.test(d);
    if (sec == null) return [{ label: `${name} - ${d || 'at your own pace'}`, sec: 30, meta, estimate: true }];
    return side
      ? [{ label: `${name} - first side`, sec, meta: null }, { label: `${name} - second side`, sec, meta }]
      : [{ label: name, sec, meta }];
  }

  const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  function createTimer(o) {
    o = o || {};
    const now = () => (o.now ? o.now() : Date.now());
    let st = null;
    const seg = () => st && st.segs[st.idx];
    const changed = () => { if (o.onChange) o.onChange(); };

    function startSeg() { st.endsAt = now() + seg().sec * 1000; st.left = null; }
    // Close finished segments. A long gap (phone locked) can finish several at once.
    function advance() {
      let moved = false;
      while (st && !st.paused && !st.finished && now() >= st.endsAt) {
        const done = seg(); const overshoot = now() - st.endsAt;
        if (o.onSegmentEnd) o.onSegmentEnd(done, st.idx);
        st.idx++; moved = true;
        if (st.idx >= st.segs.length) { st.finished = true; st.endsAt = now(); if (o.onDone) o.onDone(st); break; }
        st.endsAt = now() - overshoot + seg().sec * 1000;
        if (o.onSegmentStart) o.onSegmentStart(seg(), st.idx);
      }
      return moved;
    }

    return {
      start(title, segs, kind) {
        if (!segs || !segs.length) return;
        st = { title, kind: kind || 'timer', segs: segs.map((x) => Object.assign({}, x)), idx: 0, paused: false, finished: false };
        startSeg(); changed();
      },
      tick() { if (st && advance()) changed(); },
      active: () => !!st,
      running: () => !!st && !st.paused && !st.finished,
      kind: () => (st ? st.kind : null),
      pause() { if (!st || st.paused || st.finished) return; st.left = st.endsAt - now(); st.paused = true; changed(); },
      resume() { if (!st || !st.paused) return; st.endsAt = now() + st.left; st.left = null; st.paused = false; changed(); },
      add(sec) {
        if (!st || st.finished) return;
        if (st.paused) st.left = Math.max(1000, st.left + sec * 1000);
        else st.endsAt = Math.max(now() + 1000, st.endsAt + sec * 1000);
        changed();
      },
      /** Finish the current segment now (counts as done). */
      skip() { if (!st || st.finished) return; if (st.paused) { st.paused = false; } st.endsAt = now(); advance(); changed(); },
      stop() { st = null; changed(); },
      view() {
        if (!st) return null;
        const s = seg() || st.segs[st.segs.length - 1];
        const left = st.finished ? 0 : st.paused ? st.left / 1000 : (st.endsAt - now()) / 1000;
        const next = st.segs[st.idx + 1];
        return {
          title: st.title, kind: st.kind, label: st.finished ? 'Done' : s.label, estimate: !!s.estimate,
          left: Math.max(0, left), text: fmt(left), total: s.sec, fraction: st.finished ? 1 : Math.min(1, Math.max(0, 1 - left / s.sec)),
          step: Math.min(st.idx + 1, st.segs.length), steps: st.segs.length, next: next ? next.label : '', paused: st.paused, finished: st.finished,
        };
      },
      serialize: () => (st ? JSON.parse(JSON.stringify(st)) : null),
      restore(saved) { st = saved && saved.segs && saved.segs.length ? saved : null; if (st) advance(); changed(); },
    };
  }

  return { createTimer, doseSegments, fmtTime: fmt };
});
