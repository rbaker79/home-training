// Run with: npm test   (or: node --test)
const test = require('node:test');
const assert = require('node:assert');
const { EXERCISES } = require('../js/exercises.js');
const G = require('../js/generator.js');

const base = {
  name: 'Test', age: 40, weight: 180, units: 'lb', experience: 'intermediate',
  primaryGoal: 'strength', otherGoals: ['mobility'], daysPerWeek: 3, sessionMin: 50,
  equipment: ['dumbbells', 'bands', 'bench', 'pullupBar', 'bike'], limitations: [],
};
const byId = Object.fromEntries(EXERCISES.map((x) => [x.id, x]));
const allItems = (prog) => prog.weeks.flatMap((w) => w.days.flatMap((d) => d.blocks.flatMap((b) => b.items)));

test('exercise ids are unique', () => {
  assert.strictEqual(new Set(EXERCISES.map((x) => x.id)).size, EXERCISES.length);
});

test('builds 4 weeks when asked, with the requested number of days', () => {
  const prog = G.generateProgram(base, { seed: 7, weeks: 4 });
  assert.strictEqual(prog.weeks.length, 4);
  prog.weeks.forEach((w) => assert.strictEqual(w.days.length, 3));
});

test('every day has warm-up, strength and cool-down, and fits the session', () => {
  const prog = G.generateProgram(base, { seed: 7 });
  prog.weeks[0].days.forEach((d) => {
    const types = d.blocks.map((b) => b.type);
    assert.ok(types.includes('warmup') && types.includes('strength') && types.includes('mobility'));
    const total = d.blocks.reduce((a, b) => a + b.minutes, 0);
    assert.ok(total <= base.sessionMin + 1, `blocks total ${total}`);
  });
});

test('only uses equipment the profile has', () => {
  const p = { ...base, equipment: ['bands'] };
  const prog = G.generateProgram(p, { seed: 3 });
  allItems(prog).forEach((it) => {
    const ex = byId[it.id];
    if (ex) ex.needs.forEach((k) => assert.ok(G.hasEquipment(p, k), `${ex.name} needs ${k}`));
  });
});

test('works with no equipment at all', () => {
  const prog = G.generateProgram({ ...base, equipment: [] }, { seed: 5 });
  prog.weeks[0].days.forEach((d) => assert.ok(d.blocks.find((b) => b.type === 'strength').items.length >= 2));
});

test('respects limitations and age', () => {
  const p = { ...base, age: 67, limitations: ['knees', 'shoulders'] };
  const prog = G.generateProgram(p, { seed: 11 });
  allItems(prog).forEach((it) => {
    const ex = byId[it.id];
    if (!ex) return;
    assert.ok(!ex.caution.includes('knees') && !ex.caution.includes('shoulders'), ex.name);
    assert.ok(!ex.impact, ex.name);
    assert.ok(ex.level <= 2, ex.name);
  });
});

test('goals change the time split', () => {
  const strength = G.goalShares({ primaryGoal: 'strength', otherGoals: [] });
  const cardio = G.goalShares({ primaryGoal: 'cardio', otherGoals: [] });
  assert.ok(strength.strength > cardio.strength);
  assert.ok(cardio.cardio > strength.cardio);
});

test('week 3 adds sets and week 4 deloads', () => {
  const prog = G.generateProgram(base, { seed: 7, weeks: 4 });
  const sets = (w) => prog.weeks[w].days[0].blocks.find((b) => b.type === 'strength').items[0].sets;
  assert.strictEqual(sets(2), sets(0) + 1);
  assert.strictEqual(sets(3), sets(0) - 1);
});

test('same seed gives the same program; different seeds vary', () => {
  const names = (seed) => allItems(G.generateProgram(base, { seed })).map((i) => i.id).join();
  assert.strictEqual(names(4), names(4));
  assert.ok([5, 6, 7, 8].some((s) => names(s) !== names(4)));
});

test('4+ days includes a cardio-focused day when cardio is the goal', () => {
  const prog = G.generateProgram({ ...base, primaryGoal: 'cardio', daysPerWeek: 5 }, { seed: 2 });
  assert.ok(prog.weeks[0].days.some((d) => d.focus === 'cardio'));
});

