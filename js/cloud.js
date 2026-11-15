/* Cloud accounts + storage on Supabase, using plain fetch (no library).
 *   Auth:  {url}/auth/v1/...   (email + password)
 *   Data:  {url}/rest/v1/app_state   one row per account: { user_id, data, updated_at }  (see supabase/schema.sql)
 * createCloud() takes fetch/storage as arguments so it can be tested in Node with fakes.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HT = Object.assign(root.HT || {}, factory());
})(typeof self !== 'undefined' ? self : this, function () {
  function createCloud(opts) {
    const url = String(opts.url || '').trim().replace(/\/+$/, '');
    const key = String(opts.key || '').trim();
    const fetchFn = opts.fetch; const storage = opts.storage; const now = opts.now || Date.now;
    const SKEY = 'homeTraining.session';
    const enabled = /^https:\/\//.test(url) && !!key;

    let session = null;
    if (enabled) { try { session = JSON.parse(storage.getItem(SKEY)); } catch (e) { session = null; } }
    function setSession(s) {
      session = s;
      if (s) storage.setItem(SKEY, JSON.stringify(s)); else storage.removeItem(SKEY);
    }
    const fromAuth = (j) => ({
      access_token: j.access_token, refresh_token: j.refresh_token,
      expires_at: now() + (Number(j.expires_in) || 3600) * 1000,
      user: { id: j.user.id, email: j.user.email },
    });

    async function call(path, o) {
      o = o || {};
      const headers = Object.assign({ apikey: key, 'Content-Type': 'application/json' }, o.headers);
      if (o.auth) headers.Authorization = 'Bearer ' + (o.token || await token());
      let res;
      try {
        res = await fetchFn(url + path, { method: o.method || 'GET', headers, body: o.body === undefined ? undefined : JSON.stringify(o.body), keepalive: !!o.keepalive });
      } catch (e) {
        const err = new Error('Could not reach the server. Check your connection.'); err.offline = true; throw err;
      }
      const text = await res.text();
      let json = null; try { json = text ? JSON.parse(text) : null; } catch (e) { json = null; }
      if (!res.ok) {
        const err = new Error((json && (json.msg || json.error_description || json.message || json.error)) || `Request failed (${res.status})`);
        err.status = res.status; throw err;
      }
      return json;
    }

    let refreshing = null;
    function refresh() {
      if (!refreshing) {
        refreshing = call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: session.refresh_token } })
          .then((j) => { setSession(fromAuth(j)); }, (e) => { if (!e.offline) setSession(null); throw e; })
          .finally(() => { refreshing = null; });
      }
      return refreshing;
    }
    async function token() {
      if (!session) throw new Error('Not signed in');
      if (session.expires_at - now() < 60000) await refresh();
      return session.access_token;
    }
    const redirectQuery = (to) => (to ? '?redirect_to=' + encodeURIComponent(to) : '');

    return {
      enabled,
      session: () => session,

      /** Returns { confirm: true } when the project requires the email to be confirmed first. */
      async signUp(email, password, redirectTo) {
        const j = await call('/auth/v1/signup' + redirectQuery(redirectTo), { method: 'POST', body: { email, password } });
        if (j && j.access_token) { setSession(fromAuth(j)); return { confirm: false }; }
        return { confirm: true };
      },
      async signIn(email, password) {
        setSession(fromAuth(await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } })));
      },
      async signOut() {
        try { if (session) await call('/auth/v1/logout', { method: 'POST', auth: true }); } catch (e) { /* sign out locally anyway */ }
        setSession(null);
      },
      recover: (email, redirectTo) => call('/auth/v1/recover' + redirectQuery(redirectTo), { method: 'POST', body: { email } }),
      updatePassword: (password) => call('/auth/v1/user', { method: 'PUT', auth: true, body: { password } }),

      /** Links in confirmation / password-reset emails come back as #access_token=...&type=... in the address. */
      async consumeHash(hash) {
        const p = new URLSearchParams(String(hash || '').replace(/^#/, ''));
        if (p.get('error_description')) throw new Error(p.get('error_description'));
        if (!p.get('access_token') || !p.get('refresh_token')) return null;
        const user = await call('/auth/v1/user', { auth: true, token: p.get('access_token') });
        setSession(fromAuth({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_in: p.get('expires_in'), user }));
        return p.get('type') || 'signin';
      },

      /** This account's saved data: { data, updated_at } or null if nothing is saved yet. */
      async pull() {
        const rows = await call(`/rest/v1/app_state?select=data,updated_at&user_id=eq.${encodeURIComponent(session.user.id)}`, { auth: true });
        return rows && rows[0] ? rows[0] : null;
      },
      push(data, updatedAt, keepalive) {
        return call('/rest/v1/app_state?on_conflict=user_id', {
          method: 'POST', auth: true, keepalive,
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: { user_id: session.user.id, data, updated_at: updatedAt },
        });
      },
    };
  }
  return { createCloud };
});
