/* Program generator: profile -> 4-week home program.
 * Pure functions, no DOM, so it can be tested with `node --test`.
 *
 * Profile shape:
 *   { name, age, weight, units, experience: 'beginner'|'intermediate'|'advanced',
 *     primaryGoal, otherGoals: [], daysPerWeek, sessionMin,
 *     equipment: [keys], limitations: [keys] }
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./exercises.js'));
  else root.HT = Object.assign(root.HT || {}, factory(root.HT));
})(typeof self !== 'undefined' ? self : this, function (lib) {
  const EXERCISES = lib.EXERCISES;
  const CARDIO_MACHINES = ['bike', 'treadmill', 'rower', 'elliptical', 'arcTrainer', 'stairClimber'];
  const MACHINE_NAMES = { bike: 'Stationary bike', treadmill: 'Treadmill', rower: 'Rowing machine', elliptical: 'Elliptical', arcTrainer: 'Arc trainer', stairClimber: 'Stair climber' };
  // Equipment where a weight number makes sense to log and progress.
  const LOADED = ['weights', 'dumbbells', 'kettlebells', 'smith', 'legPress', 'legExtension', 'legCurl', 'hipAbductor', 'chestPress', 'pecDeck', 'shoulderPress', 'latPulldown', 'seatedRow', 'cable', 'abCrunch'];
  const isLoaded = (ex) => !ex.assist && ex.needs.some((k) => LOADED.includes(k));
  const LEVELS = { beginner: 1, intermediate: 2, advanced: 3 };

  // Strength day templates: patterns in priority order (first ones are kept when time is short).
  const TEMPLATES = [
    { name: 'Full body A', patterns: ['squat', 'pushH', 'pullH', 'core', 'hinge', 'carry'] },
    { name: 'Full body B', patterns: ['hinge', 'pullV', 'pushV', 'lunge', 'core', 'pushH'] },
    { name: 'Full body C', patterns: ['lunge', 'pushH', 'pullH', 'squat', 'core', 'pullV'] },
  ];

  // Small seeded random generator so "Regenerate" gives a new but reproducible program.
  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return function () {
      s += 0x6d2b79f5;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function hasEquipment(profile, key) {
    const eq = profile.equipment || [];
    if (key === 'weights') return eq.includes('dumbbells') || eq.includes('kettlebells');
    return eq.includes(key);
  }

  /** Body mass index from height + weight, or null when height is missing. Used only to adjust impact and cardio. */
  function bodyStats(profile) {
    const cm = Number(profile.heightCm); const w = Number(profile.weight);
    if (!cm || !w) return { bmi: null };
    const kg = profile.units === 'kg' ? w : w * 0.45359237;
    return { bmi: Math.round((kg / Math.pow(cm / 100, 2)) * 10) / 10 };
  }

  function effectiveLevel(profile) {
    let lvl = LEVELS[profile.experience] || 1;
    if (profile.age >= 65) lvl = Math.min(lvl, 2);
    const { bmi } = bodyStats(profile);
    if (bmi && bmi >= 35) lvl = Math.min(lvl, 2);
    return lvl;
  }

  function lowImpactOnly(profile) {
    const { bmi } = bodyStats(profile);
    return profile.age >= 50 || (profile.limitations || []).includes('knees') || effectiveLevel(profile) === 1 || (bmi != null && bmi >= 30);
  }

  /** Cardio machines this profile has, gentlest on the joints first when impact should stay low. */
  function cardioMachines(profile) {
    const have = CARDIO_MACHINES.filter((m) => hasEquipment(profile, m));
    if (!lowImpactOnly(profile)) return have;
    const order = ['bike', 'elliptical', 'arcTrainer', 'rower', 'treadmill', 'stairClimber'];
    return have.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  }

  /** Exercises this profile can do: right equipment, no flagged limitation, suitable level. */
  function available(profile, filter) {
    const lim = profile.limitations || [];
    const lvl = effectiveLevel(profile);
    const noImpact = lowImpactOnly(profile);
    return EXERCISES.filter((x) =>
      (!filter || filter(x)) &&
      x.level <= lvl &&
      x.needs.every((k) => hasEquipment(profile, k)) &&
      !x.caution.some((c) => lim.includes(c)) &&
      !(x.impact && noImpact));
  }

  /** How the session's time is split between strength, cardio and mobility. */
  function goalShares(profile) {
    const w = { strength: 0.5, cardio: 0.5, mobility: 0.5, fatLoss: 0 };
    w[profile.primaryGoal] = 3;
    (profile.otherGoals || []).forEach((g) => { if (g !== profile.primaryGoal) w[g] = 1.5; });
    const strength = w.strength + 0.5 * w.fatLoss;
    const cardio = w.cardio + 0.5 * w.fatLoss;
    const mobility = w.mobility;
    const total = strength + cardio + mobility;
    return { strength: strength / total, cardio: cardio / total, mobility: mobility / total };
  }

  /** Sets / reps / rest for strength work. */
  function prescription(profile, setsAdj) {
    const p = basePrescription(profile);
    p.sets = clamp(p.sets + (setsAdj || 0), 2, 5);
    return p;
  }
  function basePrescription(profile) {
    const lvl = effectiveLevel(profile);
    let p;
    switch (profile.primaryGoal) {
      case 'strength': p = lvl === 1 ? { sets: 3, lo: 8, hi: 12, rest: 75 } : { sets: 4, lo: 6, hi: 10, rest: 90 }; break;
      case 'fatLoss': p = { sets: 3, lo: 10, hi: 15, rest: 45 }; break;
      default: p = { sets: lvl === 1 ? 2 : 3, lo: 10, hi: 12, rest: 60 };
    }
    if (profile.age >= 60) { p.lo = Math.max(p.lo, 10); p.hi = Math.max(p.hi, 15); p.rest += 15; }
    p.effort = profile.age >= 60 || lvl === 1 ? 'Stop with 3 reps still in the tank' : 'Stop with 1-2 reps still in the tank';
    return p;
  }

  function doseText(ex, p) {
    switch (ex.dose) {
      case 'time': return ex.cat === 'core' || ex.pattern === 'squat' || ex.pattern === 'pullV' ? '20-40 sec' : '30 sec';
      case 'carry': return '30-40 sec walk';
      case 'side': return `${p.lo}-${p.hi} / side`;
      default: return `${p.lo}-${p.hi}`;
    }
  }

  /** Pick one exercise for a pattern, preferring loaded and level-appropriate moves not yet used this week. */
  function pick(profile, pattern, used, rand, ctx) {
    const lvl = effectiveLevel(profile);
    // History from analyze(): keep what is working, bring in progressions, avoid what gets skipped.
    const hist = (x) => !ctx ? 0 : ctx.prefer.includes(x.id) ? 6 : ctx.avoid.includes(x.id) ? -6 : ctx.keep.includes(x.id) ? 4 : 0;
    let pool = available(profile, (x) => x.pattern === pattern && (x.cat === 'strength' || x.cat === 'core'));
    if (!pool.length) return null;
    const fresh = pool.filter((x) => !used.has(x.id));
    if (fresh.length) pool = fresh;
    const score = (x) => (x.needs.length ? 2 : 0) + (2 - Math.abs(lvl - x.level)) - (x.iso ? 1.5 : 0) + rand() * 1.5 + hist(x);
    const best = pool.map((x) => [score(x), x]).sort((a, b) => b[0] - a[0])[0][1];
    used.add(best.id);
    return best;
  }

  function pickMany(profile, cat, n, rand, used) {
    const pool = available(profile, (x) => x.cat === cat).map((x) => [rand() + (used && used.has(x.id) ? 1 : 0), x]);
    pool.sort((a, b) => a[0] - b[0]);
    const out = pool.slice(0, n).map((p) => p[1]);
    if (used) out.forEach((x) => used.add(x.id));
    return out;
  }

  /** Heart-rate targets. Max HR estimate: 208 - 0.7 x age (Tanaka formula). */
  function heartRate(age) {
    const max = Math.round(208 - 0.7 * age);
    const pct = (a, b) => `${Math.round(max * a)}-${Math.round(max * b)} bpm`;
    return { max, easy: pct(0.6, 0.7), moderate: pct(0.7, 0.8), hard: pct(0.8, 0.9) };
  }

  function cardioBlock(profile, minutes, dayIndex, rand) {
    minutes = Math.round(minutes);
    if (minutes < 5) return null;
    const hr = heartRate(profile.age);
    const machines = cardioMachines(profile);
    const { bmi } = bodyStats(profile);
    const gentle = effectiveLevel(profile) === 1 || profile.age >= 60 || (bmi != null && bmi >= 35);
    const intervalDay = dayIndex % 2 === 1 && minutes >= 10;

    if (machines.length) {
      const key = machines[dayIndex % machines.length];
      const machine = MACHINE_NAMES[key] + (key === 'treadmill' && lowImpactOnly(profile) ? ' (walking)' : '');
      if (!intervalDay) {
        return { type: 'cardio', title: 'Cardio - steady', minutes, items: [{
          id: 'machine-steady', name: `${machine}: steady pace`, dose: `${minutes} min`,
          note: `Conversational pace, about ${hr.easy}. You should be able to speak in full sentences.` }] };
      }
      const rounds = Math.max(3, Math.floor((minutes - 4) / 3));
      return { type: 'cardio', title: 'Cardio - intervals', minutes, items: [{
        id: 'machine-intervals', name: `${machine}: intervals`,
        dose: `${rounds} x (1 min ${gentle ? 'brisk' : 'hard'} + 2 min easy)`,
        note: `2 min easy to start and finish. ${gentle ? 'Brisk' : 'Hard'} = ${gentle ? hr.moderate : hr.hard}; easy = ${hr.easy}.` }] };
    }

    const moves = pickMany(profile, 'cardio', minutes >= 12 ? 4 : 3, rand);
    const work = gentle ? 30 : 40;
    const rounds = Math.max(2, Math.round((minutes * 60) / (moves.length * 60)));
    return { type: 'cardio', title: 'Cardio - circuit', minutes, items: moves.map((x) => ({
      id: x.id, name: x.name, dose: `${work} sec on / ${60 - work} sec off`, note: x.cue })),
      note: `${rounds} rounds of the circuit. Aim for ${intervalDay && !gentle ? hr.moderate : hr.easy}.` };
  }

  function warmupBlock(profile, minutes, rand) {
    const machines = cardioMachines(profile);
    const items = [{ id: 'warm-cardio', name: machines.length ? `${MACHINE_NAMES[machines[0]]}: very easy` : 'March in place', dose: '2 min', note: 'Just enough to feel warm.' }];
    pickMany(profile, 'warmup', minutes >= 8 ? 4 : 3, rand).forEach((x) => items.push({ id: x.id, name: x.name, dose: '10 reps', note: x.cue }));
    if (profile.age >= 60 || (profile.limitations || []).includes('balance')) {
      const b = pickMany(profile, 'balance', 1, rand)[0];
      if (b) items.push({ id: b.id, name: b.name, dose: '30 sec / side', note: b.cue });
    }
    return { type: 'warmup', title: 'Warm-up', minutes, items };
  }

  function cooldownBlock(profile, minutes, rand, used) {
    const n = clamp(Math.round(minutes / 1.5), 3, 8);
    const items = pickMany(profile, 'mobility', n, rand, used).map((x) => ({
      id: x.id, name: x.name, dose: x.dose === 'side' ? '45 sec / side' : '60 sec', note: x.cue }));
    return { type: 'mobility', title: 'Mobility & cool-down', minutes, items };
  }

  function strengthBlock(profile, minutes, template, used, rand, ctx) {
    const p = prescription(profile, ctx ? ctx.setsAdj : 0);
    const pairing = profile.primaryGoal === 'fatLoss' ? 0.8 : 1; // paired sets save time
    const perExercise = ((p.sets * (40 + p.rest)) / 60 + 1) * pairing; // minutes incl. set-up
    const count = clamp(Math.floor(minutes / perExercise), 2, 6);
    const items = [];
    for (const pattern of template.patterns) {
      if (items.length >= count) break;
      const ex = pick(profile, pattern, used, rand, ctx);
      if (!ex) continue;
      const accessory = ex.cat === 'core' || ex.dose === 'time' || ex.dose === 'carry';
      items.push({
        id: ex.id, name: ex.name, pattern, track: true,
        sets: accessory ? Math.min(p.sets, 3) : p.sets,
        dose: doseText(ex, p), rest: accessory ? 45 : p.rest, note: ex.cue,
        target: ctx && ctx.targets[ex.id] != null ? ctx.targets[ex.id] : null,
        loaded: isLoaded(ex), assist: !!ex.assist,
      });
    }
    const block = { type: 'strength', title: 'Strength', minutes: Math.round(minutes), items, note: p.effort + '.' };
    if (profile.primaryGoal === 'fatLoss') block.note += ' Pair exercises back-to-back (1+2, 3+4) to keep your heart rate up.';
    return block;
  }

  /** One training week before progression is applied. */
  function baseWeek(profile, rand, ctx) {
    const T = clamp(Number(profile.sessionMin) || 45, 20, 90);
    const n = clamp(Number(profile.daysPerWeek) || 3, 2, 6);
    const shares = goalShares(profile);
    const warm = Math.min(profile.age >= 50 ? 8 : 5, Math.round(T * 0.2));
    const cool = clamp(Math.round(T * shares.mobility * 0.8), 5, 15);
    const main = T - warm - cool;
    let cardioShare = shares.cardio / (shares.cardio + shares.strength);
    const { bmi } = bodyStats(profile);
    if (bmi != null && bmi < 18.5) cardioShare *= 0.6;                                     // keep energy for strength
    if (ctx && ctx.cardioAdj) cardioShare = clamp(cardioShare * (1 + 0.3 * ctx.cardioAdj), 0.1, 0.8); // from logged cardio minutes

    // With 4+ days, some days lean towards cardio; otherwise every day mixes both.
    const cardioDays = n >= 4 ? clamp(Math.round(n * cardioShare), 1, n - 2) : 0;
    const used = new Set();
    const usedMobility = new Set();
    const days = [];
    let s = 0;
    for (let d = 0; d < n; d++) {
      const cardioFocus = cardioDays > 0 && d % 2 === 1 && days.filter((x) => x.focus === 'cardio').length < cardioDays;
      const dayCardioShare = cardioDays > 0 ? (cardioFocus ? 0.75 : Math.min(cardioShare, 0.2)) : cardioShare;
      const cardioMin = Math.round(main * dayCardioShare);
      const strengthMin = main - cardioMin;
      const template = TEMPLATES[s % TEMPLATES.length];
      const blocks = [warmupBlock(profile, warm, rand)];
      if (strengthMin >= 8) { blocks.push(strengthBlock(profile, strengthMin, template, used, rand, ctx)); if (!cardioFocus) s++; }
      const cb = cardioBlock(profile, cardioMin, d, rand);
      if (cb) blocks.push(cb);
      blocks.push(cooldownBlock(profile, cool, rand, usedMobility));
      days.push({
        name: cardioFocus ? 'Cardio & mobility' : template.name,
        focus: cardioFocus ? 'cardio' : 'strength',
        minutes: T, blocks,
      });
    }
    return days;
  }

  const WEEK_PLAN = [
    { focus: 'Learn the moves', note: 'Pick loads that feel easy-to-moderate. Technique first.' },
    { focus: 'Add reps', note: 'Same loads as week 1 - try to add 1-2 reps to each set.' },
    { focus: 'Push', note: 'One extra set on your first two lifts. If you hit the top of the rep range on every set, go up 5-10% in load.' },
    { focus: 'Deload', note: 'One fewer set and easier cardio. You should finish feeling fresh, then start a new block.' },
  ];

  function applyWeek(days, w) {
    return days.map((day) => {
      const copy = JSON.parse(JSON.stringify(day));
      copy.blocks.forEach((b) => {
        if (b.type !== 'strength') return;
        b.items.forEach((it, i) => {
          if (w === 2 && i < 2) it.sets += 1;
          if (w === 3) it.sets = Math.max(1, it.sets - 1);
        });
      });
      return copy;
    });
  }

  function guidance(profile, days) {
    const hr = heartRate(profile.age);
    const tips = [];
    const cardioMin = days.reduce((sum, d) => sum + d.blocks.filter((b) => b.type === 'cardio').reduce((a, b) => a + b.minutes, 0), 0);
    tips.push(`Heart rate: estimated max ${hr.max} bpm. Easy ${hr.easy}, moderate ${hr.moderate}, hard ${hr.hard}.`);
    tips.push(`This plan has about ${cardioMin} min of cardio per week. General health guidelines suggest 150 min of moderate activity weekly - brisk walks on off days close the gap.`);
    tips.push('Progression rule: when every set reaches the top of the rep range with good form, increase the load 5-10% next session.');
    if ((profile.otherGoals || []).concat(profile.primaryGoal).includes('fatLoss')) tips.push('Fat loss comes mostly from eating; training keeps muscle while you lose. Aim for slow, steady change and track body weight weekly, not daily.');
    if (profile.age >= 60) tips.push('Balance work is built into your warm-ups. Keep a wall or counter within reach.');
    const { bmi } = bodyStats(profile);
    if (bmi != null && bmi >= 30) tips.push(`With your height and weight (BMI ${bmi}), the plan keeps cardio low-impact - bike, elliptical and walking rather than jumping or running - which is easier on knees and hips while you build up. BMI is only a rough guide; it can't tell muscle from fat.`);
    else if (bmi != null && bmi < 18.5) tips.push(`With your height and weight (BMI ${bmi}), the plan leans toward strength and trims cardio so you have energy to build muscle. Eat enough to recover${(profile.otherGoals || []).concat(profile.primaryGoal).includes('fatLoss') ? ', and talk with a doctor before aiming to lose weight' : ''}.`);
    else if (bmi == null) tips.push('Add your height in your profile so the plan can take your build into account.');
    if ((profile.limitations || []).length) tips.push(`Exercises that commonly aggravate ${profile.limitations.join(', ')} were left out. Pain (not effort) is a signal to stop and swap the exercise.`);
    tips.push('Leave at least one rest day between strength days. If you have a medical condition or are new to exercise, check with your doctor first.');
    return tips;
  }

  const BLOCK_WEEKS = WEEK_PLAN.length;
  const weekObj = (days, i, extra) => Object.assign({ week: i + 1, focus: WEEK_PLAN[i].focus, note: WEEK_PLAN[i].note, days: applyWeek(days, i) }, extra);

  /** A new 4-week block. Only week 1 is built unless opts.weeks asks for more; later weeks come from generateNextWeek(). */
  function generateProgram(profile, opts) {
    opts = opts || {};
    const seed = opts.seed || 1;
    const rand = rng(seed);
    const review = opts.review || null; // result of analyze(); makes the new block build on logged history
    const days = baseWeek(profile, rand, review);
    const n = clamp(Number(opts.weeks) || 1, 1, BLOCK_WEEKS);
    return {
      changes: review ? review.changes : [],
      id: `p-${seed}-${Date.now().toString(36)}`,
      seed,
      weekly: true,
      blockWeeks: BLOCK_WEEKS,
      createdAt: new Date().toISOString(),
      summary: goalShares(profile),
      weeks: WEEK_PLAN.slice(0, n).map((_, i) => weekObj(days, i)),
      guidance: guidance(profile, days),
    };
  }

  const FEELING = {
    easy: { adj: 1, text: 'Week felt too easy: one more set per lift.' },
    right: { adj: 0, text: 'Week felt about right: same volume, loads move up where you earned it.' },
    hard: { adj: -1, text: 'Week felt too hard: one fewer set per lift.' },
  };

  /** Build the next week of a block from what happened: logged sets and cardio, swaps, and how the week felt.
   *  Returns the week object to append, or null when the block already has all its weeks. */
  function generateNextWeek(profile, program, logs, opts) {
    opts = opts || {};
    const n = program.weeks.length;
    if (n >= (program.blockWeeks || BLOCK_WEEKS)) return null;
    const rv = analyze(profile, program, logs, { bodyweight: opts.bodyweight, now: opts.now });
    const feel = FEELING[opts.feeling] || null;
    const ctx = Object.assign({}, rv, {
      setsAdj: clamp(rv.setsAdj + (feel ? feel.adj : 0), -1, 1),
      keep: rv.keep.slice(), avoid: rv.avoid.slice(), prefer: rv.prefer.slice(),
    });
    // Stay with this block's exercises (progressive overload), honour swaps kept from earlier weeks.
    const keptNamed = {};
    program.weeks[n - 1].days.forEach((d) => d.blocks.forEach((b) => b.items.forEach((it) => {
      if (!it.track) return;
      if (it.swapKeep && it.swappedFrom) {
        if (it.named) { keptNamed[it.swappedFrom] = it; ctx.prefer.push(it.swappedFrom); } // keep its slot, then put it back below
        else { ctx.avoid.push(it.swappedFrom); ctx.prefer.push(it.id); }
      }
      if (!ctx.avoid.includes(it.id)) ctx.keep.push(it.id);
    })));
    const days = baseWeek(profile, rng((program.seed || 1) * 31 + n), ctx);
    days.forEach((d) => d.blocks.forEach((b) => b.items.forEach((it, k) => {
      const named = keptNamed[it.id];
      if (named) b.items[k] = Object.assign({}, it, { id: named.id, name: named.name, note: named.note, named: true, loaded: false, target: null, swappedFrom: named.swappedFrom, swappedFromName: named.swappedFromName, swapKeep: true });
    })));
    const changes = (feel ? [feel.text] : []).concat(rv.changes);
    return weekObj(days, n, {
      changes, builtAt: new Date().toISOString(),
      feedback: { feeling: opts.feeling || null, note: String(opts.note || '').slice(0, 300), early: !!opts.early },
    });
  }

  /** Alternatives for swapping one strength exercise (same movement pattern). */
  function alternatives(profile, pattern, excludeIds) {
    return available(profile, (x) => x.pattern === pattern && (x.cat === 'strength' || x.cat === 'core') && !excludeIds.includes(x.id));
  }

  // ---------------------------------------------------------------------------
  // Progress review: reads a profile's workout logs and produces updates.
  //   - per exercise: move load up / hold / back off, progress to a harder version, or swap if skipped
  //   - per block: volume change from effort ratings, adherence and body-weight notes
  // The result can be passed to generateProgram(profile, { review }) to build the next block from history.
  // ---------------------------------------------------------------------------
  function parseRange(dose) {
    const m = /(\d+)-(\d+)/.exec(dose || '');
    return m ? { lo: Number(m[1]), hi: Number(m[2]) } : null;
  }

  function analyze(profile, program, logs, opts) {
    opts = opts || {};
    const now = opts.now || Date.now();
    const units = profile.units || 'lb';
    const step = units === 'kg' ? 1 : 2.5;
    const roundLoad = (v) => Math.max(step, Math.round(v / step) * step);
    const byId = {}; EXERCISES.forEach((x) => { byId[x.id] = x; });

    const planned = {};
    if (program && program.weeks.length) program.weeks[program.weeks.length - 1].days.forEach((d) => d.blocks.forEach((b) => b.items.forEach((it) => { if (it.track) planned[it.id] = it; })));

    // Collect history per exercise (logs are oldest first).
    const ex = {};
    logs.forEach((l) => l.blocks.forEach((b) => b.items.forEach((it) => {
      if (!it.sets) return;
      const r = ex[it.id] || (ex[it.id] = { id: it.id, name: it.name, sessions: 0, skipped: 0, history: [] });
      const done = it.sets.filter((s) => s.done);
      if (!done.length) { r.skipped++; return; }
      r.sessions++; r.skipped = 0;
      r.history.push({ date: l.date, dose: it.dose, sets: done.map((s) => ({
        weight: Number(s.weight) || 0, reps: Number(s.reps) || 0,
        sugWeight: Number(s.sugWeight) || 0, sugReps: Number(s.sugReps) || 0, // what the app suggested for this set
      })) });
    })));

    function suggest(r) {
      if (r.skipped >= 2) return { type: 'swap', text: 'Skipped the last two times - swap it for something you will do.' };
      if (!r.history.length) return { type: 'none', text: '' };
      const last = r.history[r.history.length - 1];
      const dose = (planned[r.id] || {}).dose || last.dose;
      const range = parseRange(dose);
      const reps = last.sets.map((s) => s.reps).filter((n) => n > 0);
      const weight = Math.max(0, ...last.sets.map((s) => s.weight));
      const assisted = byId[r.id] && byId[r.id].assist;
      // Suggested vs. actual: did they go heavier or lighter than the app proposed?
      const sugW = Math.max(0, ...last.sets.map((s) => s.sugWeight));
      r.last = { date: last.date, weight, reps: reps.join(', '), minReps: reps.length ? Math.min(...reps) : 0, sugWeight: sugW, sugReps: last.sets[0].sugReps || 0 };
      if (!range || !reps.length) return { type: 'none', text: 'Log reps to get a suggestion.' };
      const unit = /sec/.test(dose) ? 'sec' : 'reps';

      if (assisted && weight > 0) { // weight helps you: less weight = progress
        if (reps.length >= 2 && reps.every((n) => n >= range.hi)) { const next = Math.max(0, weight - 2 * step); return { type: 'increase', target: next, text: `All sets reached ${range.hi} reps: use less help, ${next} ${units}.` }; }
        if (reps.some((n) => n < range.lo)) { const next = weight + 2 * step; return { type: 'decrease', target: next, text: `Fell short of ${range.lo} reps: add a little help, ${next} ${units}.` }; }
        return { type: 'hold', target: weight, text: `Stay at ${weight} ${units} of help and add a rep per set.` };
      }
      if (reps.length >= 2 && reps.every((n) => n >= range.hi)) {
        if (weight > 0) {
          const beat = sugW > 0 && weight > sugW; // chose more than suggested and still hit every rep
          const next = Math.max(roundLoad(weight * (beat ? 1.1 : 1.05)), weight + step);
          return { type: 'increase', target: next, text: beat
            ? `You went above the suggested ${sugW} ${units} and still reached ${range.hi} ${unit} on every set: jump to ${next} ${units}.`
            : `All sets reached ${range.hi} ${unit}: move up to ${next} ${units}.` };
        }
        const cur = byId[r.id];
        const harder = cur && available(profile, (x) => x.pattern === cur.pattern && x.cat === cur.cat && x.id !== cur.id &&
          (x.level > cur.level || (x.needs.length > 0 && cur.needs.length === 0))).sort((a, b) => a.level - b.level)[0];
        if (harder) return { type: 'harder', replaceWith: harder.id, text: `All sets reached ${range.hi} ${unit}: progress to ${harder.name}.` };
        return { type: 'hold', text: `All sets reached ${range.hi} ${unit}: add a set or slow each rep down.` };
      }
      if (reps.some((n) => n < range.lo)) {
        if (weight > step) {
          let next = roundLoad(weight * 0.9); if (next >= weight) next = weight - step;
          return { type: 'decrease', target: next, text: `Fell short of ${range.lo} ${unit}: drop to ${next} ${units} and build back up.` };
        }
        return { type: 'hold', text: `Below ${range.lo} ${unit} for now: keep practising it, or swap for an easier version.` };
      }
      if (sugW > 0 && weight > 0 && weight < sugW) {
        return { type: 'hold', target: weight, text: `You chose ${weight} ${units} instead of the suggested ${sugW}: staying at ${weight} until every set reaches ${range.hi} ${unit}.` };
      }
      return { type: 'hold', target: weight || null, text: weight ? `Stay at ${weight} ${units} and add a rep per set.` : 'Add a rep per set.' };
    }

    const keep = [], avoid = [], prefer = [], targets = {}, changes = [];
    Object.values(ex).forEach((r) => {
      r.inProgram = !!planned[r.id];
      const s = r.suggestion = suggest(r);
      if (s.target != null) targets[r.id] = s.target;
      if (s.type === 'swap') { avoid.push(r.id); if (r.inProgram) changes.push(`${r.name}: replaced, it was being skipped.`); }
      else if (s.type === 'harder') {
        avoid.push(r.id); prefer.push(s.replaceWith);
        if (r.inProgram) changes.push(`${r.name} -> ${byId[s.replaceWith].name}: you outgrew the easier version.`);
      } else if (r.history.length) {
        keep.push(r.id);
        if (r.inProgram && s.type === 'increase') changes.push(`${r.name}: start at ${s.target} ${units} (up from ${r.last.weight}).`);
        if (r.inProgram && s.type === 'decrease') changes.push(`${r.name}: start at ${s.target} ${units} (down from ${r.last.weight}).`);
      }
    });

    // Swaps: an exercise swapped out and kept for the block, or swapped out twice, is treated as not available.
    const swappedOut = {};
    logs.forEach((l) => l.blocks.forEach((b) => b.items.forEach((it) => {
      if (!it.swappedFrom) return;
      const o = swappedOut[it.swappedFrom] || (swappedOut[it.swappedFrom] = { count: 0, kept: false, to: it.id, name: it.swappedFromName || it.swappedFrom });
      o.count++; o.kept = o.kept || !!it.swapKeep; o.to = it.id;
    })));
    Object.entries(swappedOut).forEach(([from, o]) => {
      if (!(o.kept || o.count >= 2) || avoid.includes(from)) return;
      avoid.push(from);
      if (byId[o.to]) prefer.push(o.to);
      changes.push(`${o.name}: left out (you swapped it out${o.count >= 2 ? ' ' + o.count + ' times' : ''}).`);
    });

    // Block-level signals
    const notes = [];
    const blockLogs = program ? logs.filter((l) => l.programId === program.id) : [];
    const weeksElapsed = program ? clamp(Math.ceil((now - new Date(program.createdAt).getTime()) / (7 * 864e5)), 1, 4) : 1;
    const expected = (Number(profile.daysPerWeek) || 3) * weeksElapsed;
    const planLogs = logs.filter((l) => l.kind !== 'activity');
    const rpes = planLogs.slice(-3).map((l) => Number(l.rpe)).filter((n) => n > 0);
    const avgRpe = rpes.length ? Math.round((rpes.reduce((a, b) => a + b, 0) / rpes.length) * 10) / 10 : null;
    let setsAdj = 0;
    if (rpes.length >= 3 && avgRpe >= 9) {
      setsAdj = -1;
      notes.push(`Your last 3 sessions averaged ${avgRpe}/10 effort. The next block removes one set per lift so you recover better.`);
      changes.push('One fewer set per lift (sessions were rated very hard).');
    } else if (rpes.length >= 3 && avgRpe <= 4) {
      setsAdj = 1;
      notes.push(`Your last 3 sessions averaged ${avgRpe}/10 effort. The next block adds one set per lift.`);
      changes.push('One more set per lift (sessions were rated easy).');
    }
    // Extra work the person asked for or reported on top of the plan
    const recent = planLogs.slice(-3);
    const withExtra = recent.filter((l) => l.blocks.some((b) => b.type !== 'cardio' && b.items.some((it) => it.extra || it.custom))).length;
    if (recent.length >= 2 && withExtra >= 2 && setsAdj === 0 && !(avgRpe >= 9)) {
      setsAdj = 1;
      notes.push(`You added extra work in ${withExtra} of your last ${recent.length} sessions. The next block adds one set per lift so the plan matches what you do.`);
      changes.push('One more set per lift (you kept adding extra work).');
    }
    // Cardio: planned minutes vs. what was actually done (extra cardio counts toward "done").
    const cardioLogs = planLogs.map((l) => {
      const planned = l.blocks.filter((b) => b.type === 'cardio' && b.log && !b.extra);
      const ticked = l.blocks.filter((b) => b.type === 'cardio' && b.log && b.log.done);
      if (!planned.length || !ticked.length) return null;
      const plan = planned.reduce((a, b) => a + (Number(b.log.sugMin) || 0), 0);
      const did = ticked.reduce((a, b) => a + (Number(b.log.min) || 0), 0);
      return plan > 0 ? { date: l.date, plan, did, ratio: did / plan } : null;
    }).filter(Boolean).slice(-3);
    let cardioAdj = 0;
    if (cardioLogs.length >= 2) {
      const avgPlan = Math.round(cardioLogs.reduce((a, c) => a + c.plan, 0) / cardioLogs.length);
      const avgDid = Math.round(cardioLogs.reduce((a, c) => a + c.did, 0) / cardioLogs.length);
      if (cardioLogs.every((c) => c.ratio >= 1.1)) {
        cardioAdj = 1;
        notes.push(`You have been doing more cardio than planned (about ${avgDid} min vs. ${avgPlan} planned). The next block gives cardio a bigger share of each session.`);
        changes.push('More cardio time per session (you kept doing more than planned).');
      } else if (cardioLogs.filter((c) => c.ratio <= 0.85).length >= 2) {
        cardioAdj = -1;
        notes.push(`Cardio has come up short in recent sessions (about ${avgDid} min vs. ${avgPlan} planned). The next block trims it so it fits. If time is the problem rather than energy, a shorter session length in your profile may suit you better.`);
        changes.push('Less cardio time per session (recent sessions fell short).');
      }
    }
    const cardio = { recent: cardioLogs, last: cardioLogs[cardioLogs.length - 1] || null };
    const activeMinutes7d = logs.filter((l) => now - new Date(l.date + 'T12:00:00').getTime() <= 7 * 864e5).reduce((a, l) => a + (Number(l.minutes) || 0), 0);
    if (weeksElapsed >= 2 && blockLogs.length / expected < 0.6) {
      notes.push(`You have logged ${blockLogs.length} of ${expected} planned sessions this block. If the schedule is the obstacle, try fewer days or shorter sessions in your profile - a plan you finish beats a bigger one you skip.`);
    }
    if (profile.experience === 'beginner' && planLogs.length >= 24) {
      notes.push('You have logged 24+ sessions. Consider changing your experience to Intermediate in your profile to unlock harder exercises.');
    }
    const goals = (profile.otherGoals || []).concat(profile.primaryGoal);
    const bw = (opts.bodyweight || []).filter((b) => now - new Date(b.date + 'T12:00:00').getTime() <= 28 * 864e5);
    if (goals.includes('fatLoss') && bw.length >= 2) {
      const first = bw[0], last = bw[bw.length - 1];
      const days = (new Date(last.date) - new Date(first.date)) / 864e5;
      if (days >= 14) {
        const perWeekPct = ((last.value - first.value) / first.value) * 100 / (days / 7);
        if (perWeekPct > -0.1) notes.push(`Body weight has been flat for about ${Math.round(days / 7)} weeks. The easiest lever is a 20-30 min walk on your off days.`);
        else if (perWeekPct < -1) notes.push('You are losing more than about 1% of body weight per week. That pace is hard to sustain - make sure you are eating enough to recover.');
      }
    }

    return {
      exercises: ex, notes, avgRpe, setsAdj, cardioAdj, cardio, activeMinutes7d,
      adherence: { done: blockLogs.length, expected, weeksElapsed },
      keep, avoid, prefer, targets, changes,
    };
  }

  /** Weight and reps to pre-fill for one exercise in today's workout, from its review record (may be undefined). */
  function suggestFor(item, r) {
    const range = parseRange(item.dose);
    const isTime = /sec/.test(item.dose || '');
    const s = r && r.suggestion; const last = r && r.last;
    let weight = '';
    if (s && s.target != null) weight = s.target;
    else if (last && last.weight) weight = last.weight;
    else if (item.target != null) weight = item.target;
    let reps = range ? range.lo : '';
    if (range && last && last.minReps && s && s.type === 'hold') reps = clamp(last.minReps + (isTime ? 5 : 1), 1, range.hi);
    return { weight, reps };
  }

  /** "I want to do more": one extra item of the requested kind that is not already in the session. */
  function extraItem(profile, kind, ctx, rand) {
    rand = rand || Math.random;
    const exclude = (ctx && ctx.exclude) || []; const patterns = (ctx && ctx.patterns) || [];
    const one = (pool) => (pool.length ? pool[Math.floor(rand() * pool.length)] : null);
    if (kind === 'strength' || kind === 'core') {
      let pool = available(profile, (x) => x.cat === kind && !exclude.includes(x.id));
      const fresh = pool.filter((x) => !patterns.includes(x.pattern));
      if (fresh.length) pool = fresh;
      const ex = one(pool); if (!ex) return null;
      const p = prescription(profile);
      return { id: ex.id, name: ex.name, pattern: ex.pattern, track: true, extra: true, sets: 2, dose: doseText(ex, p), rest: 45, note: ex.cue, target: null,
        loaded: isLoaded(ex), assist: !!ex.assist };
    }
    if (kind === 'cardio') {
      const machines = cardioMachines(profile);
      if (machines.length) return { id: 'extra-cardio', name: MACHINE_NAMES[machines[0]] + ': easy pace', dose: '10 min', note: 'Conversational pace, about ' + heartRate(profile.age).easy + '.', extra: true, minutes: 10 };
      const ex = one(available(profile, (x) => x.cat === 'cardio' && !exclude.includes(x.id))); if (!ex) return null;
      return { id: ex.id, name: ex.name, dose: '5 x (40 sec on / 20 sec off)', note: ex.cue, extra: true, minutes: 5 };
    }
    if (kind === 'mobility') {
      const ex = one(available(profile, (x) => x.cat === 'mobility' && !exclude.includes(x.id))); if (!ex) return null;
      return { id: ex.id, name: ex.name, dose: ex.dose === 'side' ? '60 sec / side' : '90 sec', note: ex.cue, extra: true, minutes: 2 };
    }
    return null;
  }

  function swapItem(profile, item, replacement) {
    const p = prescription(profile);
    return Object.assign({}, item, {
      id: replacement.id, name: replacement.name, note: replacement.cue, dose: doseText(replacement, p),
      loaded: isLoaded(replacement), assist: !!replacement.assist, target: null,
    });
  }

  /** Exercises that use one piece of equipment (even one not in the profile), same movement first. */
  function equipmentSwapOptions(profile, pattern, key, excludeIds) {
    const withKey = Object.assign({}, profile, { equipment: (profile.equipment || []).concat(key) });
    const uses = (x) => x.needs.includes(key) || (x.needs.includes('weights') && (key === 'dumbbells' || key === 'kettlebells'));
    const pool = available(withKey, (x) => (x.cat === 'strength' || x.cat === 'core') && uses(x) && !(excludeIds || []).includes(x.id));
    const same = pool.filter((x) => x.pattern === pattern);
    return { same, other: pool.filter((x) => x.pattern !== pattern) };
  }

  /** A user-named replacement ("Hack squat", "Outdoor walk"): tracked like any other exercise, by name. */
  function namedItem(item, name) {
    const clean = String(name || '').trim().slice(0, 60);
    const slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'exercise';
    return Object.assign({}, item, { id: 'named-' + slug, name: clean, named: true, note: 'Your own exercise.', loaded: false, assist: false, target: null });
  }

  return { generateProgram, generateNextWeek, WEEK_PLAN, BLOCK_WEEKS, analyze, suggestFor, extraItem, equipmentSwapOptions, namedItem, bodyStats, cardioMachines, CARDIO_MACHINES, MACHINE_NAMES, available, alternatives, swapItem, goalShares, prescription, heartRate, hasEquipment };
});
