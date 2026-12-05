const test = require('node:test');
const assert = require('node:assert');
const { createTimer, doseSegments, fmtTime } = require('../js/timer.js');

function clock() { let t = 1000000; return { now: () => t, add: (s) => { t += s * 1000; } }; }

test('doses become timed segments', () => {
  assert.deepStrictEqual(doseSegments('Bike', '2 min', 'a').map((s) => s.sec), [120]);
  const side = doseSegments('Hip stretch', '45 sec / side', 'x');
  assert.deepStrictEqual(side.map((s) => [s.sec, s.meta]), [[45, null], [45, 'x']]); // only the last side ticks the item
  assert.deepStrictEqual(doseSegments('Plank', '20-40 sec').map((s) => s.sec), [40]);
  const reps = doseSegments('Arm circles', '10 reps');
  assert.ok(reps[0].estimate && reps[0].sec === 30 && /10 reps/.test(reps[0].label));
  assert.strictEqual(fmtTime(75), '1:15'); assert.strictEqual(fmtTime(0.2), '0:01'); assert.strictEqual(fmtTime(-3), '0:00');
});

test('rest countdown: pause, add time, finish', () => {
  const c = clock(); const events = [];
  const t = createTimer({ now: c.now, onDone: () => events.push('done') });
  t.start('Rest', [{ label: 'Next: set 2', sec: 90 }], 'rest');
  assert.strictEqual(t.view().text, '1:30');
  c.add(30); t.tick(); assert.strictEqual(t.view().text, '1:00');
  t.pause(); c.add(100); t.tick(); assert.strictEqual(t.view().text, '1:00', 'paused time does not run');
  t.resume(); t.add(15); assert.strictEqual(t.view().text, '1:15');
  t.add(-600); assert.strictEqual(t.view().text, '0:01', 'cannot go below a second');
  c.add(2); t.tick();
  assert.deepStrictEqual(events, ['done']);
  assert.ok(t.view().finished);
  t.stop(); assert.strictEqual(t.view(), null);
});

test('guided sequence ticks items off as each one ends, even after the phone was locked', () => {
  const c = clock(); const ended = []; const started = [];
  const t = createTimer({ now: c.now, onSegmentEnd: (s) => ended.push(s.meta), onSegmentStart: (s) => started.push(s.label) });
  const segs = [].concat(doseSegments('Bike', '2 min', 1), doseSegments('Leg swings', '10 reps', 2), doseSegments('Stretch', '45 sec / side', 3));
  t.start('Warm-up', segs, 'guided');
  assert.strictEqual(t.view().steps, 4);
  assert.strictEqual(t.view().next, 'Leg swings - 10 reps');
  c.add(125); t.tick();
  assert.deepStrictEqual(ended, [1]);
  assert.strictEqual(t.view().text, '0:25', 'overshoot carries into the next step');
  t.skip();
  assert.deepStrictEqual(ended, [1, 2]);
  const saved = JSON.parse(JSON.stringify(t.serialize()));      // app closed
  c.add(500);                                                     // locked for 8+ minutes
  const t2 = createTimer({ now: c.now, onSegmentEnd: (s) => ended.push(s.meta) });
  t2.restore(saved);
  assert.deepStrictEqual(ended, [1, 2, null, 3]);
  assert.ok(t2.view().finished);
  assert.deepStrictEqual(started, ['Leg swings - 10 reps', 'Stretch - first side']);
});

test('restoring nothing or an empty timer is safe', () => {
  const t = createTimer({ now: clock().now });
  t.restore(null); assert.strictEqual(t.active(), false);
  t.start('x', []); assert.strictEqual(t.active(), false);
});
