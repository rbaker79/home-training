// Smoke test for the UI code using a minimal fake DOM (no browser needed).
// It walks the main flow: create profile -> program -> start workout -> log -> finish -> progress.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function boot(opts) {
  opts = opts || {};
  const listeners = {};
  const mem = {};
  const app = {
    innerHTML: '',
    addEventListener: (type, fn) => { listeners[type] = fn; },
    querySelector: () => null,
    querySelectorAll: () => opts.boxes || [],
  };
  if (opts.mem) Object.assign(mem, opts.mem);
  const sandbox = {
    console, Math, Date, JSON, String, Number, Array, Object, Set, URL, Blob,
    document: { getElementById: () => app, createElement: () => ({ click() {} }), addEventListener() {} },
    localStorage: { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } },
    setTimeout, clearTimeout, URLSearchParams, Promise, fetch: opts.fetch, addEventListener() {},
    scrollTo() {},
    FormData: class { constructor(form) { this.d = form.data; } get(k) { const v = this.d[k]; return Array.isArray(v) ? v[0] : v == null ? null : v; } getAll(k) { const v = this.d[k]; return v == null ? [] : [].concat(v); } },
  };
  sandbox.window = sandbox; sandbox.self = sandbox;
  vm.createContext(sandbox);
  const files = ['exercises', 'howto', 'timer', 'generator', 'config', 'cloud', 'storage', 'health', 'app'];
  for (const f of files) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8'), sandbox, { filename: f + '.js' });
    if (f === 'config') Object.assign(sandbox.HT.CONFIG, { supabaseUrl: '', supabaseKey: '' }, opts.config); // device-only unless a test asks for cloud
  }
  const click = (data) => { const el = { dataset: data }; listeners.click({ target: Object.assign(el, { closest: () => el }) }); };
  const submit = (kind, data) => listeners.submit({ preventDefault() {}, target: { dataset: { form: kind }, data } });
  const state = () => JSON.parse(mem['homeTraining.v1']);
  const tick = () => sandbox.HT.tickTimer();
  return { app, listeners, click, submit, state, mem, tick };
}

const profileData = (name, extra) => Object.assign({
  id: '', name, age: '52', weight: '190', units: 'lb', experience: 'beginner', primaryGoal: 'fatLoss',
  otherGoals: ['strength'], daysPerWeek: '3', sessionMin: '50',
  equipment: ['dumbbells', 'bands', 'bench', 'pullupBar', 'bike'], limitations: ['knees'],
}, extra);

