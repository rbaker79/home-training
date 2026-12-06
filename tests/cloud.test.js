const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createCloud } = require('../js/cloud.js');
const { fakeSupabase } = require('./fake-supabase.js');

const memStorage = () => { const m = {}; return { m, getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } }; };
const make = (sb, extra) => createCloud(Object.assign({ url: 'https://proj.supabase.co/', key: 'pk-test', fetch: sb.fetch, storage: memStorage() }, extra));
const tick = (ms) => new Promise((r) => setTimeout(r, ms || 0));

test('disabled without settings', () => {
  assert.strictEqual(createCloud({ url: '', key: '', storage: memStorage() }).enabled, false);
});

test('sign up, save, sign in on another device, read back', async () => {
  const sb = fakeSupabase();
  const a = make(sb);
  assert.deepStrictEqual(await a.signUp('rob@example.com', 'password1'), { confirm: false });
  assert.strictEqual(await a.pull(), null);
  await a.push({ profiles: [{ name: 'Rob' }] }, '2030-01-01T00:00:00.000Z');
  const post = sb.calls[sb.calls.length - 1];
  assert.match(post.path, /on_conflict=user_id/);
  assert.match(post.headers.Prefer, /merge-duplicates/);
  assert.strictEqual(post.headers.apikey, 'pk-test');

  const b = make(sb); // second device, fresh storage
  await b.signIn('rob@example.com', 'password1');
  assert.deepStrictEqual((await b.pull()).data.profiles[0].name, 'Rob');
});

test('accounts cannot see each other and bad passwords are reported', async () => {
  const sb = fakeSupabase();
  const a = make(sb); await a.signUp('a@example.com', 'password1'); await a.push({ who: 'a' }, '2030-01-01T00:00:00Z');
  const b = make(sb); await b.signUp('b@example.com', 'password2');
  assert.strictEqual(await b.pull(), null);
  await assert.rejects(make(sb).signIn('a@example.com', 'wrong'), /Invalid login credentials/);
  await assert.rejects(make(sb).signUp('a@example.com', 'password1'), /already registered/);
});

test('email confirmation, session survives reload, expired token is refreshed, sign out clears it', async () => {
  const sb = fakeSupabase({ confirmEmail: true });
  let t = 1000;
  const storage = memStorage();
  const a = createCloud({ url: 'https://proj.supabase.co', key: 'pk-test', fetch: sb.fetch, storage, now: () => t });
  assert.deepStrictEqual(await a.signUp('c@example.com', 'password1'), { confirm: true });
  assert.strictEqual(a.session(), null);
  await a.signIn('c@example.com', 'password1');
  const reloaded = createCloud({ url: 'https://proj.supabase.co', key: 'pk-test', fetch: sb.fetch, storage, now: () => t });
  assert.strictEqual(reloaded.session().user.email, 'c@example.com');
  const before = reloaded.session().access_token;
  t += 3600 * 1000; // an hour later the token has expired
  await reloaded.pull();
  assert.notStrictEqual(reloaded.session().access_token, before);
  await reloaded.signOut();
  assert.strictEqual(reloaded.session(), null);
  assert.strictEqual(storage.getItem('homeTraining.session'), null);
});

test('email links: recovery hash signs in and allows a new password', async () => {
  const sb = fakeSupabase();
  const a = make(sb); await a.signUp('d@example.com', 'password1');
  const s = a.session();
  const b = make(sb);
  assert.strictEqual(await b.consumeHash(`#access_token=${s.access_token}&refresh_token=${s.refresh_token}&expires_in=3600&type=recovery`), 'recovery');
  await b.updatePassword('newpassword');
  await make(sb).signIn('d@example.com', 'newpassword');
  await assert.rejects(b.consumeHash('#error_description=Link+expired'), /Link expired/);
  assert.strictEqual(await b.consumeHash(''), null);
});

test('offline is reported as such and keeps the session', async () => {
  let down = false;
  const sb = fakeSupabase({ offline: () => down });
  const a = make(sb); await a.signUp('e@example.com', 'password1');
  down = true;
  await assert.rejects(a.pull(), (e) => e.offline === true);
  assert.ok(a.session());
});