// ---- how-to content
const { HOWTO } = require('../js/howto.js');
test('every exercise has how-to steps', () => {
  EXERCISES.forEach((x) => {
    const how = HOWTO[x.id];
    assert.ok(how, 'missing how-to for ' + x.id);
    assert.ok(how.steps.length >= 3 && how.muscles && how.watch, x.id);
  });
  Object.keys(HOWTO).forEach((id) => assert.ok(byId[id], 'how-to for unknown exercise ' + id));
});

// ---- progress review
function logFor(prog, dayIndex, fill, extra) {
  const day = prog.weeks[0].days[dayIndex];
  return Object.assign({ id: 'l' + Math.random(), programId: prog.id, date: '2030-01-01', week: 0, day: dayIndex, rpe: 7,
    blocks: day.blocks.map((b) => ({ title: b.title, type: b.type, items: b.items.map((it) => it.track
      ? { id: it.id, name: it.name, dose: it.dose, sets: Array.from({ length: it.sets }, () => fill(it)) }
      : { id: it.id, name: it.name, done: true }) })) }, extra);
}
const firstLoaded = (prog) => prog.weeks[0].days[0].blocks.find((b) => b.type === 'strength').items.find((i) => i.loaded && /^\d+-\d+$/.test(i.dose));

test('top of the rep range on every set -> move the load up', () => {
  const prog = G.generateProgram(base, { seed: 7 });
  const lift = firstLoaded(prog);
  const rv = G.analyze(base, prog, [logFor(prog, 0, () => ({ weight: 20, reps: 10, done: true }))]);
  assert.strictEqual(rv.exercises[lift.id].suggestion.type, 'increase');
  assert.strictEqual(rv.targets[lift.id], 22.5);
});

test('missing the bottom of the range -> back off', () => {
  const prog = G.generateProgram(base, { seed: 7 });
  const lift = firstLoaded(prog);
  const rv = G.analyze(base, prog, [logFor(prog, 0, () => ({ weight: 40, reps: 3, done: true }))]);
  assert.strictEqual(rv.exercises[lift.id].suggestion.type, 'decrease');
  assert.ok(rv.targets[lift.id] < 40);
});

test('bodyweight exercise at the top of the range -> harder version, used in the next block', () => {
  const p = { ...base, equipment: ['bench'], experience: 'intermediate' };
  const prog = { id: 'x', createdAt: new Date().toISOString(), weeks: [{ days: [{ blocks: [{ type: 'strength', items: [{ id: 'wall-push-up', name: 'Wall push-up', track: true, sets: 3, dose: '10-12' }] }] }] }] };
  const rv = G.analyze(p, prog, [logFor(prog, 0, () => ({ weight: '', reps: 12, done: true }))]);
  const s = rv.exercises['wall-push-up'].suggestion;
  assert.strictEqual(s.type, 'harder');
  assert.ok(rv.prefer.includes(s.replaceWith) && rv.avoid.includes('wall-push-up'));
  const ids = allItems(G.generateProgram(p, { seed: 3, review: rv })).map((i) => i.id);
  assert.ok(ids.includes(s.replaceWith));
  assert.ok(!ids.includes('wall-push-up'));
});

test('skipped twice -> swap, and it is left out of the next block', () => {
  const prog = G.generateProgram(base, { seed: 7 });
  const lift = firstLoaded(prog);
  const skip = (it) => (it.id === lift.id ? { weight: '', reps: '', done: false } : { weight: 20, reps: 8, done: true });
  const rv = G.analyze(base, prog, [logFor(prog, 0, skip), logFor(prog, 0, skip)]);
  assert.strictEqual(rv.exercises[lift.id].suggestion.type, 'swap');
  const next = G.generateProgram(base, { seed: 8, review: rv });
  assert.ok(!allItems(next).some((i) => i.id === lift.id));
  assert.ok(next.changes.length > 0);
});

