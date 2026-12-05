/* Persistence on this device (browser localStorage). When someone is signed in, their data lives under
 * its own key so two accounts on one computer never mix; cloud saving is layered on top in app.js.
 * State shape:
 *   { profiles: [], activeId, programs: { [profileId]: program }, logs: [], bodyweight: [],
 *     drafts: { [profileId]: workoutInProgress }, videos: { [exerciseId]: url }, prefs: { autoRest, sound }, updatedAt }
 *   A logged set keeps both the suggestion and what was done: { sugWeight, sugReps, weight, reps, done }
 */
(function (root) {
  const KEY = 'homeTraining.v1';
  const empty = () => ({ profiles: [], activeId: null, programs: {}, logs: [], bodyweight: [], drafts: {}, videos: {}, prefs: {}, updatedAt: null });
  let scope = ''; // '' = this device only; otherwise the signed-in account id
  const keyFor = (s) => (s ? `${KEY}.u.${s}` : KEY);

  function read(k) {
    try {
      const raw = localStorage.getItem(k);
      return raw ? Object.assign(empty(), JSON.parse(raw)) : empty();
    } catch (err) {
      console.warn('Could not read saved data', err);
      return empty();
    }
  }
  function write(state) {
    try { localStorage.setItem(keyFor(scope), JSON.stringify(state)); }
    catch (err) { console.warn('Could not save data', err); }
  }

  const store = {
    empty,
    setScope(s) { scope = s || ''; },
    load: () => read(keyFor(scope)),
    /** Data saved on this device before anyone signed in. */
    peekLocal: () => read(KEY),
    /** Save a change made here: stamps the time and tells the cloud layer (onSave) about it. */
    save(state) {
      state.updatedAt = new Date().toISOString();
      write(state);
      if (store.onSave) store.onSave(state);
    },
    /** Store data as-is (used when newer data arrives from the cloud). */
    write,
    onSave: null,
  };
  root.HT = Object.assign(root.HT || {}, { store });
})(window);
