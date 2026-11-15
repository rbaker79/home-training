// A tiny in-memory stand-in for the Supabase endpoints the app uses (auth + one table), for tests.
function fakeSupabase(opts) {
  opts = opts || {};
  const users = {}; const rows = {}; const calls = []; let n = 0;
  const res = (status, body) => ({ ok: status < 300, status, text: async () => (body === undefined ? '' : JSON.stringify(body)) });
  const sessionFor = (u) => { u.token = 'tok-' + (++n); return { access_token: u.token, refresh_token: 'ref-' + u.id, expires_in: 3600, user: { id: u.id, email: u.email } }; };
  const byToken = (headers) => Object.values(users).find((u) => 'Bearer ' + u.token === headers.Authorization);

  async function fetch(url, init) {
    const u = new URL(url); const body = init.body ? JSON.parse(init.body) : null; const path = u.pathname;
    calls.push({ method: init.method, path: path + u.search, headers: init.headers, body });
    if (opts.offline && opts.offline()) throw new Error('network down');
    if (init.headers.apikey !== 'pk-test') return res(401, { message: 'Invalid API key' });

    if (path === '/auth/v1/signup') {
      if (users[body.email]) return res(422, { msg: 'User already registered' });
      const user = users[body.email] = { id: 'u' + (++n), email: body.email, password: body.password };
      return res(200, opts.confirmEmail ? { id: user.id, email: user.email } : sessionFor(user));
    }
    if (path === '/auth/v1/token' && u.searchParams.get('grant_type') === 'password') {
      const user = users[body.email];
      if (!user || user.password !== body.password) return res(400, { error_description: 'Invalid login credentials' });
      return res(200, sessionFor(user));
    }
    if (path === '/auth/v1/token' && u.searchParams.get('grant_type') === 'refresh_token') {
      const user = Object.values(users).find((x) => 'ref-' + x.id === body.refresh_token);
      return user ? res(200, sessionFor(user)) : res(400, { error_description: 'Invalid Refresh Token' });
    }
    if (path === '/auth/v1/recover') return res(200, {});
    const me = byToken(init.headers);
    if (!me) return res(401, { message: 'JWT expired' });
    if (path === '/auth/v1/logout') { me.token = null; return res(204); }
    if (path === '/auth/v1/user' && init.method === 'PUT') { me.password = body.password; return res(200, { id: me.id, email: me.email }); }
    if (path === '/auth/v1/user') return res(200, { id: me.id, email: me.email });
    if (path === '/rest/v1/app_state' && init.method === 'GET') {
      const want = (u.searchParams.get('user_id') || '').replace('eq.', '');
      return res(200, want === me.id && rows[me.id] ? [rows[me.id]] : []); // row level security: own row only
    }
    if (path === '/rest/v1/app_state' && init.method === 'POST') {
      if (body.user_id !== me.id) return res(403, { message: 'new row violates row-level security policy' });
      rows[me.id] = { data: body.data, updated_at: body.updated_at };
      return res(201);
    }
    return res(404, { message: 'not found' });
  }
  return { fetch, users, rows, calls };
}
module.exports = { fakeSupabase };