test('next block keeps progressing lifts and carries their target loads', () => {
  const prog = G.generateProgram(base, { seed: 7 });
  const logs = [0, 1, 2].map((d) => logFor(prog, d, () => ({ weight: 20, reps: 10, done: true })));
  const rv = G.analyze(base, prog, logs);
  const next = G.generateProgram(base, { seed: 99, review: rv });
  const before = new Set(allItems(prog).filter((i) => i.track).map((i) => i.id));
  const after = allItems(next).filter((i) => i.track);
  const kept = after.filter((i) => before.has(i.id));
  assert.ok(kept.length / after.length > 0.7, 'most lifts carried over');
  assert.ok(after.some((i) => i.target === 22.5));
});

test('very hard sessions reduce volume in the next block', () => {
  const prog = G.generateProgram(base, { seed: 7 });
  const logs = [0, 1, 2].map((d) => logFor(prog, d, () => ({ weight: 20, reps: 8, done: true }), { rpe: 10 }));
  const rv = G.analyze(base, prog, logs);
  assert.strictEqual(rv.setsAdj, -1);
  const sets = (pr) => pr.weeks[0].days[0].blocks.find((b) => b.type === 'strength').items[0].sets;
  assert.strictEqual(sets(G.generateProgram(base, { seed: 7, review: rv })), sets(prog) - 1);
});

test('low adherence and flat body weight produce notes', () => {
  const prog = G.generateProgram({ ...base, otherGoals: ['fatLoss'] }, { seed: 7 });
  prog.createdAt = new Date(Date.now() - 20 * 864e5).toISOString();
  const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  const rv = G.analyze({ ...base, otherGoals: ['fatLoss'] }, prog, [logFor(prog, 0, () => ({ weight: 20, reps: 8, done: true }))],
    { bodyweight: [{ date: day(20), value: 200 }, { date: day(1), value: 200 }] });
  assert.ok(rv.notes.some((n) => /planned sessions/.test(n)));
  assert.ok(rv.notes.some((n) => /flat/.test(n)));
});

// ---- suggested vs. actual, and extra work
test('workout pre-fill: bottom of the range first time, then last load and one more rep', () => {
  const prog = G.generateProgram(base, { seed: 7 });
  const lift = firstLoaded(prog);
  const lo = Number(lift.dose.split('-')[0]);
  assert.deepStrictEqual(G.suggestFor(lift, undefined), { weight: '', reps: lo });
  const rv = G.analyze(base, prog, [logFor(prog, 0, () => ({ weight: 20, reps: lo, done: true }))]);
  assert.deepStrictEqual(G.suggestFor(lift, rv.exercises[lift.id]), { weight: 20, reps: lo + 1 });
});

test('going heavier than suggested and hitting every rep earns a bigger jump', () => {
  const prog = G.generateProgram(base, { seed: 7 });
  const lift = firstLoaded(prog);
  const rv = G.analyze(base, prog, [logFor(prog, 0, () => ({ sugWeight: 20, sugReps: 8, weight: 25, reps: 10, done: true }))]);
  assert.strictEqual(rv.targets[lift.id], 27.5); // 10% instead of 5%
  assert.match(rv.exercises[lift.id].suggestion.text, /above the suggested 20/);
});

test('choosing lighter than suggested holds at the chosen load', () => {
  const prog = G.generateProgram(base, { seed: 7 });
  const lift = firstLoaded(prog);
  const rv = G.analyze(base, prog, [logFor(prog, 0, () => ({ sugWeight: 30, sugReps: 8, weight: 20, reps: 8, done: true }))]);
  assert.strictEqual(rv.exercises[lift.id].suggestion.type, 'hold');
  assert.strictEqual(rv.targets[lift.id], 20);
});

test('extra items: new to the session, right equipment, null when nothing fits', () => {
  const p = { ...base, equipment: ['bands'] };
  const first = G.extraItem(p, 'strength', { exclude: [], patterns: [] }, () => 0);
  assert.ok(first.extra && first.track && first.sets === 2);
  byId[first.id].needs.forEach((k) => assert.ok(G.hasEquipment(p, k)));
  const second = G.extraItem(p, 'strength', { exclude: [first.id], patterns: [first.pattern] }, () => 0);
  assert.notStrictEqual(second.id, first.id);
  assert.notStrictEqual(second.pattern, first.pattern);
  assert.match(G.extraItem(base, 'cardio', {}).name, /Stationary bike/);
  assert.strictEqual(G.extraItem(p, 'core', { exclude: EXERCISES.map((x) => x.id) }), null);
});

