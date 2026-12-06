/* Apple Health, via Apple's Shortcuts app (web apps cannot use HealthKit directly).
 *   Save a workout: open shortcuts://run-shortcut?name=Training%20to%20Health&input=text&text=<JSON>
 *     JSON: { start, end, minutes, calories, distance, name } - the shortcut turns it into a "Log Workout".
 *   Read body weight: run "Training Weight", which copies the latest Health weight to the clipboard;
 *     the app then reads it with a Paste tap (parseWeight).
 * Pure functions; tests/health.test.js.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HT = Object.assign(root.HT || {}, factory());
})(typeof self !== 'undefined' ? self : this, function () {
  const SAVE_SHORTCUT = 'Training to Health';
  const WEIGHT_SHORTCUT = 'Training Weight';
  const runUrl = (name, text) => 'shortcuts://run-shortcut?name=' + encodeURIComponent(name) + (text == null ? '' : '&input=text&text=' + encodeURIComponent(text));

  // Local time with UTC offset, e.g. 2026-12-05T10:03:00-08:00 (what Shortcuts reads as a date).
  function localIso(ms) {
    const d = new Date(ms); const p = (n) => String(Math.abs(n)).padStart(2, '0');
    const off = -d.getTimezoneOffset();
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:00${off >= 0 ? '+' : '-'}${p(Math.trunc(off / 60))}:${p(off % 60)}`;
  }

  /** Estimated calories: MET x 3.5 x kg / 200 per minute. Lifting ~3.5 METs, cardio ~5, other activity ~4. */
  function estimateCalories(log, profile) {
    const w = Number(profile.weight) || 0;
    const kg = profile.units === 'kg' ? w : w * 0.45359237;
    const minutes = Number(log.minutes) || 0;
    if (log.kind === 'activity') return Math.round(4 * 3.5 * kg / 200 * minutes);
    const cardio = (log.blocks || []).filter((b) => b.log && b.log.done).reduce((a, b) => a + (Number(b.log.min) || 0), 0);
    const other = Math.max(0, minutes - cardio);
    return Math.round((3.5 * other + 5 * cardio) * 3.5 * kg / 200);
  }

  /** What the "Training to Health" shortcut receives for one logged workout. */
  function workoutPayload(log, profile) {
    let minutes = Number(log.minutes) || 0;
    const actual = log.startedAt && log.finishedAt ? Math.round((log.finishedAt - log.startedAt) / 60000) : 0;
    if (actual >= 5 && actual <= 240) minutes = actual;            // real elapsed time when it looks sensible
    const end = log.finishedAt || new Date(log.date + 'T12:00:00').getTime() + minutes * 60000;
    return {
      name: log.name, minutes: Math.max(1, minutes),
      start: localIso(end - minutes * 60000), end: localIso(end),
      calories: estimateCalories(Object.assign({}, log, { minutes }), profile),
      distance: 0,  // Shortcuts' Log Workout can fail without a distance
    };
  }
  const saveWorkoutUrl = (log, profile) => runUrl(SAVE_SHORTCUT, JSON.stringify(workoutPayload(log, profile)));
  const weightUrl = () => runUrl(WEIGHT_SHORTCUT);

  /** "201.4 lb", "91,3 kg", "201" -> value in the profile's units, or null. */
  function parseWeight(text, units) {
    const m = /(\d+(?:[.,]\d+)?)\s*(kg|kilograms?|lbs?|pounds?)?/i.exec(String(text || ''));
    if (!m) return null;
    let v = Number(m[1].replace(',', '.'));
    const unit = m[2] ? (/^k/i.test(m[2]) ? 'kg' : 'lb') : units;
    if (unit !== units) v = unit === 'kg' ? v / 0.45359237 : v * 0.45359237;
    v = Math.round(v * 10) / 10;
    return v >= 20 && v <= 700 ? v : null;
  }

  return { HEALTH: { SAVE_SHORTCUT, WEIGHT_SHORTCUT, workoutPayload, saveWorkoutUrl, weightUrl, parseWeight, estimateCalories, localIso } };
});
