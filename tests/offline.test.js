// Home Screen + offline support: every file the app loads is cached, icons exist at the right sizes,
// and the service worker serves fresh files online and saved ones offline.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

function loadSw(fakes) {
  const listeners = {};
  const sandbox = Object.assign({
    URL, Request: class { constructor(u, o) { this.url = new URL(u, 'https://x.test/app/').href; this.opts = o; } }, Promise, setTimeout, console,
    self: { location: new URL('https://x.test/app/sw.js'), addEventListener: (t, fn) => { listeners[t] = fn; }, skipWaiting() {}, clients: { claim() {} } },
  }, fakes);
  sandbox.self.addEventListener = (t, fn) => { listeners[t] = fn; };
  vm.createContext(sandbox);
  vm.runInContext(read('sw.js') + '\nthis.SHELL = SHELL; this.NETWORK_WAIT_MS = NETWORK_WAIT_MS;', sandbox);
  return { listeners, SHELL: sandbox.SHELL };
}
const { SHELL } = loadSw({ caches: {}, fetch() {} });

test('every file index.html loads is in the offline list, and every listed file exists', () => {
  const html = read('index.html');
  const refs = [...html.matchAll(/(?:src|href)="([^"#:]+)"/g)].map((m) => m[1]);
  assert.ok(refs.length > 10);
  refs.forEach((r) => assert.ok(SHELL.includes(r), `${r} is loaded by index.html but not cached in sw.js`));
  fs.readdirSync(path.join(ROOT, 'js')).forEach((f) => assert.ok(SHELL.includes('js/' + f), `js/${f} missing from sw.js`));
  SHELL.filter((f) => f !== './').forEach((f) => assert.ok(fs.existsSync(path.join(ROOT, f)), `${f} does not exist`));
});

test('manifest and icons', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.strictEqual(m.display, 'standalone');
  assert.strictEqual(m.start_url, './');
  const pngSize = (f) => { const b = fs.readFileSync(path.join(ROOT, f)); assert.strictEqual(b.toString('ascii', 1, 4), 'PNG'); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
  m.icons.forEach((i) => assert.deepStrictEqual(pngSize(i.src).join('x'), i.sizes));
  assert.deepStrictEqual(pngSize('icons/apple-touch-icon.png'), [180, 180]);
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
});

function fakeCaches() {
  const stores = {};
  const k = (r) => (typeof r === 'string' ? new URL(r, 'https://x.test/app/').href : r.url);
  const open = async (name) => {
    const m = stores[name] || (stores[name] = new Map());
    return {
      addAll: async (reqs) => reqs.forEach((r) => m.set(k(r), { body: 'cached ' + k(r) })),
      put: async (r, res) => { m.set(k(r), res); },
      match: async (r) => m.get(k(r)),
    };
  };
  return { stores, api: { open, keys: async () => Object.keys(stores), delete: async (n) => delete stores[n] } };
}
function respond(listeners, req) {
  let p; listeners.fetch({ request: req, respondWith: (x) => { p = x; } });
  return p;
}

test('online: fresh files are served and saved; offline: the saved copy is served', async () => {
  const c = fakeCaches();
  let online = true; let served = 0;
  const fetch = async (req) => { if (!online) throw new Error('offline'); served++; return { ok: true, body: 'fresh ' + served, clone() { return this; } }; };
  const { listeners } = loadSw({ caches: c.api, fetch });
  let installed; listeners.install({ waitUntil: (p) => { installed = p; } }); await installed;
  const cache = c.stores['home-training-v1'];
  assert.ok(cache.size >= SHELL.length - 1);

  const page = { url: 'https://x.test/app/', method: 'GET', mode: 'navigate' };
  assert.strictEqual((await respond(listeners, page)).body, 'fresh 1');
  online = false;
  assert.strictEqual((await respond(listeners, page)).body, 'fresh 1', 'offline: last saved page');
  const css = { url: 'https://x.test/app/css/styles.css', method: 'GET', mode: 'no-cors' };
  assert.match((await respond(listeners, css)).body, /cached .*styles\.css/);

  const supabase = { url: 'https://proj.supabase.co/rest/v1/app_state', method: 'GET' };
  assert.strictEqual(respond(listeners, supabase), undefined, 'cloud requests are not intercepted');
  assert.strictEqual(respond(listeners, { url: 'https://x.test/app/', method: 'POST' }), undefined);
});

test('old caches are removed when a new version activates', async () => {
  const c = fakeCaches();
  await c.api.open('home-training-v0'); await c.api.open('something-else');
  const { listeners } = loadSw({ caches: c.api, fetch: async () => ({}) });
  let done; listeners.activate({ waitUntil: (p) => { done = p; } }); await done;
  assert.deepStrictEqual(Object.keys(c.stores).sort(), ['something-else']);
});