test('regularly adding extra work adds volume to the next block; other activity counts as minutes only', () => {
  const prog = G.generateProgram(base, { seed: 7 });
  const withExtra = (d) => { const l = logFor(prog, d, () => ({ weight: 20, reps: 8, done: true })); l.blocks.push({ type: 'extra', items: [{ id: 'custom-1', custom: true, extra: true, name: 'Curls' }] }); return l; };
  const walk = { id: 'a', kind: 'activity', programId: null, date: new Date().toISOString().slice(0, 10), name: 'Walk', minutes: 30, blocks: [] };
  const rv = G.analyze(base, prog, [withExtra(0), withExtra(1), walk]);
  assert.strictEqual(rv.setsAdj, 1);
  assert.strictEqual(rv.adherence.done, 2);
  assert.strictEqual(rv.activeMinutes7d, 30);
});

// ---- height / BMI
test('BMI from height and weight, in either unit', () => {
  assert.strictEqual(G.bodyStats({ heightCm: 180, weight: 81, units: 'kg' }).bmi, 25);
  assert.strictEqual(G.bodyStats({ heightCm: 177.8, weight: 200, units: 'lb' }).bmi, 28.7);
  assert.strictEqual(G.bodyStats({ weight: 200 }).bmi, null);
});

test('higher BMI: low-impact only, joint-friendly machine first, explained in coaching notes', () => {
  const p = { ...base, age: 35, heightCm: 175, weight: 260, experience: 'advanced', primaryGoal: 'cardio', equipment: ['treadmill', 'bike', 'dumbbells'] };
  const prog = G.generateProgram(p, { seed: 4 });
  allItems(prog).forEach((it) => { const ex = byId[it.id]; if (ex) { assert.ok(!ex.impact, ex.name); assert.ok(ex.level <= 2, ex.name); } });
  const cardioNames = prog.weeks[0].days.flatMap((d) => d.blocks.filter((b) => b.type === 'cardio').map((b) => b.items[0].name));
  assert.match(cardioNames[0], /Stationary bike/);
  assert.ok(prog.guidance.some((g) => /BMI 38/.test(g) && /low-impact/.test(g)));
  assert.ok(!G.available(p).some((x) => x.level === 3 || x.impact));
  assert.ok(G.available({ ...p, weight: 160 }).some((x) => x.level === 3), 'advanced moves return at a lower BMI');
});

test('low BMI trims cardio; missing height is flagged', () => {
  const cardioMin = (pr) => pr.weeks[0].days.reduce((a, d) => a + d.blocks.filter((b) => b.type === 'cardio').reduce((x, b) => x + b.minutes, 0), 0);
  const p = { ...base, primaryGoal: 'fatLoss', heightCm: 183, weight: 125 };
  assert.ok(cardioMin(G.generateProgram(p, { seed: 7 })) < cardioMin(G.generateProgram({ ...p, weight: 180 }, { seed: 7 })));
  assert.ok(G.generateProgram(p, { seed: 7 }).guidance.some((g) => /talk with a doctor/.test(g)));
  assert.ok(G.generateProgram(base, { seed: 7 }).guidance.some((g) => /Add your height/.test(g)));
});

// ---- Planet Fitness equipment
const { EQUIPMENT } = require('../js/exercises.js');
test('a Planet Fitness profile gets machine exercises it can do, with loads to track', () => {
  const pfKeys = EQUIPMENT.filter((e) => e.pf).map((e) => e.key);
  const p = { ...base, equipment: pfKeys, experience: 'beginner' };
  const items = allItems(G.generateProgram(p, { seed: 12 })).filter((i) => i.track);
  items.forEach((it) => byId[it.id].needs.forEach((k) => assert.ok(G.hasEquipment(p, k), it.name)));
  const machines = items.filter((it) => byId[it.id].needs.some((k) => EQUIPMENT.find((e) => e.key === k && e.group === 'machine')));
  assert.ok(machines.length > 0, 'uses gym machines');
  machines.filter((it) => !byId[it.id].assist).forEach((it) => assert.ok(it.loaded, it.name));
  assert.ok(!pfKeys.includes('pullupBar'));
});

