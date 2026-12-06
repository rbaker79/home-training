/* UI: renders views from state and handles events. No framework - template strings + event delegation. */
(function () {
  const { EQUIPMENT, EQUIPMENT_GROUPS, LIMITATIONS, GOALS, EXERCISES, HOWTO, store } = HT;
  const root = document.getElementById('app');
  // ---------- accounts + cloud saving (optional; needs js/config.js filled in)
  const cfg = HT.CONFIG || {};
  const cloud = HT.createCloud({ url: cfg.supabaseUrl, key: cfg.supabaseKey, fetch: (...a) => fetch(...a), storage: localStorage });
  const LOCAL_FLAG = 'homeTraining.localOnly';
  const SYNC_LABEL = { saving: 'Saving...', saved: 'Saved to cloud', error: 'Offline - saved on this phone', loading: 'Loading...' };
  // mode: 'local' = this device only, 'out' = sign-in screen, 'in' = signed in
  const auth = { mode: 'local', view: 'signin', msg: '', err: '', busy: false, sync: '', offerImport: false };
  if (cloud.enabled) auth.mode = cloud.session() ? 'in' : (localStorage.getItem(LOCAL_FLAG) ? 'local' : 'out');
  store.setScope(auth.mode === 'in' ? cloud.session().user.id : '');
  let state = store.load();
  const ui = { tab: 'today', week: null, editingId: null, swap: null, confirm: null, detail: null, openDay: null, flash: '', swapEq: null, swapKeep: false, reviewEarly: false };

  // ---------- helpers
  const h = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Math.random().toString(36).slice(2, 10);
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const fmtDate = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const goalLabel = (k) => (GOALS.find((g) => g.key === k) || {}).label || k;
  const profile = () => state.profiles.find((p) => p.id === state.activeId) || null;
  const program = () => (profile() ? state.programs[profile().id] : null);
  const myLogs = () => state.logs.filter((l) => l.profileId === state.activeId);
  const commit = () => { store.save(state); render(); };

  function weekStart() {
    const d = new Date(); d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // Monday
    return d;
  }
  const isDone = (prog, w, d) => state.logs.some((l) => l.programId === prog.id && l.week === w && l.day === d);
  function currentWeek(prog) {
    const i = prog.weeks.findIndex((wk, w) => wk.days.some((_, d) => !isDone(prog, w, d)));
    return i === -1 ? prog.weeks.length - 1 : i;
  }
  // Progress review for the active profile (see analyze() in generator.js).
  const myWeights = () => state.bodyweight.filter((b) => b.profileId === state.activeId).sort((a, b) => a.date.localeCompare(b.date));
  const review = () => HT.analyze(profile(), program(), myLogs(), { bodyweight: myWeights() });
  // Exercise names open the how-to pop-out when we have instructions for them.
  const nameBtn = (it) => HOWTO[it.id]
    ? `<button type="button" class="name namebtn" data-action="detail" data-id="${h(it.id)}" title="How to do it">${h(it.name)}<span class="info" aria-hidden="true">i</span></button>`
    : `<span class="name">${h(it.name)}</span>`;
  const videoSearch = (name) => 'https://www.youtube.com/results?search_query=' + encodeURIComponent('how to ' + name + ' proper form');
  const SUG_LABEL = { increase: 'Move up', hold: 'Hold', decrease: 'Back off', harder: 'Progress', swap: 'Swap' };

  // One workout in progress per profile, so two people can each have a session open.
  const activeDraft = () => (state.drafts || {})[state.activeId] || null;
  const planLogs = () => myLogs().filter((l) => l.kind !== 'activity');
  function nextUp(prog) {
    for (let w = 0; w < prog.weeks.length; w++) for (let d = 0; d < prog.weeks[w].days.length; d++) if (!isDone(prog, w, d)) return { w, d };
    return null;
  }

  // ---------- cloud sync: save locally first, then push to the account a moment later
  let pushTimer = null; let dirty = false;
  const redirectTo = () => (typeof location !== 'undefined' && /^https?:/.test(location.protocol) ? location.origin + location.pathname : '');
  function setSync(s) {
    auth.sync = s;
    const el = root.querySelector ? root.querySelector('#syncstatus') : null;
    if (el) el.textContent = SYNC_LABEL[s] || '';
  }
  store.onSave = () => {
    if (auth.mode !== 'in') return;
    dirty = true; setSync('saving');
    clearTimeout(pushTimer); pushTimer = setTimeout(pushNow, cfg.syncDelayMs == null ? 1500 : cfg.syncDelayMs);
  };
  async function pushNow(keepalive) {
    clearTimeout(pushTimer);
    if (auth.mode !== 'in' || !dirty) return;
    const stamp = state.updatedAt;
    try {
      await cloud.push(state, stamp, keepalive === true);
      if (state.updatedAt === stamp) { dirty = false; setSync('saved'); }
    } catch (e) {
      if (!cloud.session()) return leaveAccount('Your session ended. Please sign in again.');
      auth.syncErr = e.message; setSync('error');
      pushTimer = setTimeout(pushNow, 15000);
    }
  }
  // Newest copy wins: whichever of this device / the cloud was changed last.
  async function pullNow() {
    if (auth.mode !== 'in') return;
    try {
      const row = await cloud.pull();
      if (!row) {
        if (state.profiles.length) { dirty = true; await pushNow(); }
        else { auth.offerImport = store.peekLocal().profiles.length > 0; setSync('saved'); render(); }
        return;
      }
      const remote = new Date(row.updated_at).getTime(); const local = state.updatedAt ? new Date(state.updatedAt).getTime() : 0;
      if (remote > local) {
        const wasEmpty = !state.profiles.length;
        state = Object.assign(store.empty(), row.data, { updatedAt: row.updated_at });
        if (wasEmpty && state.profiles.length) { ui.tab = 'today'; ui.editingId = null; } // leave the "new profile" form
        store.write(state); dirty = false; setSync('saved'); render();
      } else if (remote < local) { dirty = true; await pushNow(); } else setSync('saved');
    } catch (e) {
      if (!cloud.session()) return leaveAccount('Your session ended. Please sign in again.');
      auth.syncErr = e.message; setSync('error');
    }
  }
  async function enterAccount() {
    auth.mode = 'in'; auth.view = 'signin'; auth.msg = ''; auth.err = ''; auth.offerImport = false;
    store.setScope(cloud.session().user.id); state = store.load();
    ui.tab = 'today'; ui.editingId = null; ui.detail = null; dirty = false;
    setSync('loading'); render();
    await pullNow();
  }
  function leaveAccount(msg) {
    clearTimeout(pushTimer); dirty = false;
    auth.mode = 'out'; auth.view = 'signin'; auth.msg = msg || ''; auth.err = '';
    store.setScope(''); state = store.load(); ui.tab = 'today'; ui.editingId = null;
    render();
  }
  async function submitAuth(fd) {
    const email = String(fd.get('email') || '').trim(); const password = String(fd.get('password') || '');
    const view = auth.view;
    auth.busy = true; auth.err = ''; auth.msg = ''; render();
    try {
      if (view === 'signup') {
        const r = await cloud.signUp(email, password, redirectTo());
        if (r.confirm) { auth.view = 'signin'; auth.msg = 'Almost there: open the confirmation link we emailed you, then sign in.'; }
        else { auth.busy = false; return await enterAccount(); }
      } else if (view === 'forgot') {
        await cloud.recover(email, redirectTo());
        auth.view = 'signin'; auth.msg = 'If that email has an account, a reset link is on its way.';
      } else if (view === 'newpass') {
        await cloud.updatePassword(password);
        auth.busy = false; return await enterAccount();
      } else {
        await cloud.signIn(email, password);
        auth.busy = false; return await enterAccount();
      }
    } catch (e) { auth.err = e.message; }
    auth.busy = false; render();
  }

  function viewAuth() {
    const v = auth.view;
    const title = { signin: 'Sign in', signup: 'Create your account', forgot: 'Reset your password', newpass: 'Choose a new password' }[v];
    const button = { signin: 'Sign in', signup: 'Create account', forgot: 'Email me a reset link', newpass: 'Save password' }[v];
    return `<header class="top"><div class="brand">Home Training</div></header>
      <main><form class="card authcard" data-form="auth">
        <h1>${title}</h1>
        <p class="muted">${v === 'signup' ? 'Each person has their own account, with their own profile, program and history, on any device.' : v === 'forgot' ? 'Enter your email and we will send a link.' : v === 'newpass' ? 'Enter a new password for your account.' : 'Your program and history are saved to your account.'}</p>
        ${auth.msg ? `<p class="notice">${h(auth.msg)}</p>` : ''}
        ${auth.err ? `<p class="notice bad">${h(auth.err)}</p>` : ''}
        ${v !== 'newpass' ? `<label>Email<input name="email" type="email" required autocomplete="email"></label>` : ''}
        ${v !== 'forgot' ? `<label>Password<input name="password" type="password" required minlength="8" autocomplete="${v === 'signin' ? 'current-password' : 'new-password'}"></label>` : ''}
        <div class="actions"><button class="btn big" ${auth.busy ? 'disabled' : ''}>${auth.busy ? 'Please wait...' : button}</button></div>
        <p class="authlinks">
          ${v === 'signin' ? `<button type="button" class="link" data-action="auth-view" data-view="signup">Create an account</button>
            <button type="button" class="link" data-action="auth-view" data-view="forgot">Forgot password?</button>` : v === 'newpass' ? '' : `<button type="button" class="link" data-action="auth-view" data-view="signin">Back to sign in</button>`}
        </p>
        ${v === 'newpass' ? '' : `<p class="muted small">Or <button type="button" class="link" data-action="use-local">use it on this device only</button>, without an account.</p>`}
      </form></main>`;
  }

  function accountCard() {
    if (!cloud.enabled) return `<section class="card"><h2>Account</h2>
      <p class="muted small">Cloud saving is not set up, so data stays in this browser. See "Cloud setup" in README.md to turn on accounts.</p></section>`;
    if (auth.mode === 'in') return `<section class="card"><h2>Account</h2>
      <p>Signed in as <strong>${h(cloud.session().user.email)}</strong></p>
      <p class="muted small"><span id="syncstatus">${h(SYNC_LABEL[auth.sync] || '')}</span>${auth.sync === 'error' && auth.syncErr ? ` (${h(auth.syncErr)})` : ''}. Changes are saved on this device straight away and to your account a moment later.</p>
      <div class="actions"><button class="btn ghost" data-action="sign-out">Sign out</button></div></section>`;
    return `<section class="card"><h2>Account</h2>
      <p class="muted small">You are using the app on this device only. Sign in to save to an account and use it on other devices.</p>
      <div class="actions"><button class="btn" data-action="sign-in">Sign in or create an account</button></div></section>`;
  }

  function importCard() {
    if (!auth.offerImport || auth.mode !== 'in') return '';
    const n = store.peekLocal().profiles.length;
    return `<section class="card donecard"><h2>Bring your existing data into this account?</h2>
      <p>This device has ${n} profile${n === 1 ? '' : 's'} saved from before you signed in.</p>
      <div class="actions"><button class="btn" data-action="import-local">Copy it into my account</button>
      <button class="btn ghost" data-action="import-skip">Start fresh</button></div>
      <p class="muted small">Copying brings every profile on this device. You can delete the ones that are not yours under Profiles.</p></section>`;
  }

  const fmtHeight = (p) => {
    if (!p.heightCm) return '';
    if (p.units === 'kg') return Math.round(p.heightCm) + ' cm';
    const inches = Math.round(p.heightCm / 2.54); return `${Math.floor(inches / 12)}' ${inches % 12}"`;
  };
  const PF_KEYS = EQUIPMENT.filter((e) => e.pf).map((e) => e.key);

  // ---------- swapping an exercise (week view: whole block; workout: today, optionally the rest of the block)
  const STRENGTH_EQUIPMENT = EQUIPMENT.filter((e) => !e.cardio);
  function swapPanel(it, mode, attrs, exclude) {
    const p = profile();
    const pick = (x) => `<button type="button" class="chip" data-action="swap-pick" data-mode="${mode}" ${attrs} data-ex="${x.id}">${h(x.name)}</button>`;
    const alts = it.pattern ? HT.alternatives(p, it.pattern, exclude) : [];
    let byEq = '';
    if (ui.swapEq) {
      const label = (EQUIPMENT.find((e) => e.key === ui.swapEq) || { label: ui.swapEq }).label;
      const o = HT.equipmentSwapOptions(p, it.pattern, ui.swapEq, exclude);
      byEq = o.same.length || o.other.length
        ? `${o.same.length ? `<div class="swaprow">${o.same.map(pick).join('')}</div>` : `<p class="muted small">Nothing with the ${h(label.toLowerCase())} works the same muscles. Other options:</p>`}
           ${!o.same.length ? `<div class="swaprow">${o.other.slice(0, 8).map(pick).join('')}</div>` : ''}`
        : `<p class="muted small">No exercises in the app use the ${h(label.toLowerCase())} - type what you'll do below.</p>`;
    }
    return `<div class="swap">
      ${alts.length ? `<p class="swaplabel">Same muscles, your equipment</p><div class="swaprow">${alts.map(pick).join('')}</div>` : ''}
      <p class="swaplabel">Use a different piece of equipment</p>
      <div class="swaprow">${STRENGTH_EQUIPMENT.map((e) => `<button type="button" class="chip small ${ui.swapEq === e.key ? 'on' : ''}" data-action="swap-eq" data-eq="${e.key}">${h(e.label)}</button>`).join('')}</div>
      ${byEq}
      <p class="swaplabel">Or name it yourself</p>
      <form data-form="swap-name" class="inline2">
        <input name="name" required maxlength="60" placeholder="e.g. Hack squat, cable curl" autocomplete="off" aria-label="Exercise name">
        <input type="hidden" name="mode" value="${mode}">${attrs.replace(/data-(\w+)="([^"]*)"/g, '<input type="hidden" name="$1" value="$2">')}
        <button class="btn small">Use it</button>
      </form>
      ${mode === 'workout' && !it.extra ? `<label class="keep"><input type="checkbox" data-change="swap-keep" ${ui.swapKeep ? 'checked' : ''}> Keep this swap for the rest of this block</label>` : ''}
      ${mode === 'program' ? '<p class="muted small">Applies from this week on, and carries into the weeks still to be planned.</p>' : ''}
    </div>`;
  }

  // make(item) returns the replacement program item. Keeps sets/rest; remembers what it replaced.
  function applySwap(d, make) {
    const prog = program();
    const mark = (orig, repl, keep) => Object.assign(repl, {
      sets: orig.sets, swappedFrom: orig.swappedFrom || orig.id, swappedFromName: orig.swappedFromName || orig.name, swapKeep: keep,
    });
    if (d.mode === 'program') {
      const day = Number(d.d), bi = Number(d.bi), ii = Number(d.ii);
      prog.weeks.forEach((wk, wi) => { if (wi < (Number(d.w) || 0) || !wk.days[day]) return; const items = wk.days[day].blocks[bi].items; if (items[ii]) items[ii] = mark(items[ii], make(items[ii]), true); });
    } else {
      const dr = activeDraft(); const old = dr.blocks[d.b].items[d.i];
      const base = { id: old.id, name: old.name, pattern: old.pattern, dose: old.dose, rest: old.rest, note: old.note, loaded: old.loaded, track: true, extra: old.extra, sets: old.sets.length };
      const repl = make(base);
      if (!old.extra) Object.assign(repl, { swappedFrom: old.swappedFrom || old.id, swappedFromName: old.swappedFromName || old.name, swapKeep: !!ui.swapKeep });
      dr.blocks[d.b].items[d.i] = draftItem(repl, review());
      if (ui.swapKeep && !old.extra) { // also change the plan for this day in every week
        prog.weeks.forEach((wk, wi) => wi >= dr.week && wk.days[dr.day] && wk.days[dr.day].blocks.forEach((b) => b.items.forEach((x, k) => {
          if (x.id === old.id) b.items[k] = mark(x, make(x), true);
        })));
      }
    }
    ui.swap = null; ui.swapEq = null; ui.swapKeep = false;
    commit();
  }

  // Cardio: swap the machine for another one, or something the person names.
  function cardioSwapPanel(b, bi) {
    return `<div class="swap">
      <p class="swaplabel">Use a different machine</p>
      <div class="swaprow">${HT.CARDIO_MACHINES.map((k) => `<button type="button" class="chip" data-action="cardio-swap" data-b="${bi}" data-eq="${k}">${h(HT.MACHINE_NAMES[k])}</button>`).join('')}</div>
      <p class="swaplabel">Or name it yourself</p>
      <form data-form="swap-name" class="inline2">
        <input name="name" required maxlength="60" placeholder="e.g. Outdoor walk, swim" autocomplete="off" aria-label="Cardio activity">
        <input type="hidden" name="mode" value="cardio"><input type="hidden" name="b" value="${bi}">
        <button class="btn small">Use it</button>
      </form>
      <p class="muted small">Same planned time. Log what you actually did below.</p>
    </div>`;
  }
  function swapCardio(bi, label) {
    const b = activeDraft().blocks[bi]; const first = b.items[0] || {};
    const single = b.items.length === 1 && /: /.test(first.name || '');
    b.swappedFrom = b.swappedFrom || b.items.map((x) => x.name).join(', ');
    b.items = [{ id: 'cardio-swap', name: single ? `${label}: ${first.name.split(': ').slice(1).join(': ')}` : `${label}: steady pace`,
      dose: single ? first.dose : `${b.log.sugMin} min`, note: single ? first.note : 'Conversational pace.', done: false, extra: !!b.extra, minutes: first.minutes || 0 }];
    ui.swap = null; commit();
  }

  // Cardio log: planned minutes vs. what was done.
  function cardioStatus(log) {
    const diff = Math.round((Number(log.min) || 0) - log.sugMin);
    if (!log.done) return 'Did more or less? Change the minutes, then tick.';
    if (!diff) return 'Completed as planned.';
    return diff < 0 ? `${-diff} min less than planned.` : `${diff} min more than planned.`;
  }

  // ---------- programs are built one week at a time
  const blockWeeks = (prog) => prog.blockWeeks || HT.BLOCK_WEEKS;
  // One-time update for programs made when all 4 weeks were planned up front: keep weeks with any logged
  // session or a workout in progress, drop the untouched future weeks so they get built from feedback.
  function normalizePrograms() {
    let changed = false;
    Object.keys(state.programs || {}).forEach((pid) => {
      const prog = state.programs[pid];
      if (!prog || prog.weekly) return;
      const logged = state.logs.filter((l) => l.programId === prog.id && l.kind !== 'activity').map((l) => l.week + 1);
      const dr = (state.drafts || {})[pid];
      const keep = Math.max(1, ...logged, dr && dr.programId === prog.id ? dr.week + 1 : 0);
      prog.weeks = prog.weeks.slice(0, keep); prog.weekly = true; prog.blockWeeks = prog.blockWeeks || HT.BLOCK_WEEKS;
      changed = true;
    });
    return changed;
  }
  function addNextWeek(opts) {
    const prog = program(); const p = profile();
    const wk = HT.generateNextWeek(p, prog, myLogs(), Object.assign({ bodyweight: myWeights() }, opts));
    if (!wk) return;
    prog.weeks.push(wk);
    ui.reviewEarly = false; ui.week = null;
  }

  function weekReviewCard(prog) {
    const w = prog.weeks.length - 1; const wk = prog.weeks[w];
    const logs = myLogs().filter((l) => l.programId === prog.id && l.week === w && l.kind !== 'activity');
    const done = new Set(logs.map((l) => l.day)).size; const total = wk.days.length;
    const rpes = logs.map((l) => Number(l.rpe)).filter((n) => n > 0);
    const cardio = logs.flatMap((l) => l.blocks.filter((b) => b.log && !b.extra));
    const plan = cardio.reduce((a, b) => a + b.log.sugMin, 0); const did = cardio.filter((b) => b.log.done).reduce((a, b) => a + (Number(b.log.min) || 0), 0);
    const rv = review();
    const up = Object.values(rv.exercises).filter((r) => r.inProgram && ['increase', 'harder'].includes(r.suggestion.type)).length;
    const next = HT.WEEK_PLAN[w + 1];
    const facts = [
      `${done} of ${total} sessions logged`,
      rpes.length ? `average effort ${Math.round(rpes.reduce((a, b) => a + b, 0) / rpes.length * 10) / 10}/10` : '',
      plan ? `cardio ${did} of ${plan} planned minutes` : '',
      up ? `${up} exercise${up === 1 ? '' : 's'} ready to move up` : '',
    ].filter(Boolean);
    return `<section class="card donecard">
      <p class="eyebrow">Week ${w + 1} ${done >= total ? 'complete' : 'check-in'}</p>
      <h1>How did week ${w + 1} feel?</h1>
      <ul class="tips">${facts.map((f) => `<li>${h(f)}</li>`).join('')}</ul>
      <p class="muted">Week ${w + 2} (${h(next.focus.toLowerCase())}) is built from this week: the weights and reps you logged, your cardio minutes, any swaps, and your answer below.</p>
      <label>Anything to note? (optional)<input id="weeknote" maxlength="300" placeholder="e.g. left knee sore, short on time Thursday" autocomplete="off"></label>
      <div class="feel">
        <button class="btn ghost" data-action="next-week" data-feel="easy">Too easy</button>
        <button class="btn" data-action="next-week" data-feel="right">About right</button>
        <button class="btn ghost" data-action="next-week" data-feel="hard">Too hard</button>
      </div>
      ${ui.reviewEarly ? '<p class="muted small"><button class="link" data-action="review-cancel">Not yet - back to this week</button></p>' : ''}
    </section>`;
  }

  // ---------- timers: rest between sets, guided warm-up / cool-down
  const pref = (k) => !(state.prefs && state.prefs[k] === false);
  let needsRender = false; let finishedAt = 0; let lastCue = null; let timerQuiet = false;
  const timerKey = () => 'homeTraining.timer.' + state.activeId;
  const nowMs = () => (cfg.now ? cfg.now() : Date.now());
  const timer = HT.createTimer({
    now: nowMs,
    onChange: () => {
      if (timerQuiet) return;
      try { if (timer.active()) localStorage.setItem(timerKey(), JSON.stringify(timer.serialize())); else localStorage.removeItem(timerKey()); } catch (e) { /* storage full or blocked */ }
    },
    onSegmentEnd: (seg) => {
      const dr = activeDraft(); const m = seg.meta;
      const it = dr && m && dr.blocks[m.b] && dr.blocks[m.b].items[m.i];
      if (it && !it.sets && !it.done) { it.done = true; store.save(state); }
      needsRender = true;
    },
    onSegmentStart: () => { cue('next'); needsRender = true; },
    onDone: () => { finishedAt = nowMs(); cue('done'); keepAwake(false); needsRender = true; },
  });
  function loadTimer() {
    timerQuiet = true; timer.stop(); timerQuiet = false;
    try { const raw = localStorage.getItem(timerKey()); if (raw && activeDraft()) timer.restore(JSON.parse(raw)); } catch (e) { /* ignore */ }
  }
  function startTimer(title, segs, kind) {
    if (!segs.length) return;
    timer.start(title, segs, kind); finishedAt = 0; lastCue = null; keepAwake(true);
  }
  function stopTimer() { timer.stop(); keepAwake(false); }

  let audio = null;
  function ensureAudio() {
    try {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (!AC) return;
      if (!audio) audio = new AC();
      if (audio.state === 'suspended') audio.resume();
    } catch (e) { audio = null; }
  }
  function beep(freq, ms, delay) {
    if (!audio || !pref('sound')) return;
    try {
      const t0 = audio.currentTime + (delay || 0); const o = audio.createOscillator(); const g = audio.createGain();
      o.frequency.value = freq; o.connect(g); g.connect(audio.destination);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.4, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + ms / 1000);
      o.start(t0); o.stop(t0 + ms / 1000 + 0.02);
    } catch (e) { /* ignore */ }
  }
  function cue(kind) {
    if (kind === 'tick') beep(660, 90);
    if (kind === 'next') { beep(880, 180); buzz([120]); }
    if (kind === 'done') { beep(988, 160); beep(988, 160, 0.25); beep(1318, 320, 0.5); buzz([200, 100, 200]); }
  }
  const buzz = (p) => { try { if (pref('sound') && typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(p); } catch (e) { /* ignore */ } };
  let wake = null;
  async function keepAwake(on) {
    try {
      if (on && !wake && typeof navigator !== 'undefined' && navigator.wakeLock) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); }
      if (!on && wake) { const w = wake; wake = null; await w.release(); }
    } catch (e) { wake = null; }
  }

  function tickTimer() {
    if (!timer.active()) return;
    timer.tick();
    const v = timer.view();
    if (v && v.finished && finishedAt && nowMs() - finishedAt > 10000) { stopTimer(); return render(); } // tidy away after 10 s
    if (v && !v.finished && !v.paused && v.kind === 'rest') { // 3-2-1 before rest ends
      const s = Math.ceil(v.left);
      if (s <= 3 && s >= 1 && s !== lastCue) { lastCue = s; cue('tick'); }
    }
    if (needsRender) { needsRender = false; return render(); }
    paintTimer();
  }
  function paintTimer() {
    const v = timer.view(); if (!v || !root.querySelector) return;
    const t = root.querySelector('#tb-time'); const f = root.querySelector('#tb-fill');
    if (!t) return render();
    t.textContent = v.text; if (f) f.style.width = Math.round(v.fraction * 100) + '%';
  }

  function timerBar() {
    const v = timer.view(); if (!v) return '';
    const label = v.finished ? (v.kind === 'rest' ? 'Time to go' : `${v.title} done`) : v.label;
    return `<div class="tb-spacer"></div><div class="timerbar ${h(v.kind)} ${v.finished ? 'fin' : ''} ${v.paused ? 'paused' : ''}" role="timer" aria-live="off">
      <div class="tb-fill" id="tb-fill" style="width:${Math.round(v.fraction * 100)}%"></div>
      <div class="tb-main">
        <div class="tb-text">
          <span class="tb-title">${h(v.title)}${v.steps > 1 ? ` · ${v.step} of ${v.steps}` : ''}${v.paused ? ' · paused' : ''}</span>
          <span class="tb-label">${h(label)}${v.estimate && !v.finished ? ' <span class="muted">(about 30 sec)</span>' : ''}</span>
          ${v.next && !v.finished ? `<span class="tb-next">Then: ${h(v.next)}</span>` : ''}
        </div>
        <div class="tb-time" id="tb-time">${h(v.text)}</div>
      </div>
      <div class="tb-buttons">
        ${v.finished ? '<button type="button" class="btn" data-action="timer-stop">Close</button>' : `
        <button type="button" class="tb-btn" data-action="timer-add" data-sec="-15" aria-label="15 seconds less">−15</button>
        <button type="button" class="tb-btn wide" data-action="timer-pause">${v.paused ? 'Resume' : 'Pause'}</button>
        <button type="button" class="tb-btn" data-action="timer-add" data-sec="15" aria-label="15 seconds more">+15</button>
        <button type="button" class="tb-btn" data-action="timer-skip">${v.steps > 1 && v.step < v.steps ? 'Next' : 'Skip'}</button>
        <button type="button" class="tb-btn" data-action="timer-stop" aria-label="Close timer">✕</button>`}
      </div>
    </div>`;
  }

  // What comes after this set, for the rest timer label.
  function nextAfter(dr, bi, ii) {
    const it = dr.blocks[bi].items[ii]; const k = it.sets.findIndex((s) => !s.done);
    if (k >= 0) return `${it.name} - set ${k + 1} of ${it.sets.length}`;
    for (let b = bi; b < dr.blocks.length; b++) {
      const items = dr.blocks[b].items;
      for (let i = b === bi ? ii + 1 : 0; i < items.length; i++) if (items[i].sets && items[i].sets.some((s) => !s.done)) return items[i].name;
      if (b > bi && !dr.blocks[b].items.some((x) => x.sets)) return dr.blocks[b].title;
    }
    return 'finish up';
  }
  const timedBlock = (b) => b.type === 'warmup' || b.type === 'mobility';
  const blockSegs = (b, bi) => b.items.flatMap((it, ii) => (it.done ? [] : HT.doseSegments(it.name, it.dose, { b: bi, i: ii })));

  // ---------- Apple Health (through the Shortcuts app; see js/health.js)
  const healthOn = () => !!(state.prefs && state.prefs.health);
  function openUrl(u) { ui.lastUrl = u; if (cfg.openUrl) return cfg.openUrl(u); try { if (typeof location !== 'undefined' && location.assign) location.assign(u); } catch (e) { /* ignore */ } }
  const healthBtn = (l, big) => !healthOn() ? '' : l.healthSentAt
    ? `<span class="healthsent">✓ Saved to Health <button class="link" data-action="health-send" data-id="${l.id}">again</button></span>`
    : `<button class="${big ? 'btn healthbtn' : 'link'}" data-action="health-send" data-id="${l.id}">${big ? '♥ Save to Apple Health' : 'Save to Health'}</button>`;

  function weightFromHealth() {
    if (!healthOn()) return '';
    if (!ui.awaitWeight) return `<p class="muted small"><button class="link" data-action="health-weight">Get my latest weight from Apple Health</button></p>`;
    return `<div class="healthpaste">
      <p class="small">The shortcut copied your latest weight. Come back here and tap Paste.</p>
      <div class="actions"><button class="btn small" data-action="health-paste">Paste weight from Health</button>
      <button class="link" data-action="health-cancel">Cancel</button></div>
      ${ui.weightManual ? `<form data-form="health-weight-text" class="inline2"><input name="text" placeholder="Long-press here and Paste" autocomplete="off" aria-label="Weight from Health"><button class="btn small">Use it</button></form>` : ''}
      ${ui.healthMsg ? `<p class="notice bad">${h(ui.healthMsg)}</p>` : ''}
    </div>`;
  }
  function useHealthWeight(text) {
    const p = profile(); const v = HT.HEALTH.parseWeight(text, p.units);
    if (v == null) { ui.healthMsg = `Couldn't find a weight in "${String(text || '').slice(0, 40)}". Run the shortcut again, or type it in above.`; ui.weightManual = true; return render(); }
    state.bodyweight = state.bodyweight.filter((b) => !(b.profileId === p.id && b.date === today()));
    state.bodyweight.push({ profileId: p.id, date: today(), value: v, source: 'health' });
    p.weight = v; ui.awaitWeight = false; ui.weightManual = false; ui.healthMsg = '';
    commit();
  }

  function healthCard() {
    const on = healthOn();
    return `<section class="card"><h2>Apple Health</h2>
      <p class="muted small">Send finished workouts to Apple Health (they count toward your Activity rings) and bring your latest weight in. This works through two shortcuts each person sets up once on their iPhone in Apple's Shortcuts app.</p>
      <label class="keep"><input type="checkbox" data-change="pref" data-pref="health" ${on ? 'checked' : ''}> Show Apple Health buttons on this account</label>
      <details class="setup" ${on ? '' : 'open'}><summary>Set up the shortcuts (about 5 minutes)</summary>
        <p class="small"><strong>1. "${HT.HEALTH.SAVE_SHORTCUT}"</strong> - saves a workout</p>
        <ol class="steps small">
          <li>Open <strong>Shortcuts</strong>, tap <strong>+</strong>, and name the shortcut exactly <strong>${HT.HEALTH.SAVE_SHORTCUT}</strong>.</li>
          <li>Add <strong>Get Dictionary from Input</strong> (input: <em>Shortcut Input</em>).</li>
          <li>Add <strong>Get Dictionary Value</strong> three times, one under the other. In each, tap <em>Key</em> and type: <code>minutes</code>, then <code>calories</code>, then <code>start</code>.</li>
          <li>Add <strong>Log Workout</strong> last (drag it to the bottom). Set the type to <em>Traditional Strength Training</em>, then tap the <strong>›</strong> arrow to show its fields.</li>
          <li><strong>Duration</strong>: tap the number, choose <em>Select Variable</em>, then tap the <em>minutes</em> action above (keep the unit as minutes). <strong>Calories</strong>: same, tap the <em>calories</em> action. <strong>Date</strong>: same, tap the <em>start</em> action. <strong>Distance</strong>: type <code>0</code>.</li>
          <li>Tap <strong>Done</strong>. The first time it runs, allow Shortcuts to write workouts to Health.</li>
        </ol>
        <p class="small"><strong>2. "${HT.HEALTH.WEIGHT_SHORTCUT}"</strong> - reads your weight</p>
        <ol class="steps small">
          <li>New shortcut named exactly <strong>${HT.HEALTH.WEIGHT_SHORTCUT}</strong>.</li>
          <li>Add <strong>Find Health Samples</strong>: Type <em>Weight</em>, Sort by <em>Start Date</em>, Order <em>Latest First</em>, Limit <em>1</em>.</li>
          <li>Add <strong>Copy to Clipboard</strong>. Tap Done, and allow Health access on the first run.</li>
        </ol>
        <p class="muted small">Calories are an estimate from time, body weight and how much was cardio. Names must match exactly, including capitals.</p>
      </details>
    </section>`;
  }

  // ---------- views
  let timerProfile = null;
  function render() {
    if (auth.mode === 'out') { root.innerHTML = viewAuth(); return; }
    if (normalizePrograms()) store.save(state);
    if (timerProfile !== state.activeId) { timerProfile = state.activeId; loadTimer(); }
    if (timer.active() && !activeDraft()) stopTimer();
    const p = profile();
    if (!p && ui.tab !== 'profile') { ui.tab = 'profile'; ui.editingId = 'new'; }
    const tabs = [['today', 'Today'], ['program', 'Week'], ['progress', 'Progress'], ['profile', 'Profiles']];
    const dr = activeDraft();
    root.innerHTML = `
      <header class="top">
        <div class="brand">Home Training${auth.mode === 'in' ? ` <span class="sync" id="syncstatus">${h(SYNC_LABEL[auth.sync] || '')}</span>` : ''}</div>
        ${state.profiles.length ? `<label class="switch">Profile
          <select data-change="switch-profile">${state.profiles.map((x) => `<option value="${x.id}" ${x.id === state.activeId ? 'selected' : ''}>${h(x.name)}</option>`).join('')}</select>
        </label>` : ''}
      </header>
      ${p ? `<nav class="tabs">${tabs.map(([k, label]) =>
        `<button class="tab ${ui.tab === k ? 'on' : ''}" data-action="tab" data-tab="${k}">${label}${k === 'today' && dr ? ' <span class="dot" title="Workout in progress"></span>' : ''}</button>`).join('')}</nav>` : ''}
      <main>${ui.tab === 'profile' ? viewProfiles() : ui.tab === 'progress' ? viewProgress() : ui.tab === 'program' ? viewProgram() : dr ? viewWorkout() : viewToday()}</main>
      ${timerBar()}
      ${ui.detail ? viewDetail() : ''}`;
  }

  // Today: just the next session, nothing else from the week.
  function viewToday() {
    const p = profile(); const prog = program();
    if (!prog) return `<section class="card"><p>No program yet.</p><button class="btn" data-action="regen">Build my program</button></section>`;
    const doneToday = myLogs().filter((l) => l.date === today());
    const nx = nextUp(prog);
    const doneCard = importCard() + (doneToday.length ? `<section class="card donecard">
        <h2>Done for today</h2>
        <p>${doneToday.map((l) => h(l.name)).join(', ')} logged. Recovery is part of the plan.</p>
        ${healthOn() ? `<div class="healthrow">${doneToday.map((l) => `<div>${doneToday.length > 1 ? `<span class="small">${h(l.name)}: </span>` : ''}${healthBtn(l, true)}</div>`).join('')}</div>` : ''}
        <p class="muted small">Want more? You can start the next session early, or log anything else you did below.</p>
      </section>` : '');
    if (!nx && prog.weeks.length < blockWeeks(prog)) return doneCard + weekReviewCard(prog) + activityCard();
    if (nx && ui.reviewEarly && prog.weeks.length < blockWeeks(prog)) return doneCard + weekReviewCard(prog) + activityCard();
    if (!nx) return `${doneCard}<section class="card"><h1>Block complete</h1>
        <p class="muted">All 4 weeks are logged. The next block is built from what ${h(p.name)} actually did.</p>
        <button class="btn big" data-action="next-block">Build my next block</button></section>${activityCard()}`;
    const wk = prog.weeks[nx.w]; const day = wk.days[nx.d];
    return `${doneCard}
      <section class="card today">
        <p class="eyebrow">${doneToday.length ? 'Next up' : 'Today'} · Week ${nx.w + 1} · Day ${nx.d + 1} of ${wk.days.length}</p>
        <h1>${h(day.name)}</h1>
        <p class="muted">${day.minutes} min · ${h(wk.focus)} week</p>
        <button class="btn big" data-action="start" data-week="${nx.w}" data-day="${nx.d}">${doneToday.length ? 'Start the next session' : 'Start workout'}</button>
        ${day.blocks.map((b) => `<div class="block ${b.type}">
          <h3>${h(b.title)} <span class="muted">${b.minutes} min</span></h3>
          <ul class="items compact">${b.items.map((it) => `<li><div class="row">${nameBtn(it)}<span class="dose">${it.sets ? `${it.sets} × ` : ''}${h(it.dose)}</span></div></li>`).join('')}</ul>
        </div>`).join('')}
        <p class="muted small">Tap an exercise name for how to do it. Want a different session? Pick one in the <button class="link" data-action="tab" data-tab="program">Week</button> view.</p>
        ${nx.w === prog.weeks.length - 1 && nx.w + 1 < blockWeeks(prog) && wk.days.some((_, d) => isDone(prog, nx.w, d)) ? `<p class="muted small">Finished with this week early? <button class="link" data-action="review-early">Check in and plan week ${nx.w + 2}</button></p>` : ''}
      </section>
      ${activityCard()}`;
  }

  function activityCard() {
    return `<section class="card">
      <details><summary><strong>Did something else?</strong> <span class="muted">Log a walk, bike ride, class, yard work...</span></summary>
        <form data-form="activity" class="grid2">
          <label>What did you do?<input name="name" required placeholder="e.g. 30 min walk" autocomplete="off"></label>
          <label>Minutes<input name="minutes" type="number" min="1" max="600" required></label>
          <label class="wide">Notes (optional)<input name="notes" autocomplete="off"></label>
          <div><button class="btn small">Log it</button></div>
        </form>
        <p class="muted small">Counts toward your weekly active minutes and is used when your next block is built.</p>
      </details>
    </section>`;
  }

  function splitBar(s) {
    const pct = (v) => Math.round(v * 100);
    return `<div class="split" aria-label="Time split">
      <span class="seg strength" style="flex:${s.strength}">Strength ${pct(s.strength)}%</span>
      <span class="seg cardio" style="flex:${s.cardio}">Cardio ${pct(s.cardio)}%</span>
      <span class="seg mobility" style="flex:${s.mobility}">Mobility ${pct(s.mobility)}%</span></div>`;
  }

  function viewProgram() {
    const p = profile(); const prog = program();
    if (!prog) return `<section class="card"><p>No program yet.</p><button class="btn" data-action="regen">Build my program</button></section>`;
    const w = ui.week == null ? currentWeek(prog) : ui.week;
    const wk = prog.weeks[w];
    const rv = review();
    const allDone = prog.weeks.length >= blockWeeks(prog) && prog.weeks.every((x, wi) => x.days.every((_, d) => isDone(prog, wi, d)));
    return `
      <section class="card">
        <h1>${h(p.name)}'s program</h1>
        <p class="muted">${h(p.age)} yrs · ${p.heightCm ? h(fmtHeight(p)) + ' · ' : ''}${h(p.weight)} ${h(p.units)} · ${h(p.experience)} · ${p.daysPerWeek} days × ${p.sessionMin} min<br>
        Main goal: <strong>${h(goalLabel(p.primaryGoal))}</strong>${p.otherGoals.length ? ` · also ${p.otherGoals.map((g) => h(goalLabel(g).toLowerCase())).join(', ')}` : ''}</p>
        ${splitBar(prog.summary)}
        ${!p.heightCm ? `<p class="notice">Add your height so the plan can take your build into account. <button class="link" data-action="edit-profile" data-id="${p.id}">Add height</button></p>` : ''}
        ${allDone ? `<p class="notice">Block complete. <button class="btn small" data-action="next-block">Build the next block from my history</button></p>` : ''}
        ${prog.changes && prog.changes.length ? `<details class="changes"><summary>What changed from your last block (${prog.changes.length})</summary><ul class="tips">${prog.changes.map((c) => `<li>${h(c)}</li>`).join('')}</ul></details>` : ''}
      </section>
      ${viewUpdates(rv)}
      <div class="weeks">${HT.WEEK_PLAN.slice(0, blockWeeks(prog)).map((x, i) => `<button class="week ${i === w ? 'on' : ''} ${prog.weeks[i] ? '' : 'future'}" data-action="week" data-week="${i}">Week ${i + 1}<small>${prog.weeks[i] ? h(x.focus) : 'Not planned yet'}</small></button>`).join('')}</div>
      ${wk ? `<p class="weeknote">${h(wk.note)}</p>
      ${wk.feedback && wk.feedback.feeling ? `<p class="muted small">Built from week ${w}: it felt ${h({ easy: 'too easy', right: 'about right', hard: 'too hard' }[wk.feedback.feeling])}${wk.feedback.note ? ` - "${h(wk.feedback.note)}"` : ''}.</p>` : ''}
      ${wk.changes && wk.changes.length && w > 0 ? `<details class="changes card"><summary>What changed for week ${w + 1} (${wk.changes.length})</summary><ul class="tips">${wk.changes.map((c) => `<li>${h(c)}</li>`).join('')}</ul></details>` : ''}
      ${wk.days.map((day, d) => viewDay(prog, w, d, day, rv)).join('')}` : `<section class="card">
        <h2>Week ${w + 1} isn't planned yet</h2>
        <p class="muted">It's built when week ${w} is done, from the weights and reps you log, your cardio minutes, any swaps, and how the week felt. That way it fits how training is actually going.</p>
        ${w === prog.weeks.length ? `<button class="btn ghost" data-action="plan-ahead">Plan week ${w + 1} now instead</button>
        <p class="muted small">Planning now uses what's logged so far. You can still log the rest of week ${w}.</p>` : `<p class="muted small">Plan week ${prog.weeks.length + 1} first.</p>`}
      </section>`}
      <section class="card">
        <h2>Coaching notes</h2>
        <ul class="tips">${prog.guidance.map((t) => `<li>${h(t)}</li>`).join('')}</ul>
        <button class="btn ghost" data-action="regen">Build a different variation</button>
      </section>`;
  }

  function viewUpdates(rv) {
    if (!myLogs().length) return `<section class="card"><h2>Updates from your log</h2>
      <p class="muted">Log a workout and this fills in: the load to use next time for each lift, when to progress to a harder version, what to swap, and changes for your next block.</p></section>`;
    const p = profile();
    const rows = Object.values(rv.exercises).filter((r) => r.inProgram && r.suggestion.type !== 'none');
    return `<section class="card">
      <h2>Updates from your log</h2>
      <p class="muted small">${rv.adherence.done} of ${rv.adherence.expected} planned sessions logged so far this block${rv.avgRpe ? ` · recent effort ${rv.avgRpe}/10` : ''} · ${rv.activeMinutes7d} active min in the last 7 days</p>
      ${rv.cardio && rv.cardio.recent.length ? `<p class="muted small">Cardio, last ${rv.cardio.recent.length} logged: ${rv.cardio.recent.map((c) => `${c.did} of ${c.plan} min`).join(' · ')}</p>` : ''}
      ${rv.notes.length ? `<ul class="tips">${rv.notes.map((n) => `<li>${h(n)}</li>`).join('')}</ul>` : ''}
      ${rows.length ? `<table class="updates"><thead><tr><th>Exercise</th><th>Did last time</th><th>Next time</th></tr></thead><tbody>
        ${rows.map((r) => `<tr><td>${h(r.name)}</td>
          <td>${r.last ? `${r.last.weight ? h(r.last.weight) + ' ' + h(p.units) + ' × ' : ''}${h(r.last.reps || '-')}${r.last.sugReps ? `<div class="muted">suggested ${r.last.sugWeight ? h(r.last.sugWeight) + ' × ' : ''}${h(r.last.sugReps)}</div>` : ''}` : '-'}</td>
          <td><span class="badge ${r.suggestion.type}">${SUG_LABEL[r.suggestion.type]}</span> ${h(r.suggestion.text)}</td></tr>`).join('')}
      </tbody></table>` : `<p class="muted small">Enter reps for your sets to get per-exercise suggestions.</p>`}
      <div class="actions"><button class="btn ghost" data-action="next-block">Build next block from my history</button></div>
      <p class="muted small">The next block keeps the lifts you are progressing on, starts them at the suggested loads, brings in harder versions you have earned and replaces what you skip.</p>
    </section>`;
  }

  function viewDetail() {
    const d = ui.detail; const ex = EXERCISES.find((x) => x.id === d.id); const how = HOWTO[d.id];
    if (!ex || !how) return '';
    const custom = (state.videos || {})[ex.id];
    const video = custom || videoSearch(ex.name);
    const screens = how.steps.concat(['Watch for: ' + how.watch]);
    const needs = ex.needs.length ? ex.needs.map((k) => k === 'weights' ? 'Dumbbells or kettlebell' : (EQUIPMENT.find((e) => e.key === k) || { label: k }).label).join(' + ') : 'No equipment';
    const body = d.step != null ? `
        <p class="muted small">Step ${d.step + 1} of ${screens.length}</p>
        <div class="stepscreen"><span class="stepnum">${d.step + 1}</span><p>${h(screens[d.step])}</p></div>
        <div class="dots">${screens.map((_, i) => `<span class="${i === d.step ? 'on' : ''}"></span>`).join('')}</div>
        <div class="actions spread">
          <button type="button" class="btn ghost" data-action="walk" data-step="${d.step - 1}">${d.step === 0 ? 'Overview' : 'Back'}</button>
          <button type="button" class="btn" data-action="walk" data-step="${d.step + 1 >= screens.length ? -1 : d.step + 1}">${d.step + 1 >= screens.length ? 'Done' : 'Next'}</button>
        </div>` : `
        <p class="tags"><span>${h(needs)}</span><span>${['Beginner', 'Intermediate', 'Advanced'][ex.level - 1]}</span></p>
        <p><strong>Works:</strong> ${h(how.muscles)}</p>
        <p class="muted">${h(ex.cue)}</p>
        <ol class="steps">${how.steps.map((s) => `<li>${h(s)}</li>`).join('')}</ol>
        <p class="watch"><strong>Watch for:</strong> ${h(how.watch)}</p>
        <div class="actions">
          <button type="button" class="btn" data-action="walk" data-step="0">Step-by-step</button>
          <a class="btn ghost" href="${h(video)}" target="_blank" rel="noopener">${custom ? 'Watch my video' : 'Find a video'}</a>
        </div>
        <details class="videolink"><summary>${custom ? 'Change my video link' : 'Save a favourite video for this exercise'}</summary>
          <form data-form="video" class="inline2">
            <input type="url" name="url" placeholder="https://..." value="${h(custom || '')}" aria-label="Video link">
            <input type="hidden" name="id" value="${h(ex.id)}">
            <button class="btn small">Save</button>
          </form>
          <p class="muted small">"Find a video" opens a YouTube search. Paste a link here to open a video you trust instead. Leave empty to clear.</p>
        </details>`;
    return `<div class="overlay" data-action="detail-close" data-backdrop="1">
      <div class="modal" role="dialog" aria-modal="true" aria-label="${h(ex.name)}">
        <div class="modalhead"><h2>${h(ex.name)}</h2><button type="button" class="link" data-action="detail-close">Close</button></div>
        ${body}
      </div></div>`;
  }

  function viewDay(prog, w, d, day, rv) {
    const done = isDone(prog, w, d);
    const open = ui.openDay === `${w}-${d}`;
    const lifts = day.blocks.filter((b) => b.type === 'strength').flatMap((b) => b.items.map((it) => it.name));
    const cardio = day.blocks.filter((b) => b.type === 'cardio').reduce((a, b) => a + b.minutes, 0);
    return `<section class="card day ${done ? 'done' : ''}">
      <div class="dayhead">
        <div><h2>Day ${d + 1} · ${h(day.name)}</h2><span class="muted">${day.minutes} min${done ? ' · completed' : ''}</span></div>
        <button class="btn ${open ? '' : 'ghost'}" data-action="start" data-week="${w}" data-day="${d}">${done ? 'Do again' : 'Start'}</button>
      </div>
      ${open ? '' : `<p class="muted small">${lifts.map(h).join(' · ')}${cardio ? ` · ${cardio} min cardio` : ''}</p>`}
      <button class="link" data-action="toggle-day" data-key="${w}-${d}">${open ? 'Hide details' : 'Show details'}</button>
      ${open ? day.blocks.map((b, bi) => `
        <div class="block ${b.type}">
          <h3>${h(b.title)} <span class="muted">${b.minutes} min</span></h3>
          ${b.note ? `<p class="muted small">${h(b.note)}</p>` : ''}
          <ul class="items">${b.items.map((it, ii) => {
            const key = `${w}-${d}-${bi}-${ii}`;
            const sug = it.track && rv.exercises[it.id] ? rv.exercises[it.id].suggestion : null;
            const target = sug && sug.target != null ? sug.target : it.target;
            return `<li>
              <div class="row">${nameBtn(it)}<span class="dose">${it.sets ? `${it.sets} × ` : ''}${h(it.dose)}${target ? ` @ ${h(target)} ${h(profile().units)}` : ''}${it.rest ? ` · rest ${it.rest}s` : ''}</span>
              ${it.track ? `<button class="link" data-action="swap-open" data-key="${key}">${ui.swap === key ? 'Close' : 'Swap'}</button>` : ''}</div>
              <div class="cue">${h(it.note)}</div>
              ${ui.swap === key ? swapPicker(it, w, d, bi, ii) : ''}
            </li>`; }).join('')}</ul>
        </div>`).join('') : ''}
    </section>`;
  }

  function swapPicker(it, w, d, bi, ii) {
    const inDay = program().weeks[w].days[d].blocks[bi].items.map((x) => x.id);
    return swapPanel(it, 'program', `data-w="${w}" data-d="${d}" data-bi="${bi}" data-ii="${ii}"`, inDay);
  }

  function viewWorkout() {
    const dr = activeDraft(); const p = profile(); const rvNow = review();
    const tracked = dr.blocks.flatMap((b) => b.items).filter((it) => it.sets);
    const total = tracked.reduce((a, it) => a + it.sets.length, 0);
    const ticked = tracked.reduce((a, it) => a + it.sets.filter((s) => s.done).length, 0);
    const at = (bi, ii, si) => `data-b="${bi}" data-i="${ii}"${si == null ? '' : ` data-s="${si}"`}`;
    const stepper = (bi, ii, si, f, value, hint) => `<div class="stepper">
        <button type="button" data-action="step" ${at(bi, ii, si)} data-f="${f}" data-d="-1" aria-label="Less">−</button>
        <input type="number" inputmode="decimal" min="0" step="any" value="${h(value)}" placeholder="${h(hint)}" data-input="set" ${at(bi, ii, si)} data-f="${f}" aria-label="${f === 'weight' ? 'Weight' : 'Reps or seconds'}">
        <button type="button" data-action="step" ${at(bi, ii, si)} data-f="${f}" data-d="1" aria-label="More">+</button></div>`;
    const extraTag = (it) => it.extra ? ' <span class="badge">extra</span>' : '';
    const removeBtn = (it, bi, ii) => it.extra ? `<button type="button" class="link" data-action="extra-remove" ${at(bi, ii)}>Remove</button>` : '';

    const plain = (it, bi, ii) => `<div class="simple plainitem"><span>${nameBtn(it)}${extraTag(it)} <span class="dose">${h(it.dose)}</span><span class="cue">${h(it.note)}</span></span>${removeBtn(it, bi, ii)}</div>`;
    const cardioLog = (b, bi) => {
      const last = rvNow.cardio && rvNow.cardio.last;
      return `<div class="cardiolog">
        <div class="plan">Planned: ${b.log.sugMin} min${b.swappedFrom ? ` · swapped from ${h(b.swappedFrom)}` : ''}${last && !b.extra ? ` · last time you did ${last.did} of ${last.plan} min` : ''}</div>
        <div class="setrow cardiorow ${b.log.done ? 'isdone' : ''}">
          <span class="setn">Min</span>
          <div class="stepper">
            <button type="button" data-action="cardio-step" data-b="${bi}" data-d="-1" aria-label="Less">−</button>
            <input type="number" inputmode="numeric" min="0" max="600" value="${h(b.log.min)}" data-input="cardio" data-b="${bi}" aria-label="Minutes done">
            <button type="button" data-action="cardio-step" data-b="${bi}" data-d="1" aria-label="More">+</button></div>
          <span class="status">${h(cardioStatus(b.log))}</span>
          <button type="button" class="donebtn ${b.log.done ? 'on' : ''}" data-action="cardio-done" data-b="${bi}" aria-pressed="${b.log.done}" aria-label="Cardio done">✓</button>
        </div>
      </div>`;
    };
    const lift = (it, bi, ii) => {
      const s0 = it.sets[0] || {};
      const plan = s0.sugReps !== '' && s0.sugReps != null ? `Suggested: ${s0.sugWeight !== '' && s0.sugWeight != null ? h(s0.sugWeight) + ' ' + h(p.units) + ' × ' : ''}${h(s0.sugReps)} ${it.unit}` : '';
      return `<div class="lift">
        <div class="row">${nameBtn(it)}${extraTag(it)}<span class="dose">${h(it.dose)}${it.rest ? ` · rest ${it.rest}s` : ''}</span>
          <button type="button" class="link" data-action="swap-open" data-key="w-${bi}-${ii}">${ui.swap === `w-${bi}-${ii}` ? 'Close' : 'Swap'}</button></div>
        ${ui.swap === `w-${bi}-${ii}` ? swapPanel(it, 'workout', `data-b="${bi}" data-i="${ii}"`, dr.blocks.flatMap((x) => x.items.map((y) => y.id))) : ''}
        <div class="cue">${h(it.note)}${it.swappedFromName ? ` <span class="muted">(instead of ${h(it.swappedFromName)})</span>` : ''}</div>
        ${it.tip ? `<div class="tip">From your log: ${h(it.tip)}</div>` : ''}
        ${plan ? `<div class="plan">${plan} - change it to what you actually do</div>` : ''}
        <div class="setrow sethead"><span></span><span>${it.assist ? `Help (${h(p.units)})` : `Weight${it.loaded ? ` (${h(p.units)})` : ' (optional)'}`}</span><span>${it.unit === 'sec' ? 'Seconds' : 'Reps'}</span><span>Done</span></div>
        ${it.sets.map((s, si) => `<div class="setrow ${s.done ? 'isdone' : ''}">
          <span class="setn">${si + 1}</span>
          ${stepper(bi, ii, si, 'weight', s.weight, it.loaded ? p.units : '-')}
          ${stepper(bi, ii, si, 'reps', s.reps, it.unit)}
          <button type="button" class="donebtn ${s.done ? 'on' : ''}" data-action="set-done" ${at(bi, ii, si)} aria-pressed="${s.done}" aria-label="Set ${si + 1} done">✓</button>
        </div>`).join('')}
        <div class="setactions">
          <button type="button" class="link" data-action="add-set" ${at(bi, ii)}>+ Add a set</button>
          ${it.sets.length > 1 ? `<button type="button" class="link" data-action="remove-set" ${at(bi, ii)}>Remove last set</button>` : ''}
          ${removeBtn(it, bi, ii)}
        </div>
      </div>`;
    };
    const custom = (it, bi, ii) => `<div class="simple"><span class="tick">✓</span>
        <span><span class="name">${h(it.name)}</span>${extraTag(it)} <span class="dose">${h(it.dose)}</span></span>${removeBtn(it, bi, ii)}</div>`;
    const playBtn = (it, bi, ii) => timedBlock(dr.blocks[bi]) && /\d+\s*(sec|min)/.test(it.dose || '') ? `<button type="button" class="playbtn" data-action="timer-item" ${at(bi, ii)} aria-label="Start a timer for ${h(it.name)}">▶</button>` : '';
    const simple = (it, bi, ii) => `<label class="simple"><input type="checkbox" ${it.done ? 'checked' : ''} data-input="item" ${at(bi, ii)}>
        <span>${nameBtn(it)}${extraTag(it)} <span class="dose">${h(it.dose)}</span><span class="cue">${h(it.note)}</span></span>${playBtn(it, bi, ii)}${removeBtn(it, bi, ii)}</label>`;

    return `<section class="card">
      <p class="eyebrow">Week ${dr.week + 1} · Day ${dr.day + 1}</p>
      <h1>${h(dr.name)}</h1>
      <p class="muted">Suggested weights and reps are filled in. Adjust each set to what you actually did, then tick it. Everything saves as you go.</p>
      <div class="prefs">
        <label><input type="checkbox" data-change="pref" data-pref="autoRest" ${pref('autoRest') ? 'checked' : ''}> Rest timer after each set</label>
        <label><input type="checkbox" data-change="pref" data-pref="sound" ${pref('sound') ? 'checked' : ''}> Timer sound</label>
      </div>
    </section>
    ${dr.blocks.map((b, bi) => `<section class="card block ${b.type}">
      <div class="blockhead"><h3>${h(b.title)}</h3>${timedBlock(b) && blockSegs(b, bi).length ? `<button type="button" class="btn small timerbtn" data-action="timer-guided" data-b="${bi}">▶ Guide me · ${Math.ceil(blockSegs(b, bi).reduce((a, x) => a + x.sec, 0) / 60)} min</button>` : ''}${b.log ? `<button type="button" class="link" data-action="swap-open" data-key="c-${bi}">${ui.swap === `c-${bi}` ? 'Close' : 'Swap'}</button>` : ''}</div>
      ${b.note ? `<p class="muted small">${h(b.note)}</p>` : ''}
      ${b.log && ui.swap === `c-${bi}` ? cardioSwapPanel(b, bi) : ''}
      ${b.items.map((it, ii) => it.sets ? lift(it, bi, ii) : it.custom ? custom(it, bi, ii) : b.log ? plain(it, bi, ii) : simple(it, bi, ii)).join('')}
      ${b.log ? cardioLog(b, bi) : ''}
    </section>`).join('')}
    <section class="card">
      <h3>Want to do more?</h3>
      <p class="muted small">Ask for extra work, or tell the app what else you did. It is saved with this workout and shapes your next block.</p>
      <div class="checks">
        <button type="button" class="chip" data-action="more-add" data-kind="strength">+ Strength exercise</button>
        <button type="button" class="chip" data-action="more-add" data-kind="core">+ Core exercise</button>
        <button type="button" class="chip" data-action="more-add" data-kind="cardio">+ Cardio</button>
        <button type="button" class="chip" data-action="more-add" data-kind="mobility">+ Stretch</button>
      </div>
      ${ui.flash ? `<p class="muted small">${h(ui.flash)}</p>` : ''}
      <details class="videolink"><summary>I did something that is not listed</summary>
        <form data-form="extra-custom" class="grid2">
          <label class="wide">What did you do?<input name="name" required placeholder="e.g. Bicep curls, jump rope, 15 min walk" autocomplete="off"></label>
          <label>Sets<input name="sets" type="number" min="1" max="20"></label>
          <label>Reps<input name="reps" type="number" min="1" max="500"></label>
          <label>Weight (${h(p.units)})<input name="weight" type="number" min="0" step="any"></label>
          <label>Minutes<input name="minutes" type="number" min="1" max="600"></label>
          <div><button class="btn small">Add to this workout</button></div>
        </form>
      </details>
    </section>
    <section class="card">
      <h3>Finish</h3>
      <p class="muted small">${ticked} of ${total} sets ticked${dr.blocks.some((b) => b.log && !b.log.done) ? ' · cardio not ticked yet' : ''}. Anything left unticked is saved as not done.</p>
      <div class="grid2">
        <label>How hard was it? (1 easy - 10 max)
          <select data-input="meta" data-f="rpe"><option value="">-</option>${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<option ${String(dr.rpe) === String(n) ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label>Notes<input type="text" value="${h(dr.notes)}" data-input="meta" data-f="notes" placeholder="Energy, aches, what to change"></label>
      </div>
      <div class="actions"><button class="btn big" data-action="finish">Save workout</button>
      <button class="btn ghost" data-action="discard">${ui.confirm === 'discard' ? 'Tap again to discard' : 'Discard'}</button></div>
    </section>`;
  }

  function chart(points, unit) {
    if (points.length < 2) return `<p class="muted small">Add at least two entries to see a trend.</p>`;
    const W = 600, H = 160, pad = 28;
    const ys = points.map((p) => p.value); const lo = Math.min(...ys), hi = Math.max(...ys); const span = hi - lo || 1;
    const x = (i) => pad + (i * (W - pad * 2)) / (points.length - 1);
    const y = (v) => H - pad - ((v - lo) / span) * (H - pad * 2);
    const first = points[0], last = points[points.length - 1];
    const diff = Math.round((last.value - first.value) * 10) / 10;
    return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="Body weight from ${first.value} to ${last.value} ${h(unit)}">
      <line x1="${pad}" y1="${H - pad}" x2="${W - pad}" y2="${H - pad}" class="axis"/>
      <polyline points="${points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')}" class="line"/>
      ${points.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.value)}" r="3.5" class="pt"><title>${h(p.date)}: ${p.value} ${h(unit)}</title></circle>`).join('')}
      <text x="${pad}" y="${H - 8}" class="lbl">${h(fmtDate(first.date))}</text>
      <text x="${W - pad}" y="${H - 8}" class="lbl" text-anchor="end">${h(fmtDate(last.date))}</text>
      <text x="${x(0)}" y="${y(first.value) - 9}" class="val">${first.value}</text>
      <text x="${x(points.length - 1)}" y="${y(last.value) - 9}" class="val" text-anchor="end">${last.value}</text>
    </svg><p class="muted small">Change since first entry: <strong>${diff > 0 ? '+' : ''}${diff} ${h(unit)}</strong></p>`;
  }

  function viewProgress() {
    const p = profile(); const logs = myLogs();
    const ws = weekStart();
    const plan = logs.filter((l) => l.kind !== 'activity');
    const thisWeek = plan.filter((l) => new Date(l.date + 'T12:00:00') >= ws).length;
    const weekMin = logs.filter((l) => new Date(l.date + 'T12:00:00') >= ws).reduce((a, l) => a + (l.minutes || 0), 0);
    const minutes = logs.reduce((a, l) => a + (l.minutes || 0), 0);
    const bw = state.bodyweight.filter((b) => b.profileId === p.id).sort((a, b) => a.date.localeCompare(b.date));
    const lifts = {};
    logs.forEach((l) => l.blocks.forEach((b) => b.items.forEach((it) => {
      if (!it.sets) return;
      it.sets.filter((s) => s.done).forEach((s) => {
        const r = lifts[it.id] || (lifts[it.id] = { name: it.name, best: 0, last: null, sessions: new Set() });
        r.best = Math.max(r.best, Number(s.weight) || 0); r.last = s; r.lastDate = l.date; r.sessions.add(l.id);
      });
    })));
    return `
      <div class="stats">
        <div class="stat"><b>${thisWeek}<small> / ${p.daysPerWeek}</small></b><span>this week</span></div>
        <div class="stat"><b>${plan.length}</b><span>workouts logged</span></div>
        <div class="stat"><b>${weekMin}<small> min</small></b><span>active this week</span></div>
      </div>
      <section class="card">
        <h2>Body weight</h2>
        ${chart(bw.map((b) => ({ date: b.date, value: b.value })), p.units)}
        <form data-form="bodyweight" class="inline">
          <input type="date" name="date" value="${today()}" required aria-label="Date">
          <input type="number" name="value" step="any" min="1" placeholder="${h(p.units)}" required aria-label="Weight">
          <button class="btn small">Add</button>
        </form>
        ${weightFromHealth()}
      </section>
      <section class="card">
        <h2>Lifts</h2>
        ${Object.keys(lifts).length ? `<table><thead><tr><th>Exercise</th><th>Last</th><th>Best load</th><th>Sessions</th></tr></thead><tbody>
          ${Object.values(lifts).map((r) => `<tr><td>${h(r.name)}</td><td>${h(r.last.weight || '-')} × ${h(r.last.reps || '-')}</td><td>${r.best || '-'}</td><td>${r.sessions.size}</td></tr>`).join('')}
        </tbody></table>` : `<p class="muted">Log sets during a workout and they show up here.</p>`}
      </section>
      <section class="card">
        <h2>History</h2>
        ${logs.length ? `<ul class="history">${logs.slice().reverse().map((l) => `<li>
          <div><strong>${h(fmtDate(l.date))}</strong> · ${h(l.name)} <span class="muted">${l.kind === 'activity' ? `· ${l.minutes} min · other activity` : `· week ${l.week + 1}`}${l.rpe ? ` · effort ${h(l.rpe)}/10` : ''}</span>${l.notes ? `<div class="cue">${h(l.notes)}</div>` : ''}
          ${l.blocks.length ? `<details class="logdetail"><summary>Suggested vs. done</summary><ul>${l.blocks.flatMap((b) => b.log ? [{ cardioBlock: b }] : b.items.filter((it) => it.sets || it.custom)).map((it) => {
            if (it.cardioBlock) { const b = it.cardioBlock; const nm = (b.items[0] || {}).name || b.title; return `<li>${h(nm)}${b.extra ? ' <span class="badge">extra</span>' : ''}: ${b.log.done ? `did ${h(b.log.min)} of ${b.log.sugMin} min` : 'not logged'}</li>`; }
            if (it.custom) return `<li>${h(it.name)} <span class="badge">extra</span> ${h(it.dose)}</li>`;
            const done = it.sets.filter((s) => s.done); const s0 = it.sets[0] || {};
            const fmt = (w, r) => `${w !== '' && w != null && Number(w) ? h(w) + ' × ' : ''}${h(r === '' || r == null ? '-' : r)}`;
            return `<li>${h(it.name)}${it.swappedFromName ? ` <span class="muted">(for ${h(it.swappedFromName)})</span>` : ''}${it.extra ? ' <span class="badge">extra</span>' : ''}: ${done.length ? `did ${done.map((s) => fmt(s.weight, s.reps)).join(', ')}` : 'skipped'}${s0.sugReps !== undefined && s0.sugReps !== '' ? ` <span class="muted">(suggested ${it.sets.length} sets of ${fmt(s0.sugWeight, s0.sugReps)})</span>` : ''}</li>`;
          }).join('')}</ul></details>` : ''}
          ${healthOn() ? `<div class="small">${healthBtn(l, false)}</div>` : ''}</div>
          <button class="link" data-action="del-log" data-id="${l.id}">${ui.confirm === 'log-' + l.id ? 'Confirm' : 'Delete'}</button></li>`).join('')}</ul>` : `<p class="muted">Nothing logged yet.</p>`}
      </section>`;
  }

  function viewProfiles() {
    if (ui.editingId) return (ui.editingId === 'new' ? importCard() : '') + profileForm(ui.editingId === 'new' ? null : state.profiles.find((p) => p.id === ui.editingId));
    return `
      <section class="card"><h1>Profiles</h1>
        <ul class="history">${state.profiles.map((p) => `<li>
          <div><strong>${h(p.name)}</strong> <span class="muted">· ${h(p.age)} yrs · ${h(goalLabel(p.primaryGoal))}</span></div>
          <span><button class="link" data-action="edit-profile" data-id="${p.id}">Edit</button>
          <button class="link" data-action="del-profile" data-id="${p.id}">${ui.confirm === 'profile-' + p.id ? 'Confirm delete' : 'Delete'}</button></span></li>`).join('')}</ul>
        <button class="btn" data-action="new-profile">Add a profile</button>
      </section>
      ${accountCard()}
      ${healthCard()}
      <section class="card"><h2>Backup</h2>
        <p class="muted small">${auth.mode === 'in' ? 'Your data is saved to your account. You can also export a backup file.' : 'Your data is stored in this browser only. Export a backup file now and then, or to move to another device.'}</p>
        <div class="actions"><button class="btn ghost" data-action="export">Export data</button>
        <label class="btn ghost">Import data<input type="file" accept="application/json,.json" data-change="import" hidden></label></div>
      </section>`;
  }

  function profileForm(p) {
    const v = p || { name: '', age: '', weight: '', heightCm: null, units: 'lb', experience: 'beginner', primaryGoal: 'mobility', otherGoals: [], daysPerWeek: 3, sessionMin: 45, equipment: [], limitations: [] };
    const opt = (val, label, cur) => `<option value="${val}" ${String(cur) === String(val) ? 'selected' : ''}>${label}</option>`;
    const checks = (name, list, cur) => `<div class="checks">${list.map((x) => `<label class="pill"><input type="checkbox" name="${name}" value="${x.key}" ${cur.includes(x.key) ? 'checked' : ''}><span>${h(x.label)}</span></label>`).join('')}</div>`;
    return `<form class="card" data-form="profile">
      <h1>${p ? 'Edit profile' : 'New profile'}</h1>
      <div class="grid2">
        <label>Name<input name="name" required value="${h(v.name)}" autocomplete="off"></label>
        <label>Age<input name="age" type="number" min="14" max="100" required value="${h(v.age)}"></label>
        <label>Body weight<input name="weight" type="number" min="1" step="any" required value="${h(v.weight)}"></label>
        <label>Units<select name="units">${opt('lb', 'lb', v.units)}${opt('kg', 'kg', v.units)}</select></label>
        <div class="wide heightrow"><span class="lbl">Height</span>
          <label class="inl"><input name="heightFt" type="number" min="3" max="8" value="${v.heightCm && v.units !== 'kg' ? Math.floor(Math.round(v.heightCm / 2.54) / 12) : ''}" aria-label="Feet"> ft</label>
          <label class="inl"><input name="heightIn" type="number" min="0" max="11" value="${v.heightCm && v.units !== 'kg' ? Math.round(v.heightCm / 2.54) % 12 : ''}" aria-label="Inches"> in</label>
          <span class="muted">or</span>
          <label class="inl"><input name="heightCm" type="number" min="90" max="250" step="any" value="${v.heightCm && v.units === 'kg' ? Math.round(v.heightCm) : ''}" aria-label="Centimetres"> cm</label>
        </div>
        <label>Training experience<select name="experience">
          ${opt('beginner', 'Beginner - new or returning', v.experience)}${opt('intermediate', 'Intermediate - 6+ months consistent', v.experience)}${opt('advanced', 'Advanced - 2+ years', v.experience)}</select></label>
        <label>Main goal<select name="primaryGoal">${GOALS.map((g) => opt(g.key, g.label, v.primaryGoal)).join('')}</select></label>
        <label>Days per week<select name="daysPerWeek">${[2, 3, 4, 5, 6].map((n) => opt(n, n, v.daysPerWeek)).join('')}</select></label>
        <label>Session length<select name="sessionMin">${[20, 30, 45, 50, 60, 75].map((n) => opt(n, n + ' min', v.sessionMin)).join('')}</select></label>
      </div>
      <fieldset><legend>Other goals</legend>${checks('otherGoals', GOALS, v.otherGoals)}</fieldset>
      <fieldset><legend>Equipment you can use</legend>
        <p class="muted small">Tick what you have at home and at your gym. <button type="button" class="link" data-action="pf-preset">I train at Planet Fitness</button> ticks what most Planet Fitness clubs have - untick anything your club doesn't.</p>
        ${EQUIPMENT_GROUPS.map((g) => `<p class="grouplabel">${h(g.label)}</p>${checks('equipment', EQUIPMENT.filter((e) => e.group === g.key), v.equipment)}`).join('')}
      </fieldset>
      <fieldset><legend>Areas to go easy on</legend>${checks('limitations', LIMITATIONS, v.limitations)}</fieldset>
      <p class="muted small">${p ? 'Saving rebuilds the 4-week program from this profile. Your workout history is kept.' : 'Saving builds a 4-week program from this profile.'}</p>
      <div class="actions"><button class="btn">Save & build program</button>
      ${state.profiles.length ? `<button type="button" class="btn ghost" data-action="cancel-edit">Cancel</button>` : ''}</div>
      <input type="hidden" name="id" value="${p ? p.id : ''}">
    </form>`;
  }

  // ---------- actions
  function buildProgram(p, rv) {
    state.programs[p.id] = HT.generateProgram(p, { seed: Math.floor(Math.random() * 1e9) + 1, review: rv || null });
    if (state.drafts) delete state.drafts[p.id];
    ui.week = null; ui.swap = null;
  }

  // Turn a program item into a workout entry. Each set keeps what was suggested (sugWeight / sugReps)
  // next to what the person actually did (weight / reps), so later updates can compare the two.
  function draftItem(it, rv) {
    if (!it.track) return { id: it.id, name: it.name, dose: it.dose, note: it.note, done: false, extra: !!it.extra, minutes: it.minutes || 0 };
    const r = rv.exercises[it.id];
    const sug = HT.suggestFor(it, r);
    return {
      id: it.id, name: it.name, pattern: it.pattern, dose: it.dose, rest: it.rest, note: it.note, loaded: !!it.loaded, assist: !!it.assist, extra: !!it.extra,
      named: !!it.named, swappedFrom: it.swappedFrom, swappedFromName: it.swappedFromName, swapKeep: !!it.swapKeep,
      unit: /sec/.test(it.dose) ? 'sec' : 'reps', tip: r && r.suggestion ? r.suggestion.text : '',
      sets: Array.from({ length: it.sets }, () => ({ sugWeight: sug.weight, sugReps: sug.reps, weight: sug.weight, reps: sug.reps, done: false })),
    };
  }

  function startWorkout(w, d) {
    const prog = program(); const day = prog.weeks[w].days[d];
    const rv = review();
    state.drafts = state.drafts || {};
    state.drafts[state.activeId] = {
      startedAt: nowMs(),
      profileId: state.activeId, programId: prog.id, week: w, day: d, name: day.name, minutes: day.minutes, rpe: '', notes: '',
      blocks: day.blocks.map((b) => Object.assign({ title: b.title, type: b.type, note: b.note, items: b.items.map((it) => draftItem(it, rv)) },
        b.type === 'cardio' ? { log: { sugMin: b.minutes, min: b.minutes, done: false } } : {})),
    };
    ui.tab = 'today'; ui.flash = '';
  }

  function extraBlock(dr) {
    let b = dr.blocks.find((x) => x.type === 'extra');
    if (!b) { b = { title: 'Extra', type: 'extra', items: [] }; dr.blocks.push(b); }
    return b;
  }
  const itemAt = (el) => activeDraft().blocks[el.dataset.b].items[el.dataset.i];

  const actions = {
    tab: (el) => { ui.tab = el.dataset.tab; ui.editingId = null; ui.confirm = null; render(); window.scrollTo(0, 0); },
    'toggle-day': (el) => { ui.openDay = ui.openDay === el.dataset.key ? null : el.dataset.key; ui.swap = null; render(); },
    step: (el) => {
      const it = itemAt(el); const s = it.sets[el.dataset.s]; const f = el.dataset.f;
      const inc = f === 'weight' ? (profile().units === 'kg' ? 1 : 2.5) : (it.unit === 'sec' ? 5 : 1);
      const old = s[f]; const next = Math.max(0, (Number(old) || 0) + inc * Number(el.dataset.d));
      s[f] = next;
      // Later sets that are not done yet and still show the old value follow the change.
      it.sets.forEach((o, j) => { if (j > Number(el.dataset.s) && !o.done && String(o[f]) === String(old)) o[f] = next; });
      commit();
    },
    'set-done': (el) => {
      const it = itemAt(el); const s = it.sets[el.dataset.s]; s.done = !s.done;
      if (s.done && pref('autoRest')) startTimer('Rest', [{ label: 'Next: ' + nextAfter(activeDraft(), Number(el.dataset.b), Number(el.dataset.i)), sec: Number(it.rest) || 60 }], 'rest');
      commit();
    },
    'timer-guided': (el) => {
      const dr = activeDraft(); const bi = Number(el.dataset.b); const b = dr.blocks[bi];
      const segs = blockSegs(b, bi);
      if (!segs.length) { ui.flash = `${b.title}: everything is already ticked.`; return render(); }
      startTimer(b.type === 'warmup' ? 'Warm-up' : 'Cool-down', segs, 'guided'); render();
    },
    'timer-item': (el) => { const it = itemAt(el); startTimer(it.name, HT.doseSegments(it.name, it.dose, { b: Number(el.dataset.b), i: Number(el.dataset.i) }), 'item'); render(); },
    'timer-pause': () => { const v = timer.view(); if (!v) return; if (v.paused) { timer.resume(); keepAwake(true); } else timer.pause(); render(); },
    'timer-add': (el) => { timer.add(Number(el.dataset.sec)); lastCue = null; render(); },
    'timer-skip': () => { timer.skip(); tickTimer(); render(); },
    'timer-stop': () => { stopTimer(); render(); },
    'health-send': (el) => {
      const l = state.logs.find((x) => x.id === el.dataset.id); if (!l) return;
      l.healthSentAt = new Date().toISOString(); store.save(state); render();
      openUrl(HT.HEALTH.saveWorkoutUrl(l, profile()));
    },
    'health-weight': () => { ui.awaitWeight = true; ui.weightManual = false; ui.healthMsg = ''; render(); openUrl(HT.HEALTH.weightUrl()); },
    'health-cancel': () => { ui.awaitWeight = false; ui.weightManual = false; ui.healthMsg = ''; render(); },
    'health-paste': async () => {
      try { useHealthWeight(await navigator.clipboard.readText()); }
      catch (e) { ui.weightManual = true; ui.healthMsg = ''; render(); }
    },
    'next-week': (el) => {
      const note = root.querySelector && root.querySelector('#weeknote') ? root.querySelector('#weeknote').value : '';
      addNextWeek({ feeling: el.dataset.feel, note, early: !!ui.reviewEarly }); ui.tab = 'today'; commit(); window.scrollTo(0, 0);
    },
    'plan-ahead': () => { addNextWeek({ early: true }); commit(); },
    'review-early': () => { ui.reviewEarly = true; render(); window.scrollTo(0, 0); },
    'review-cancel': () => { ui.reviewEarly = false; render(); },

    'add-set': (el) => { const it = itemAt(el); it.sets.push(Object.assign({}, it.sets[it.sets.length - 1], { done: false })); commit(); },
    'remove-set': (el) => { const it = itemAt(el); if (it.sets.length > 1) it.sets.pop(); commit(); },
    'more-add': (el) => {
      const dr = activeDraft(); const items = dr.blocks.flatMap((b) => b.items);
      const extra = HT.extraItem(profile(), el.dataset.kind, { exclude: items.map((x) => x.id), patterns: items.map((x) => x.pattern).filter(Boolean) });
      if (!extra) { ui.flash = 'Nothing new to add of that kind with your equipment - use the form below to record your own.'; return render(); }
      if (el.dataset.kind === 'cardio') dr.blocks.push({ title: 'Extra cardio', type: 'cardio', extra: true, items: [draftItem(extra, review())], log: { sugMin: extra.minutes, min: extra.minutes, done: false } });
      else extraBlock(dr).items.push(draftItem(extra, review()));
      ui.flash = `Added: ${extra.name}.`; commit();
    },
    'extra-remove': (el) => {
      const dr = activeDraft(); const b = dr.blocks[el.dataset.b];
      b.items.splice(Number(el.dataset.i), 1);
      if ((b.type === 'extra' || b.extra) && !b.items.length) dr.blocks.splice(Number(el.dataset.b), 1);
      ui.flash = ''; commit();
    },
    week: (el) => { ui.week = Number(el.dataset.week); ui.swap = null; render(); },
    regen: () => { buildProgram(profile()); ui.tab = 'program'; commit(); },
    'next-block': () => { buildProgram(profile(), review()); ui.tab = 'program'; commit(); window.scrollTo(0, 0); },
    detail: (el) => { ui.detail = { id: el.dataset.id, step: null }; render(); },
    'detail-close': (el, ev) => { if (el.dataset.backdrop && ev.target !== el) return; ui.detail = null; render(); },
    walk: (el) => { const n = Number(el.dataset.step); ui.detail.step = n < 0 ? null : n; render(); },
    start: (el) => { ui.confirm = null; startWorkout(Number(el.dataset.week), Number(el.dataset.day)); commit(); window.scrollTo(0, 0); },
    'swap-open': (el) => { ui.swap = ui.swap === el.dataset.key ? null : el.dataset.key; ui.swapEq = null; ui.swapKeep = false; render(); },
    'swap-eq': (el) => { ui.swapEq = ui.swapEq === el.dataset.eq ? null : el.dataset.eq; render(); },
    'swap-pick': (el) => { const ex = EXERCISES.find((x) => x.id === el.dataset.ex); if (ex) applySwap(el.dataset, (it) => HT.swapItem(profile(), it, ex)); },
    'cardio-swap': (el) => swapCardio(Number(el.dataset.b), HT.MACHINE_NAMES[el.dataset.eq]),
    'cardio-step': (el) => { const log = activeDraft().blocks[el.dataset.b].log; log.min = Math.max(0, (Number(log.min) || 0) + Number(el.dataset.d)); commit(); },
    'cardio-done': (el) => { const log = activeDraft().blocks[el.dataset.b].log; log.done = !log.done; commit(); },
    'pf-preset': () => {
      const boxes = root.querySelectorAll ? root.querySelectorAll('input[name="equipment"]') : [];
      Array.prototype.forEach.call(boxes, (box) => { if (PF_KEYS.includes(box.value)) box.checked = true; });
    },
    finish: () => {
      const dr = activeDraft();
      // Minutes = plan, with cardio replaced by what was actually done, plus any extra work.
      const cardioBlocks = dr.blocks.filter((b) => b.log);
      const plannedCardio = cardioBlocks.filter((b) => !b.extra).reduce((a, b) => a + b.log.sugMin, 0);
      const doneCardio = cardioBlocks.filter((b) => b.log.done).reduce((a, b) => a + (Number(b.log.min) || 0), 0);
      const extraOther = dr.blocks.filter((b) => !b.log).flatMap((b) => b.items).filter((it) => it.extra).reduce((a, it) => a + (Number(it.minutes) || (it.sets ? it.sets.length * 2 : Number(it.setsDone) * 2 || 0)), 0);
      dr.blocks.forEach((b) => b.items.forEach((it) => { delete it.tip; }));
      state.logs.push(Object.assign({ id: uid(), date: today() }, dr, { finishedAt: nowMs(), minutes: Math.max(0, dr.minutes - plannedCardio + doneCardio + extraOther) }));
      delete state.drafts[state.activeId]; stopTimer(); ui.tab = 'today'; ui.week = null; ui.flash = ''; commit(); window.scrollTo(0, 0);
    },
    discard: () => { if (ui.confirm !== 'discard') { ui.confirm = 'discard'; return render(); } delete state.drafts[state.activeId]; stopTimer(); ui.confirm = null; ui.tab = 'today'; commit(); },
    'del-log': (el) => {
      const key = 'log-' + el.dataset.id;
      if (ui.confirm !== key) { ui.confirm = key; return render(); }
      state.logs = state.logs.filter((l) => l.id !== el.dataset.id); ui.confirm = null; commit();
    },
    'new-profile': () => { ui.editingId = 'new'; render(); },
    'edit-profile': (el) => { ui.editingId = el.dataset.id; render(); },
    'cancel-edit': () => { ui.editingId = null; if (!profile()) return; render(); },
    'del-profile': (el) => {
      const id = el.dataset.id; const key = 'profile-' + id;
      if (ui.confirm !== key) { ui.confirm = key; return render(); }
      state.profiles = state.profiles.filter((p) => p.id !== id);
      delete state.programs[id];
      state.logs = state.logs.filter((l) => l.profileId !== id);
      state.bodyweight = state.bodyweight.filter((b) => b.profileId !== id);
      if (state.drafts) delete state.drafts[id];
      if (state.activeId === id) state.activeId = state.profiles[0] ? state.profiles[0].id : null;
      ui.confirm = null; commit();
    },
    'auth-view': (el) => { auth.view = el.dataset.view; auth.err = ''; auth.msg = ''; render(); },
    'use-local': () => { localStorage.setItem(LOCAL_FLAG, '1'); auth.mode = 'local'; store.setScope(''); state = store.load(); render(); },
    'sign-in': () => { localStorage.removeItem(LOCAL_FLAG); auth.mode = 'out'; auth.view = 'signin'; render(); },
    'sign-out': async () => { await pushNow(); await cloud.signOut(); leaveAccount('You are signed out.'); },
    'import-local': () => { state = Object.assign(store.empty(), JSON.parse(JSON.stringify(store.peekLocal()))); auth.offerImport = false; ui.tab = 'today'; ui.editingId = null; commit(); },
    'import-skip': () => { auth.offerImport = false; render(); },
    export: () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
      a.download = `home-training-backup-${today()}.json`; a.click(); URL.revokeObjectURL(a.href);
    },
  };

  root.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-action]');
    if (el && /^(timer-|set-done)/.test(el.dataset.action || '')) ensureAudio(); // sound needs a tap to unlock on iPhone
    if (el && actions[el.dataset.action]) actions[el.dataset.action](el, ev);
  });

  root.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target; const fd = new FormData(form);
    if (form.dataset.form === 'auth') return submitAuth(fd);
    if (form.dataset.form === 'swap-name') {
      const name = String(fd.get('name') || '').trim();
      if (!name) return;
      if (fd.get('mode') === 'cardio') return swapCardio(Number(fd.get('b')), name);
      return applySwap({ mode: fd.get('mode'), w: fd.get('w'), b: fd.get('b'), i: fd.get('i'), d: fd.get('d'), bi: fd.get('bi'), ii: fd.get('ii') }, (it) => HT.namedItem(it, name));
    }
    if (form.dataset.form === 'profile') {
      const cm = Number(fd.get('heightCm')); const ft = Number(fd.get('heightFt')); const inch = Number(fd.get('heightIn'));
      const heightCm = cm > 0 ? cm : (ft > 0 || inch > 0) ? Math.round((ft * 30.48 + inch * 2.54) * 10) / 10 : null;
      const id = fd.get('id') || uid();
      const p = {
        id, name: String(fd.get('name')).trim() || 'Me', age: Number(fd.get('age')), weight: Number(fd.get('weight')), units: fd.get('units'),
        experience: fd.get('experience'), primaryGoal: fd.get('primaryGoal'),
        otherGoals: fd.getAll('otherGoals').filter((g) => g !== fd.get('primaryGoal')),
        daysPerWeek: Number(fd.get('daysPerWeek')), sessionMin: Number(fd.get('sessionMin')),
        heightCm: heightCm && heightCm >= 90 && heightCm <= 250 ? heightCm : null,
        equipment: fd.getAll('equipment'), limitations: fd.getAll('limitations'),
      };
      const i = state.profiles.findIndex((x) => x.id === id);
      if (i >= 0) state.profiles[i] = p; else {
        state.profiles.push(p);
        state.bodyweight.push({ profileId: id, date: today(), value: p.weight });
      }
      state.activeId = id; buildProgram(p);
      ui.editingId = null; ui.tab = 'today'; commit(); window.scrollTo(0, 0);
    }
    if (form.dataset.form === 'video') {
      const url = String(fd.get('url') || '').trim();
      state.videos = state.videos || {};
      if (!url) delete state.videos[fd.get('id')];
      else if (/^https:\/\//i.test(url)) state.videos[fd.get('id')] = url;
      commit();
    }
    if (form.dataset.form === 'health-weight-text') return useHealthWeight(fd.get('text'));
    if (form.dataset.form === 'activity') {
      state.logs.push({ id: uid(), kind: 'activity', profileId: state.activeId, programId: null, date: today(),
        name: String(fd.get('name')).trim(), minutes: Number(fd.get('minutes')) || 0, notes: String(fd.get('notes') || '').trim(), blocks: [] });
      commit();
    }
    if (form.dataset.form === 'extra-custom') {
      const n = (k) => Number(fd.get(k)) || 0;
      const parts = [];
      if (n('sets') || n('reps')) parts.push(`${n('sets') || 1} × ${n('reps') || '-'}`);
      if (n('weight')) parts.push(`@ ${n('weight')} ${profile().units}`);
      if (n('minutes')) parts.push(`${n('minutes')} min`);
      extraBlock(activeDraft()).items.push({ id: 'custom-' + uid(), custom: true, extra: true, done: true, name: String(fd.get('name')).trim(),
        dose: parts.join(' '), setsDone: n('sets'), reps: n('reps'), weight: n('weight'), minutes: n('minutes') });
      ui.flash = ''; commit();
    }
    if (form.dataset.form === 'bodyweight') {
      const p = profile(); const date = fd.get('date'); const value = Number(fd.get('value'));
      state.bodyweight = state.bodyweight.filter((b) => !(b.profileId === p.id && b.date === date));
      state.bodyweight.push({ profileId: p.id, date, value });
      p.weight = value; commit();
    }
  });

  // Workout inputs save without re-rendering so the keyboard / focus is not interrupted.
  function onInput(ev) {
    const el = ev.target; const dr = activeDraft();
    if (!el.dataset.input || !dr) return;
    if (el.dataset.input === 'set') {
      const { b, i, f } = el.dataset; const si = Number(el.dataset.s);
      const sets = dr.blocks[b].items[i].sets; const old = sets[si][f];
      sets[si][f] = el.value;
      // Later sets that are not done yet and still show the old value follow what was typed.
      sets.forEach((o, j) => {
        if (j <= si || o.done || String(o[f]) !== String(old)) return;
        o[f] = el.value;
        const other = root.querySelector(`input[data-input="set"][data-b="${b}"][data-i="${i}"][data-s="${j}"][data-f="${f}"]`);
        if (other) other.value = el.value;
      });
    }
    else if (el.dataset.input === 'item') dr.blocks[el.dataset.b].items[el.dataset.i].done = el.checked;
    else if (el.dataset.input === 'cardio') dr.blocks[el.dataset.b].log.min = el.value;
    else if (el.dataset.input === 'meta') dr[el.dataset.f] = el.value;
    store.save(state);
  }
  root.addEventListener('input', onInput);
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && ui.detail) { ui.detail = null; render(); } });

  root.addEventListener('change', (ev) => {
    const el = ev.target;
    if (el.dataset.change === 'swap-keep') { ui.swapKeep = el.checked; return; }
    if (el.dataset.change === 'pref') { state.prefs = Object.assign({}, state.prefs, { [el.dataset.pref]: el.checked }); store.save(state); return; }
    if (el.dataset.change === 'switch-profile') {
      state.activeId = el.value; ui.week = null; ui.swap = null; ui.editingId = null;
      if (ui.tab === 'profile') ui.tab = 'today';
      ui.openDay = null; ui.flash = '';
      commit();
    }
    if (el.dataset.change === 'import' && el.files[0]) {
      el.files[0].text().then((txt) => {
        const data = JSON.parse(txt);
        if (!Array.isArray(data.profiles)) throw new Error('Not a Home Training backup');
        state = Object.assign(store.empty(), data); ui.tab = 'today'; commit();
      }).catch((err) => { root.querySelector('main').insertAdjacentHTML('afterbegin', `<p class="notice">Import failed: ${h(err.message)}</p>`); });
    }
  });

  // ---------- start
  render();
  HT.tickTimer = tickTimer; // tests drive the timer with a fake clock
  if (typeof setInterval === 'function') setInterval(tickTimer, 250);
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && timer.running()) { keepAwake(true); tickTimer(); } });
  }
  if (cloud.enabled) {
    const w = typeof window !== 'undefined' ? window : null;
    const hash = typeof location !== 'undefined' ? location.hash : '';
    (async () => {
      if (/access_token=|error_description=/.test(hash)) { // came back from an email link
        try {
          const type = await cloud.consumeHash(hash);
          if (typeof history !== 'undefined' && history.replaceState) history.replaceState(null, '', location.pathname);
          if (type === 'recovery') { auth.mode = 'out'; auth.view = 'newpass'; return render(); }
          if (type) return await enterAccount();
        } catch (e) { auth.mode = 'out'; auth.err = e.message; return render(); }
      }
      if (auth.mode === 'in') { setSync('loading'); await pullNow(); }
    })();
    if (w && w.addEventListener) {
      w.addEventListener('focus', () => { if (auth.mode === 'in' && !dirty) pullNow(); });   // pick up changes made on another device
      w.addEventListener('pagehide', () => { if (dirty) pushNow(true); });                   // last save before the page closes
      w.addEventListener('online', () => { if (auth.mode !== 'in') return; if (dirty) pushNow(); else pullNow(); }); // back in signal: send what was saved offline
    }
  }
})();
