const test = require('node:test');
const assert = require('node:assert');
const { HEALTH } = require('../js/health.js');

const profile = { weight: 200, units: 'lb' };
const log = { name: 'Full body A', date: '2026-12-05', minutes: 50, blocks: [{ log: { sugMin: 15, min: 20, done: true } }, { items: [] }] };

test('calories are estimated from time, body weight and how much was cardio', () => {
  // 30 min lifting at 3.5 METs + 20 min cardio at 5 METs, 90.7 kg
  assert.strictEqual(HEALTH.estimateCalories(log, profile), 325);
  assert.strictEqual(HEALTH.estimateCalories({ kind: 'activity', minutes: 30 }, { weight: 80, units: 'kg' }), 168);
});

test('payload uses real elapsed time when it was recorded', () => {
  const end = new Date(2026, 11, 5, 11, 0).getTime();
  const p = HEALTH.workoutPayload(Object.assign({}, log, { startedAt: end - 62 * 60000, finishedAt: end }), profile);
  assert.strictEqual(p.minutes, 62);
  assert.match(p.start, /^2026-12-05T09:58:00[+-]\d\d:\d\d$/);
  assert.match(p.end, /^2026-12-05T11:00:00/);
  assert.strictEqual(p.distance, 0);
  const forgot = HEALTH.workoutPayload(Object.assign({}, log, { startedAt: end - 9 * 3600000, finishedAt: end }), profile);
  assert.strictEqual(forgot.minutes, 50, 'a workout left open for hours falls back to the logged minutes');
});

test('shortcut links', () => {
  const url = HEALTH.saveWorkoutUrl(log, profile);
  assert.match(url, /^shortcuts:\/\/run-shortcut\?name=Training%20to%20Health&input=text&text=%7B/);
  assert.strictEqual(JSON.parse(decodeURIComponent(url.split('&text=')[1])).name, 'Full body A');
  assert.strictEqual(HEALTH.weightUrl(), 'shortcuts://run-shortcut?name=Training%20Weight');
});

test('weights from the clipboard, converted to the profile units', () => {
  assert.strictEqual(HEALTH.parseWeight('201.4 lb', 'lb'), 201.4);
  assert.strictEqual(HEALTH.parseWeight('91,3 kg', 'kg'), 91.3);
  assert.strictEqual(HEALTH.parseWeight('90 kg', 'lb'), 198.4);
  assert.strictEqual(HEALTH.parseWeight('200 lbs', 'kg'), 90.7);
  assert.strictEqual(HEALTH.parseWeight('185', 'lb'), 185);
  assert.strictEqual(HEALTH.parseWeight('hello', 'lb'), null);
  assert.strictEqual(HEALTH.parseWeight('3 lb', 'lb'), null);
});