test('assisted pull-up machine: progress means less help', () => {
  const prog = { id: 'x', createdAt: new Date().toISOString(), weeks: [{ days: [{ blocks: [{ type: 'strength', items: [{ id: 'assisted-pullup-machine', name: 'Assisted pull-up machine', track: true, sets: 3, dose: '8-12' }] }] }] }] };
  const rv = G.analyze(base, prog, [logFor(prog, 0, () => ({ weight: 50, reps: 12, done: true }))]);
  assert.strictEqual(rv.targets['assisted-pullup-machine'], 45);
  assert.match(rv.exercises['assisted-pullup-machine'].suggestion.text, /less help/);
});

// ---- swaps
test('equipment swap options and named exercises', () => {
  const o = G.equipmentSwapOptions(base, 'squat', 'legPress', []);
  assert.deepStrictEqual(o.same.map((x) => x.id), ['leg-press']);
  assert.strictEqual(G.equipmentSwapOptions(base, 'squat', 'treadmill', []).same.length, 0);
  const n = G.namedItem({ id: 'goblet-squat', sets: 3, dose: '8-12', pattern: 'squat' }, '  Hack Squat! ');
  assert.deepStrictEqual([n.id, n.name, n.sets, n.pattern, n.named], ['named-hack-squat', 'Hack Squat!', 3, 'squat', true]);
});

test('an exercise swapped out and kept is left out of the next block', () => {
  const prog = G.generateProgram(base, { seed: 7 });
  const lift = firstLoaded(prog);
  const swapped = (it) => ({ weight: 20, reps: 8, done: true });
  const l = logFor(prog, 0, swapped);
  const it = l.blocks.flatMap((b) => b.items).find((x) => x.id === lift.id);
  Object.assign(it, { id: 'leg-press', name: 'Leg press', swappedFrom: lift.id, swappedFromName: lift.name, swapKeep: true });
  const rv = G.analyze({ ...base, equipment: base.equipment.concat('legPress') }, prog, [l]);
  assert.ok(rv.avoid.includes(lift.id));
  assert.ok(rv.changes.some((c) => c.includes(lift.name)));
  const next = G.generateProgram({ ...base, equipment: base.equipment.concat('legPress') }, { seed: 8, review: rv });
  assert.ok(!allItems(next).some((i) => i.id === lift.id));
});

// ---- cardio minutes
function cardioLog(prog, d, did, extra) {
  const l = logFor(prog, d, () => ({ weight: 20, reps: 8, done: true }));
  l.blocks.forEach((b) => { if (b.type === 'cardio') { const planned = prog.weeks[0].days[d].blocks.find((x) => x.type === 'cardio').minutes; b.log = { sugMin: planned, min: did(planned), done: true }; } });
  return Object.assign(l, extra);
}
const cardioMinutes = (pr) => pr.weeks[0].days.reduce((a, d) => a + d.blocks.filter((b) => b.type === 'cardio').reduce((x, b) => x + b.minutes, 0), 0);

test('doing more cardio than planned gives cardio more time next block', () => {
  const p = { ...base, primaryGoal: 'fatLoss' };
  const prog = G.generateProgram(p, { seed: 7 });
  const rv = G.analyze(p, prog, [0, 1, 2].map((d) => cardioLog(prog, d, (m) => m + 8)));
  assert.strictEqual(rv.cardioAdj, 1);
  assert.strictEqual(rv.cardio.recent.length, 3);
  assert.ok(rv.notes.some((n) => /more cardio than planned/.test(n)));
  assert.ok(cardioMinutes(G.generateProgram(p, { seed: 7, review: rv })) > cardioMinutes(prog));
  assert.strictEqual(rv.setsAdj, 0, 'extra cardio does not add lifting sets');
});

