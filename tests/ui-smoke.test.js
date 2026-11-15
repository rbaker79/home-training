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
  const files = ['exercises', 'howto', 'generator', 'config', 'cloud', 'storage', 'app'];
  for (const f of files) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8'), sandbox, { filename: f + '.js' });
    if (f === 'config') Object.assign(sandbox.HT.CONFIG, { supabaseUrl: '', supabaseKey: '' }, opts.config); // device-only unless a test asks for cloud
  }
  const click = (data) => { const el = { dataset: data }; listeners.click({ target: Object.assign(el, { closest: () => el }) }); };
  const submit = (kind, data) => listeners.submit({ preventDefault() {}, target: { dataset: { form: kind }, data } });
  const state = () => JSON.parse(mem['homeTraining.v1']);
  return { app, listeners, click, submit, state, mem };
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
  assert.match(t.app.innerHTML, /Replace with|No alternatives/);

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
  const extra = blocks[blocks.length - 1];
  assert.strictEqual(extra.type, 'extra');
  assert.strictEqual(extra.items.length, 5);
  assert.match(t.app.innerHTML, /Bicep curls/);
  t.click({ action: 'extra-remove', b: String(blocks.length - 1), i: '3' });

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