// ---- the app with cloud saving switched on (fake DOM + fake Supabase)
function bootApp(sb, mem) {
  const listeners = {};
  const app = { innerHTML: '', addEventListener: (type, fn) => { listeners[type] = fn; }, querySelector: () => null };
  const sandbox = {
    console, Math, Date, JSON, String, Number, Array, Object, Set, URL, Blob, setTimeout, clearTimeout, URLSearchParams, Promise,
    fetch: sb.fetch, addEventListener() {},
    document: { getElementById: () => app, createElement: () => ({ click() {} }), addEventListener() {} },
    localStorage: { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } },
    scrollTo() {},
    FormData: class { constructor(form) { this.d = form.data; } get(k) { const v = this.d[k]; return Array.isArray(v) ? v[0] : v == null ? null : v; } getAll(k) { const v = this.d[k]; return v == null ? [] : [].concat(v); } },
  };
  sandbox.window = sandbox; sandbox.self = sandbox;
  vm.createContext(sandbox);
  for (const f of ['exercises', 'howto', 'timer', 'generator', 'config', 'cloud', 'storage', 'health', 'app']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8'), sandbox, { filename: f + '.js' });
    if (f === 'config') Object.assign(sandbox.HT.CONFIG, { supabaseUrl: 'https://proj.supabase.co', supabaseKey: 'pk-test', syncDelayMs: 0 });
  }
  const click = (data) => { const el = { dataset: data }; return listeners.click({ target: Object.assign(el, { closest: () => el }) }); };
  const submit = (kind, data) => listeners.submit({ preventDefault() {}, target: { dataset: { form: kind }, data } });
  return { app, click, submit, mem };
}
const profile = (name) => ({ id: '', name, age: '50', weight: '180', units: 'lb', experience: 'beginner', primaryGoal: 'mobility', otherGoals: [], daysPerWeek: '3', sessionMin: '45', equipment: ['dumbbells'], limitations: [] });

test('app: two people, two accounts, data follows each account across devices', async () => {
  const sb = fakeSupabase();

  // Device 1: Rob creates an account and a profile
  const d1 = bootApp(sb, {});
  assert.match(d1.app.innerHTML, /Sign in/);
  d1.click({ action: 'auth-view', view: 'signup' });
  d1.submit('auth', { email: 'rob@example.com', password: 'password1' });
  await tick(20);
  assert.match(d1.app.innerHTML, /New profile/);
  d1.submit('profile', profile('Rob'));
  await tick(20);
  const robId = sb.users['rob@example.com'].id;
  assert.strictEqual(sb.rows[robId].data.profiles[0].name, 'Rob');

  // Same device: Rob signs out, the second person creates their own account and sees none of Rob's data
  d1.click({ action: 'tab', tab: 'profile' });
  await d1.click({ action: 'sign-out' });
  await tick(20);
  assert.match(d1.app.innerHTML, /You are signed out/);
  d1.click({ action: 'auth-view', view: 'signup' });
  d1.submit('auth', { email: 'sam@example.com', password: 'password2' });
  await tick(20);
  assert.match(d1.app.innerHTML, /New profile/);
  assert.doesNotMatch(d1.app.innerHTML, /Rob/);
  d1.submit('profile', profile('Sam'));
  await tick(20);
  assert.strictEqual(sb.rows[sb.users['sam@example.com'].id].data.profiles[0].name, 'Sam');
  assert.strictEqual(sb.rows[robId].data.profiles.length, 1);

  // Device 2 (a phone): Rob signs in and his program is there
  const d2 = bootApp(sb, {});
  d2.submit('auth', { email: 'rob@example.com', password: 'password1' });
  await tick(20);
  assert.match(d2.app.innerHTML, /Start workout/);
  d2.click({ action: 'tab', tab: 'program' });
  assert.match(d2.app.innerHTML, /Rob's program/);

  // Wrong password shows the reason
  const d3 = bootApp(sb, {});
  d3.submit('auth', { email: 'rob@example.com', password: 'nope-nope' });
  await tick(20);
  assert.match(d3.app.innerHTML, /Invalid login credentials/);
});

test('app: data saved on the device before signing up can be copied into the account', async () => {
  const sb = fakeSupabase();
  const before = bootApp(sb, { 'homeTraining.localOnly': '1' }); // used without an account first
  before.submit('profile', profile('Rob'));
  const mem = before.mem;
  assert.ok(mem['homeTraining.v1']);

  delete mem['homeTraining.localOnly'];
  const d = bootApp(sb, mem);
  d.click({ action: 'auth-view', view: 'signup' });
  d.submit('auth', { email: 'rob@example.com', password: 'password1' });
  await tick(20);
  assert.match(d.app.innerHTML, /Bring your existing data into this account/);
  d.click({ action: 'import-local' });
  await tick(20);
  assert.strictEqual(sb.rows[sb.users['rob@example.com'].id].data.profiles[0].name, 'Rob');
  assert.match(d.app.innerHTML, /Start workout/);
});