test('falling short on cardio trims it; unticked cardio is ignored', () => {
  const p = { ...base, primaryGoal: 'fatLoss' };
  const prog = G.generateProgram(p, { seed: 7 });
  const short = G.analyze(p, prog, [0, 1, 2].map((d) => cardioLog(prog, d, (m) => Math.round(m / 2))));
  assert.strictEqual(short.cardioAdj, -1);
  assert.ok(cardioMinutes(G.generateProgram(p, { seed: 7, review: short })) < cardioMinutes(prog));
  const unticked = [0, 1].map((d) => { const l = cardioLog(prog, d, (m) => 1); l.blocks.forEach((b) => { if (b.log) b.log.done = false; }); return l; });
  assert.strictEqual(G.analyze(p, prog, unticked).cardioAdj, 0);
});

// ---- one week at a time
test('a new block builds only week 1 unless asked', () => {
  const prog = G.generateProgram(base, { seed: 7 });
  assert.strictEqual(prog.weeks.length, 1);
  assert.strictEqual(prog.blockWeeks, 4);
  assert.ok(prog.weekly);
});

test('next week is built from the week just logged', () => {
  const prog = G.generateProgram(base, { seed: 7 });
  const lift = firstLoaded(prog);
  const logs = [0, 1, 2].map((d) => logFor(prog, d, () => ({ weight: 20, reps: 10, done: true })));
  const wk2 = G.generateNextWeek(base, prog, logs, { feeling: 'right' });
  assert.strictEqual(wk2.week, 2);
  assert.strictEqual(wk2.focus, 'Add reps');
  assert.strictEqual(wk2.feedback.feeling, 'right');
  const before = allItems(prog).filter((i) => i.track).map((i) => i.id);
  const after = wk2.days.flatMap((d) => d.blocks.flatMap((b) => b.items)).filter((i) => i.track);
  assert.ok(after.filter((i) => before.includes(i.id)).length / after.length > 0.8, 'same exercises carry on through the block');
  assert.ok(after.some((i) => i.id === lift.id && i.target === 22.5), 'loads move up from what was logged');
  assert.ok(wk2.changes.some((c) => /move up|start at/.test(c)));
});

test('how the week felt changes the next week', () => {
  const prog = G.generateProgram(base, { seed: 7 });
  const logs = [logFor(prog, 0, () => ({ weight: 20, reps: 8, done: true }))];
  const sets = (wk) => wk.days[0].blocks.find((b) => b.type === 'strength').items[0].sets;
  const right = G.generateNextWeek(base, prog, logs, { feeling: 'right' });
  assert.strictEqual(sets(G.generateNextWeek(base, prog, logs, { feeling: 'hard' })), sets(right) - 1);
  assert.strictEqual(sets(G.generateNextWeek(base, prog, logs, { feeling: 'easy' })), sets(right) + 1);
  assert.match(G.generateNextWeek(base, prog, logs, { feeling: 'hard' }).changes[0], /too hard/);
});

test('weeks follow the block plan and stop after week 4', () => {
  const prog = G.generateProgram(base, { seed: 7 });
  while (prog.weeks.length < 4) prog.weeks.push(G.generateNextWeek(base, prog, [], { feeling: 'right' }));
  assert.deepStrictEqual(prog.weeks.map((w) => w.focus), ['Learn the moves', 'Add reps', 'Push', 'Deload']);
  assert.strictEqual(G.generateNextWeek(base, prog, []), null);
});

test('swaps kept for the block carry into the next week, including named ones', () => {
  const p = { ...base, equipment: base.equipment.concat('legPress') };
  const prog = G.generateProgram(p, { seed: 7 });
  const items = prog.weeks[0].days.flatMap((d) => d.blocks.flatMap((b) => b.items)).filter((i) => i.track);
  const [a, b] = items;
  Object.assign(a, G.namedItem(a, 'Hack squat'), { swappedFrom: a.id, swappedFromName: a.name, swapKeep: true });
  const lib = byId['leg-press'];
  const origB = b.id;
  Object.assign(b, G.swapItem ? {} : {}, { id: 'leg-press', name: lib.name, swappedFrom: origB, swappedFromName: b.name, swapKeep: true });
  const wk2 = G.generateNextWeek(p, prog, [], {});
  const ids = wk2.days.flatMap((d) => d.blocks.flatMap((x) => x.items)).map((i) => i.id);
  assert.ok(ids.includes('named-hack-squat'), 'named swap kept');
  assert.ok(!ids.includes(origB), 'swapped-out exercise stays out');
});