test('full flow renders without errors', () => {
  const t = boot();
  assert.match(t.app.innerHTML, /New profile/);

  t.submit('profile', profileData('Rob'));
  t.submit('profile', profileData('Sam', { primaryGoal: 'strength', experience: 'intermediate', limitations: [], age: '38' }));
  assert.strictEqual(t.state().profiles.length, 2);

  // Today shows only the next session
  assert.match(t.app.innerHTML, /Today · Week 1 · Day 1 of 3/);
  assert.match(t.app.innerHTML, /Start workout/);
  assert.doesNotMatch(t.app.innerHTML, /Full body B/);

  // Week view: days collapsed until opened, swap works
  t.click({ action: 'tab', tab: 'program' });
  assert.match(t.app.innerHTML, /Sam's program/);
  assert.match(t.app.innerHTML, /Full body B/);
  t.click({ action: 'toggle-day', key: '0-0' });
  t.click({ action: 'swap-open', key: '0-0-1-0' });
  assert.match(t.app.innerHTML, /Use a different piece of equipment/);
  t.click({ action: 'swap-open', key: '0-0-1-0' });

  // Workout: suggestions pre-filled, adjust, tick, add more
  t.click({ action: 'start', week: '0', day: '0' });
  assert.match(t.app.innerHTML, /Save workout/);
  const lift = () => t.state().drafts[t.state().activeId].blocks[1].items[0];
  const sugReps = lift().sets[0].sugReps;
  assert.ok(sugReps > 0, 'reps suggestion pre-filled');
  t.listeners.input({ target: { dataset: { input: 'set', b: '1', i: '0', s: '0', f: 'weight' }, type: 'number', value: '25' } });
  t.click({ action: 'step', b: '1', i: '0', s: '0', f: 'weight', d: '1' });
  assert.strictEqual(Number(lift().sets[0].weight), 27.5);
  t.click({ action: 'step', b: '1', i: '0', s: '0', f: 'reps', d: '1' });
  assert.strictEqual(lift().sets[1].reps, sugReps + 1, 'later undone sets follow the change');
  t.click({ action: 'set-done', b: '1', i: '0', s: '0' });
  t.click({ action: 'add-set', b: '1', i: '0' });
  const nSets = lift().sets.length;
  t.click({ action: 'remove-set', b: '1', i: '0' });
  assert.strictEqual(lift().sets.length, nSets - 1);
  assert.match(t.app.innerHTML, /1 of \d+ sets ticked/);

  for (const kind of ['strength', 'core', 'cardio', 'mobility']) t.click({ action: 'more-add', kind });
  t.submit('extra-custom', { name: 'Bicep curls', sets: '3', reps: '12', weight: '15', minutes: '' });
  const blocks = t.state().drafts[t.state().activeId].blocks;
  const ei = blocks.findIndex((b) => b.type === 'extra');
  const extra = blocks[ei];
  assert.strictEqual(extra.items.length, 4); // strength, core, stretch, curls
  assert.ok(blocks.some((b) => b.type === 'cardio' && b.extra && b.log), 'extra cardio gets its own block with a minutes log');
  assert.match(t.app.innerHTML, /Bicep curls/);
  t.click({ action: 'extra-remove', b: String(ei), i: '2' });

  // The other profile is not affected by Sam's open workout
  t.listeners.change({ target: { dataset: { change: 'switch-profile' }, value: t.state().profiles[0].id } });
  assert.match(t.app.innerHTML, /Start workout/);
  t.listeners.change({ target: { dataset: { change: 'switch-profile' }, value: t.state().profiles[1].id } });
  assert.match(t.app.innerHTML, /Save workout/);

  t.click({ action: 'finish' });
  let st = t.state();
  assert.strictEqual(st.logs.length, 1);
  assert.deepStrictEqual(st.drafts, {});
  const logged = st.logs[0].blocks[1].items[0].sets[0];
  assert.strictEqual(logged.sugReps, sugReps);          // what was suggested
  assert.strictEqual(logged.reps, sugReps + 1);          // what was done
  assert.strictEqual(Number(logged.weight), 27.5);
  assert.match(t.app.innerHTML, /Done for today/);
  assert.match(t.app.innerHTML, /Next up · Week 1 · Day 2 of 3/);

  // Other activity outside a workout
  t.submit('activity', { name: 'Evening walk', minutes: '30', notes: '' });
  st = t.state();
  assert.strictEqual(st.logs.length, 2);

  t.click({ action: 'tab', tab: 'progress' });
  assert.match(t.app.innerHTML, /workouts logged/);
  assert.match(t.app.innerHTML, /Suggested vs\. done/);
  assert.match(t.app.innerHTML, /Evening walk/);
  assert.match(t.app.innerHTML, /other activity/);

  // how-to pop-out, walkthrough and saved video link
  t.click({ action: 'detail', id: 'glute-bridge' });
  assert.match(t.app.innerHTML, /Works:<\/strong> Glutes/);
  assert.match(t.app.innerHTML, /youtube\.com\/results/);
  t.click({ action: 'walk', step: '0' });
  assert.match(t.app.innerHTML, /Step 1 of 5/);
  t.click({ action: 'walk', step: '-1' });
  t.submit('video', { id: 'glute-bridge', url: 'https://example.com/v' });
  assert.match(t.app.innerHTML, /Watch my video/);
  t.submit('video', { id: 'glute-bridge', url: 'javascript:alert(1)' });
  assert.strictEqual(t.state().videos['glute-bridge'], 'https://example.com/v');
  t.click({ action: 'detail-close' });
  assert.doesNotMatch(t.app.innerHTML, /class="overlay"/);

  // updates from the log, then next block built from history
  t.click({ action: 'tab', tab: 'program' });
  assert.match(t.app.innerHTML, /Updates from your log/);
  assert.match(t.app.innerHTML, /1 of 3 planned sessions/);
  t.click({ action: 'next-block' });
  assert.match(t.app.innerHTML, /Sam's program/);

  t.submit('bodyweight', { date: '2030-01-01', value: '188' });
  t.click({ action: 'tab', tab: 'profile' });
  assert.match(t.app.innerHTML, /Export data/);
});

test('height, Planet Fitness, swaps and cardio logging', () => {
  const boxes = ['dumbbells', 'pullupBar', 'legPress', 'latPulldown', 'treadmill'].map((value) => ({ value, checked: false }));
  const t = boot({ boxes });
  t.click({ action: 'pf-preset' });
  assert.deepStrictEqual(boxes.filter((b) => b.checked).map((b) => b.value), ['dumbbells', 'legPress', 'latPulldown', 'treadmill']); // no pull-up bar

  const pf = ['dumbbells', 'kettlebells', 'bench', 'bike', 'treadmill', 'elliptical', 'legPress', 'chestPress', 'latPulldown', 'seatedRow', 'shoulderPress', 'legCurl', 'cable'];
  t.submit('profile', profileData('Rob', { heightFt: '5', heightIn: '10', heightCm: '', equipment: pf, limitations: [], primaryGoal: 'strength' }));
  const p = t.state().profiles[0];
  assert.strictEqual(p.heightCm, 177.8);
  t.click({ action: 'tab', tab: 'program' });
  assert.match(t.app.innerHTML, /5&#39; 10&quot;/);
  assert.doesNotMatch(t.app.innerHTML, /Add your height/);

  // Workout: swap a lift for a piece of equipment, keep it for the block
  t.click({ action: 'start', week: '0', day: '0' });
  const draft = () => t.state().drafts[p.id];
  const before = draft().blocks[1].items[0];
  t.click({ action: 'swap-open', key: 'w-1-0' });
  assert.match(t.app.innerHTML, /Or name it yourself/);
  t.click({ action: 'swap-eq', eq: 'smith' });
  assert.match(t.app.innerHTML, /Smith machine/);
  t.listeners.change({ target: { dataset: { change: 'swap-keep' }, checked: true } });
  const smith = before.pattern === 'squat' ? 'smith-squat' : before.pattern === 'lunge' ? 'smith-split-squat' : null;
  const target = smith || 'leg-press';
  t.click({ action: 'swap-pick', mode: 'workout', b: '1', i: '0', ex: target });
  const after = draft().blocks[1].items[0];
  assert.strictEqual(after.id, target);
  assert.strictEqual(after.swappedFrom, before.id);
  assert.strictEqual(after.sets.length, before.sets.length);
  const planIds = t.state().programs[p.id].weeks.map((w) => w.days[0].blocks[1].items.map((x) => x.id));
  planIds.forEach((ids) => { assert.ok(ids.includes(target)); assert.ok(!ids.includes(before.id)); });

  // Swap the second lift for something typed in (today only)
  const second = draft().blocks[1].items[1];
  t.submit('swap-name', { name: 'Hack squat', mode: 'workout', b: '1', i: '1' });
  assert.strictEqual(draft().blocks[1].items[1].name, 'Hack squat');
  assert.strictEqual(draft().blocks[1].items[1].id, 'named-hack-squat');
  assert.ok(t.state().programs[p.id].weeks[0].days[0].blocks[1].items.some((x) => x.id === second.id), 'plan unchanged when not kept');

  // Cardio: did 3 minutes less than planned, on a different machine
  const ci = draft().blocks.findIndex((b) => b.type === 'cardio');
  assert.ok(ci > 0);
  const planned = draft().blocks[ci].log.sugMin;
  assert.match(t.app.innerHTML, new RegExp('Planned: ' + planned + ' min'));
  t.click({ action: 'swap-open', key: 'c-' + ci });
  t.click({ action: 'cardio-swap', b: String(ci), eq: 'rower' });
  assert.match(draft().blocks[ci].items[0].name, /^Rowing machine/);
  for (let k = 0; k < 3; k++) t.click({ action: 'cardio-step', b: String(ci), d: '-1' });
  t.click({ action: 'cardio-done', b: String(ci) });
  assert.match(t.app.innerHTML, /3 min less than planned/);
  t.click({ action: 'more-add', kind: 'cardio' });
  const extra = draft().blocks[draft().blocks.length - 1];
  assert.ok(extra.extra && extra.log);
  t.click({ action: 'cardio-done', b: String(draft().blocks.length - 1) });

  t.click({ action: 'finish' });
  const log = t.state().logs[0];
  const cb = log.blocks[ci];
  assert.deepStrictEqual([cb.log.sugMin, cb.log.min, cb.log.done], [planned, planned - 3, true]);
  assert.strictEqual(log.minutes, log.blocks.reduce((a, b) => a, Number(p.sessionMin)) - 3 + extra.log.sugMin);
  t.click({ action: 'tab', tab: 'progress' });
  assert.match(t.app.innerHTML, new RegExp('did ' + (planned - 3) + ' of ' + planned + ' min'));
  assert.match(t.app.innerHTML, /\(for /);
});

test('existing 4-week programs keep weeks in progress and drop untouched future weeks', () => {
  const G = require('../js/generator.js');
  const p = { id: 'p1', name: 'Rob', age: 50, weight: 190, units: 'lb', experience: 'beginner', primaryGoal: 'mobility', otherGoals: [], daysPerWeek: 3, sessionMin: 45, equipment: ['dumbbells'], limitations: [] };
  const prog = G.generateProgram(p, { seed: 3, weeks: 4 });
  delete prog.weekly; delete prog.blockWeeks; // as saved by the earlier version
  const log = (w, d) => ({ id: 'l' + w + d, profileId: 'p1', programId: prog.id, date: '2030-01-0' + (d + 1), week: w, day: d, name: 'x', minutes: 45, blocks: [] });
  const old = { profiles: [p], activeId: 'p1', programs: { p1: prog }, logs: [log(0, 0), log(0, 1), log(0, 2), log(1, 0)], bodyweight: [], drafts: {} };
  const week2Before = JSON.stringify(prog.weeks[1]);
  const t = boot({ mem: { 'homeTraining.v1': JSON.stringify(old) } });
  const after = t.state().programs.p1;
  assert.strictEqual(after.weeks.length, 2, 'weeks 1-2 have logs and stay; 3-4 were untouched and go');
  assert.strictEqual(JSON.stringify(after.weeks[1]), week2Before, 'the week in progress is not changed');
  assert.ok(after.weekly);
  t.click({ action: 'tab', tab: 'program' });
  assert.match(t.app.innerHTML, /Not planned yet/);
});

test('one week at a time: check-in builds the next week, or plan ahead on request', () => {
  const t = boot();
  t.submit('profile', profileData('Rob', { primaryGoal: 'strength', limitations: [] }));
  const pid = t.state().activeId; const prog = () => t.state().programs[pid];
  assert.strictEqual(prog().weeks.length, 1);

  // Week view: future weeks are placeholders; planning ahead is optional
  t.click({ action: 'tab', tab: 'program' });
  t.click({ action: 'week', week: '2' });
  assert.match(t.app.innerHTML, /Week 3 isn't planned yet/);
  assert.match(t.app.innerHTML, /Plan week 2 first/);
  t.click({ action: 'week', week: '1' });
  assert.match(t.app.innerHTML, /Plan week 2 now instead/);

  // Log all of week 1, then the check-in appears instead of week 2
  t.click({ action: 'tab', tab: 'today' });
  for (let d = 0; d < 3; d++) { t.click({ action: 'start', week: '0', day: String(d) }); t.click({ action: 'finish' }); }
  assert.match(t.app.innerHTML, /How did week 1 feel\?/);
  assert.match(t.app.innerHTML, /3 of 3 sessions logged/);
  t.click({ action: 'next-week', feel: 'hard' });
  assert.strictEqual(prog().weeks.length, 2);
  assert.strictEqual(prog().weeks[1].feedback.feeling, 'hard');
  assert.match(t.app.innerHTML, /(Today|Next up) · Week 2 · Day 1 of 3/);
  t.click({ action: 'tab', tab: 'program' });
  assert.match(t.app.innerHTML, /it felt too hard/);
  assert.match(t.app.innerHTML, /What changed for week 2/);

  // Plan ahead on request
  t.click({ action: 'week', week: '2' });
  t.click({ action: 'plan-ahead' });
  assert.strictEqual(prog().weeks.length, 3);
  assert.strictEqual(prog().weeks[2].feedback.early, true);
});

test('timers: rest after each set, guided warm-up ticks items off, settings respected', () => {
  let clock = 1e12;
  const t = boot({ config: { now: () => clock } });
  t.submit('profile', profileData('Rob', { primaryGoal: 'strength', limitations: [] }));
  const pid = t.state().activeId;
  const draft = () => t.state().drafts[pid];
  t.click({ action: 'start', week: '0', day: '0' });
  assert.match(t.app.innerHTML, /Guide me · \d+ min/);
  assert.match(t.app.innerHTML, /data-action="timer-item"/);

  // Rest timer starts when a set is ticked, with the exercise's rest time
  const si = draft().blocks.findIndex((b) => b.type === 'strength');
  const lift = draft().blocks[si].items[0];
  t.click({ action: 'set-done', b: String(si), i: '0', s: '0' });
  assert.match(t.app.innerHTML, /class="timerbar rest/);
  const mm = `${Math.floor(lift.rest / 60)}:${String(lift.rest % 60).padStart(2, '0')}`;
  assert.ok(t.app.innerHTML.includes(`id="tb-time">${mm}<`), 'shows ' + mm);
  assert.match(t.app.innerHTML, new RegExp('Next: ' + lift.name.replace(/[()]/g, '.') + ' - set 2 of'));
  t.click({ action: 'timer-add', sec: '15' });
  t.click({ action: 'timer-pause' });
  assert.match(t.app.innerHTML, /Resume/);
  t.click({ action: 'timer-stop' });
  assert.doesNotMatch(t.app.innerHTML, /class="timerbar/);

  // Turn the auto rest timer off
  t.listeners.change({ target: { dataset: { change: 'pref', pref: 'autoRest' }, checked: false } });
  t.click({ action: 'set-done', b: String(si), i: '0', s: '1' });
  assert.doesNotMatch(t.app.innerHTML, /class="timerbar/);
  assert.strictEqual(t.state().prefs.autoRest, false);

  // Guided warm-up: each step ticks its item when it ends
  const wi = draft().blocks.findIndex((b) => b.type === 'warmup');
  const n = draft().blocks[wi].items.length;
  t.click({ action: 'timer-guided', b: String(wi) });
  assert.match(t.app.innerHTML, /Warm-up · 1 of/);
  clock += 125 * 1000; t.tick(); // first step is 2 min
  assert.strictEqual(draft().blocks[wi].items[0].done, true);
  assert.match(t.app.innerHTML, /Warm-up · 2 of/);
  clock += 60 * 60 * 1000; t.tick(); // phone locked for an hour
  assert.ok(draft().blocks[wi].items.every((it) => it.done), 'all ' + n + ' warm-up items ticked');
  assert.match(t.app.innerHTML, /Warm-up done/);

  // The timer survives the app being closed and reopened
  t.click({ action: 'timer-item', b: String(wi), i: '0' });
  const t2 = boot({ mem: t.mem, config: { now: () => clock } });
  assert.match(t2.app.innerHTML, /class="timerbar item/);
  t2.click({ action: 'finish' });
  assert.doesNotMatch(t2.app.innerHTML, /class="timerbar/);
});

test('Apple Health: off until switched on, then save workouts and bring in weight', () => {
  let clock = new Date(2030, 0, 1, 9, 0).getTime();
  const t = boot({ config: { now: () => clock } });
  t.submit('profile', profileData('Rob'));
  t.click({ action: 'start', week: '0', day: '0' });
  clock += 47 * 60000;
  t.click({ action: 'finish' });
  assert.doesNotMatch(t.app.innerHTML, /Save to Apple Health/, 'hidden until set up');

  t.click({ action: 'tab', tab: 'profile' });
  assert.match(t.app.innerHTML, /Training to Health/);
  t.listeners.change({ target: { dataset: { change: 'pref', pref: 'health' }, checked: true } });
  t.click({ action: 'tab', tab: 'today' });
  assert.match(t.app.innerHTML, /Save to Apple Health/);
  const log = t.state().logs[0];
  assert.strictEqual(log.finishedAt - log.startedAt, 47 * 60000);
  t.click({ action: 'health-send', id: log.id });
  assert.ok(t.state().logs[0].healthSentAt);
  assert.match(t.app.innerHTML, /Saved to Health/);

  t.click({ action: 'tab', tab: 'progress' });
  t.click({ action: 'health-weight' });
  assert.match(t.app.innerHTML, /Paste weight from Health/);
  t.click({ action: 'health-paste' }); // no clipboard access here -> paste box
  return new Promise((r) => setTimeout(r, 0)).then(() => {
    assert.match(t.app.innerHTML, /Long-press here and Paste/);
    t.submit('health-weight-text', { text: '91 kg' });
    const bw = t.state().bodyweight.filter((b) => b.source === 'health');
    assert.strictEqual(bw.length, 1);
    assert.strictEqual(bw[0].value, 200.6);
    assert.strictEqual(t.state().profiles[0].weight, 200.6);
    assert.doesNotMatch(t.app.innerHTML, /Paste weight from Health/);
  });
});
