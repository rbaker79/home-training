/* Exercise library.
 * Each exercise: { id, name, cat, pattern, needs, level, caution, impact, dose, cue }
 *   cat      strength | core | cardio | mobility | warmup | balance
 *   pattern  movement pattern used by the generator to build balanced days
 *   needs    equipment keys that must ALL be available. Special keys:
 *              "weights" = dumbbells OR kettlebells
 *   level    1 beginner, 2 intermediate, 3 advanced
 *   caution  limitations for which this exercise is skipped (knees, back, shoulders, wrists, balance)
 *   impact   true = jumping / high impact (skipped for 50+, knee issues, beginners)
 *   dose     "reps" (default) | "side" (reps per side) | "time" (seconds hold) | "carry"
 *   iso      single-joint machine move: chosen after compound moves for the same pattern
 *   assist   the weight helps you (assisted pull-up): less weight = harder
 * To add an exercise, append a line below - the generator picks it up automatically.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HT = Object.assign(root.HT || {}, factory());
})(typeof self !== 'undefined' ? self : this, function () {
  const list = [];
  function e(id, name, cat, pattern, needs, level, cue, o) {
    list.push(Object.assign({ id, name, cat, pattern, needs, level, cue, caution: [], impact: false, dose: 'reps' }, o || {}));
  }

  // ---- Squat
  e('sit-to-stand', 'Sit-to-stand (box squat)', 'strength', 'squat', [], 1, 'Sit back to a chair or bench, stand without using your hands.');
  e('band-squat', 'Banded squat', 'strength', 'squat', ['bands'], 1, 'Stand on the band, handles at shoulders, sit between your hips.');
  e('goblet-squat', 'Goblet squat', 'strength', 'squat', ['weights'], 1, 'Hold one weight at your chest, elbows down, chest tall.');
  e('tempo-goblet-squat', 'Tempo goblet squat (3 sec down)', 'strength', 'squat', ['weights'], 2, 'Lower for a slow 3-count, pause, drive up.');
  e('db-front-squat', 'Dumbbell front squat', 'strength', 'squat', ['dumbbells'], 2, 'Dumbbells racked on shoulders, elbows forward.');
  e('wall-sit', 'Wall sit', 'strength', 'squat', [], 1, 'Back flat on the wall, thighs near parallel.', { dose: 'time', caution: ['knees'] });

  // ---- Hinge
  e('glute-bridge', 'Glute bridge', 'strength', 'hinge', [], 1, 'Heels close, squeeze glutes, ribs down at the top.');
  e('band-pull-through', 'Band pull-through', 'strength', 'hinge', ['bands'], 1, 'Anchor the band low behind you, push hips back then snap forward.');
  e('kb-deadlift', 'Kettlebell / dumbbell deadlift', 'strength', 'hinge', ['weights'], 1, 'Weight between feet, flat back, push the floor away.');
  e('rdl', 'Romanian deadlift', 'strength', 'hinge', ['weights'], 2, 'Soft knees, slide weights down thighs, feel hamstrings.', { caution: ['back'] });
  e('hip-thrust', 'Bench hip thrust', 'strength', 'hinge', ['bench', 'weights'], 2, 'Upper back on the bench, weight on hips, full lockout.');
  e('kb-swing', 'Kettlebell swing', 'strength', 'hinge', ['kettlebells'], 2, 'Hike and snap the hips; arms are just ropes.', { caution: ['back'] });
  e('single-leg-rdl', 'Single-leg Romanian deadlift', 'strength', 'hinge', ['weights'], 3, 'Hips square, reach the back leg long.', { dose: 'side', caution: ['back', 'balance'] });

  // ---- Lunge / single leg
  e('side-leg-raise', 'Side-lying leg raise', 'strength', 'lunge', [], 1, 'Top leg long, lift from the hip, no rolling back.', { dose: 'side' });
  e('band-lateral-walk', 'Band lateral walk', 'strength', 'lunge', ['bands'], 1, 'Band around legs, stay low, small controlled steps.', { dose: 'side' });
  e('step-up', 'Bench step-up', 'strength', 'lunge', ['bench'], 1, 'Whole foot on the bench, stand tall, lower slowly.', { dose: 'side', caution: ['knees', 'balance'] });
  e('reverse-lunge', 'Reverse lunge', 'strength', 'lunge', [], 1, 'Step back, front shin vertical, push through front heel.', { dose: 'side', caution: ['knees'] });
  e('split-squat', 'Dumbbell split squat', 'strength', 'lunge', ['weights'], 2, 'Staggered stance, drop straight down.', { dose: 'side', caution: ['knees'] });
  e('lateral-lunge', 'Lateral lunge', 'strength', 'lunge', [], 2, 'Step wide, sit into one hip, other leg straight.', { dose: 'side', caution: ['knees'] });
  e('bulgarian-split-squat', 'Bulgarian split squat', 'strength', 'lunge', ['bench', 'weights'], 3, 'Rear foot on bench, torso slightly forward.', { dose: 'side', caution: ['knees', 'balance'] });

  // ---- Horizontal push
  e('wall-push-up', 'Wall push-up', 'strength', 'pushH', [], 1, 'Body in one line, chest to the wall.');
  e('incline-push-up', 'Incline push-up (hands on bench)', 'strength', 'pushH', ['bench'], 1, 'Body straight, elbows about 45 degrees.');
  e('band-chest-press', 'Band chest press', 'strength', 'pushH', ['bands'], 1, 'Band anchored behind you, press and reach.');
  e('floor-press', 'Dumbbell floor press', 'strength', 'pushH', ['weights'], 1, 'Lying on the floor, elbows touch down softly, press up.');
  e('db-bench-press', 'Dumbbell bench press', 'strength', 'pushH', ['bench', 'dumbbells'], 1, 'Shoulder blades pinned, forearms vertical.');
  e('push-up', 'Push-up', 'strength', 'pushH', [], 2, 'Rigid plank, chest to floor, full lockout.', { caution: ['wrists'] });
  e('incline-db-press', 'Incline dumbbell press', 'strength', 'pushH', ['bench', 'dumbbells'], 2, 'Bench at about 30 degrees, press up and slightly in.');

  // ---- Vertical push / shoulders
  e('lateral-raise', 'Dumbbell lateral raise', 'strength', 'pushV', ['dumbbells'], 1, 'Light weight, lead with elbows to shoulder height.');
  e('band-overhead-press', 'Band overhead press', 'strength', 'pushV', ['bands'], 1, 'Stand on band, ribs down, press straight up.', { caution: ['shoulders'] });
  e('db-overhead-press', 'Dumbbell overhead press', 'strength', 'pushV', ['weights'], 2, 'Squeeze glutes, press without leaning back.', { caution: ['shoulders'] });
  e('half-kneeling-press', 'Half-kneeling single-arm press', 'strength', 'pushV', ['weights'], 2, 'One knee down, press on the same side as the down knee.', { dose: 'side', caution: ['shoulders'] });
  e('pike-push-up', 'Pike push-up', 'strength', 'pushV', [], 3, 'Hips high, lower the crown of your head between hands.', { caution: ['shoulders', 'wrists'] });

  // ---- Horizontal pull
  e('prone-yt', 'Prone Y-T raise', 'strength', 'pullH', [], 1, 'Face down, thumbs up, lift arms into a Y then a T.');
  e('band-row', 'Band seated row', 'strength', 'pullH', ['bands'], 1, 'Sit tall, pull elbows past ribs, pause.');
  e('band-face-pull', 'Band face pull', 'strength', 'pullH', ['bands'], 1, 'Pull to eyebrows, elbows high, thumbs back.');
  e('one-arm-row', 'One-arm dumbbell row', 'strength', 'pullH', ['weights'], 1, 'Hand on bench or thigh, pull to hip pocket.', { dose: 'side' });
  e('chest-supported-row', 'Chest-supported dumbbell row', 'strength', 'pullH', ['bench', 'dumbbells'], 1, 'Chest on an incline bench, row both sides.');
  e('bent-over-row', 'Bent-over dumbbell row', 'strength', 'pullH', ['weights'], 2, 'Hinge to 45 degrees, flat back, row to ribs.', { caution: ['back'] });

  // ---- Vertical pull
  e('band-pulldown', 'Band lat pulldown', 'strength', 'pullV', ['bands'], 1, 'Band anchored high, pull elbows to back pockets.');
  e('dead-hang', 'Dead hang', 'strength', 'pullV', ['pullupBar'], 1, 'Hang with active shoulders, long neck.', { dose: 'time', caution: ['shoulders'] });
  e('db-pullover', 'Dumbbell pullover', 'strength', 'pullV', ['bench', 'dumbbells'], 2, 'Arms nearly straight, reach back then pull over chest.', { caution: ['shoulders'] });
  e('assisted-pull-up', 'Band-assisted pull-up', 'strength', 'pullV', ['pullupBar', 'bands'], 2, 'Band under knee or foot, chest to bar.', { caution: ['shoulders'] });
  e('pull-up', 'Pull-up / chin-up', 'strength', 'pullV', ['pullupBar'], 3, 'Full hang to chin over bar, no kipping.', { caution: ['shoulders'] });

  // ---- Carry
  e('farmer-carry', 'Farmer carry', 'strength', 'carry', ['weights'], 1, 'A weight in each hand, walk tall, short steps.', { dose: 'carry' });
  e('suitcase-carry', 'Suitcase carry (one side)', 'strength', 'carry', ['weights'], 2, 'One weight, do not lean - switch hands halfway.', { dose: 'carry' });

  // ---- Core
  e('dead-bug', 'Dead bug', 'core', 'core', [], 1, 'Low back heavy on the floor, opposite arm and leg reach.', { dose: 'side' });
  e('bird-dog', 'Bird dog', 'core', 'core', [], 1, 'Reach long, hips level, pause 2 seconds.', { dose: 'side' });
  e('front-plank', 'Forearm plank', 'core', 'core', [], 1, 'Elbows under shoulders, squeeze glutes.', { dose: 'time' });
  e('pallof-press', 'Pallof press', 'core', 'core', ['bands'], 1, 'Band at chest height to your side, press out and resist rotation.', { dose: 'side' });
  e('side-plank', 'Side plank', 'core', 'core', [], 2, 'Elbow under shoulder, hips high.', { dose: 'time', caution: ['shoulders'] });
  e('hanging-knee-raise', 'Hanging knee raise', 'core', 'core', ['pullupBar'], 3, 'No swinging, knees above hips.', { caution: ['shoulders'] });

  // ---- Balance
  e('single-leg-stand', 'Single-leg stand', 'balance', 'balance', [], 1, 'Near a wall or counter, stand on one leg.', { dose: 'time' });
  e('tandem-walk', 'Heel-to-toe walk', 'balance', 'balance', [], 1, 'Walk a straight line, heel touching toe.', { dose: 'time' });

  // ---- Cardio without a machine
  e('march', 'March in place', 'cardio', 'cardio', [], 1, 'Pump the arms, lift knees to hip height if comfortable.', { dose: 'time' });
  e('step-touch', 'Side step-touch with arm reach', 'cardio', 'cardio', [], 1, 'Wide side steps, reach overhead.', { dose: 'time' });
  e('shadow-box', 'Shadow boxing', 'cardio', 'cardio', [], 1, 'Light feet, jab-cross, rotate the hips.', { dose: 'time' });
  e('cardio-step-up', 'Fast step-ups', 'cardio', 'cardio', ['bench'], 1, 'Low step, quick rhythm, switch lead leg halfway.', { dose: 'time', caution: ['knees', 'balance'] });
  e('squat-to-press', 'Light squat-to-press', 'cardio', 'cardio', ['weights'], 2, 'Light weights, squat then press in one smooth move.', { dose: 'time', caution: ['shoulders'] });
  e('kb-swing-cardio', 'Kettlebell swing intervals', 'cardio', 'cardio', ['kettlebells'], 2, 'Crisp hip snap, stop when form slows.', { dose: 'time', caution: ['back'] });
  e('jumping-jacks', 'Jumping jacks', 'cardio', 'cardio', [], 2, 'Soft landings.', { dose: 'time', impact: true });
  e('high-knees', 'High knees', 'cardio', 'cardio', [], 2, 'Tall posture, quick feet.', { dose: 'time', impact: true });
  e('burpee', 'Burpee', 'cardio', 'cardio', [], 3, 'Step or jump back, chest tall on the way up.', { dose: 'time', impact: true, caution: ['wrists', 'back'] });

  // ---- Warm-up drills
  e('arm-circles', 'Arm circles', 'warmup', 'warmup', [], 1, '10 forward, 10 back, growing bigger.');
  e('hip-circles', 'Standing hip circles', 'warmup', 'warmup', [], 1, 'Hold a wall, draw big circles with the knee.');
  e('leg-swings', 'Leg swings', 'warmup', 'warmup', [], 1, 'Front-to-back, hold something for support.');
  e('easy-squats', 'Easy bodyweight squats', 'warmup', 'warmup', [], 1, 'Slow and shallow at first, deeper each rep.');
  e('band-pull-apart', 'Band pull-apart', 'warmup', 'warmup', ['bands'], 1, 'Straight arms, squeeze shoulder blades.');
  e('inchworm', 'Inchworm walk-out', 'warmup', 'warmup', [], 2, 'Walk hands out to plank and back.', { caution: ['wrists', 'back'] });

  // ---- Mobility / cool-down
  e('cat-cow', 'Cat-cow', 'mobility', 'mobility', [], 1, 'Round and arch slowly with your breath.');
  e('open-book', 'Open-book thoracic rotation', 'mobility', 'mobility', [], 1, 'Side-lying, knees stacked, open the top arm.', { dose: 'side' });
  e('hip-flexor-stretch', 'Half-kneeling hip flexor stretch', 'mobility', 'mobility', [], 1, 'Tuck the pelvis, squeeze the back glute.', { dose: 'side' });
  e('figure-4', 'Figure-4 glute stretch', 'mobility', 'mobility', [], 1, 'On your back, ankle over knee, pull in.', { dose: 'side' });
  e('hamstring-stretch', 'Lying hamstring stretch', 'mobility', 'mobility', [], 1, 'On your back, leg up, use a band or towel.', { dose: 'side' });
  e('childs-pose', "Child's pose", 'mobility', 'mobility', [], 1, 'Knees wide, reach long, breathe into your back.');
  e('doorway-chest', 'Doorway chest stretch', 'mobility', 'mobility', [], 1, 'Forearm on the frame, step through gently.', { dose: 'side' });
  e('ankle-rocks', 'Knee-to-wall ankle rocks', 'mobility', 'mobility', [], 1, 'Heel down, drive the knee toward the wall.', { dose: 'side' });
  e('ninety-ninety', '90/90 hip switches', 'mobility', 'mobility', [], 2, 'Sit tall, rotate knees side to side.', { caution: ['knees'] });
  e('band-pass-through', 'Band shoulder pass-through', 'mobility', 'mobility', ['bands'], 2, 'Wide grip, slow arc overhead and back.', { caution: ['shoulders'] });
  e('worlds-greatest', "World's greatest stretch", 'mobility', 'mobility', [], 2, 'Lunge, elbow to instep, rotate and reach.', { dose: 'side', caution: ['knees', 'wrists'] });

  // ---- Gym machines (Planet Fitness and most gyms). iso = single-joint, picked after compound moves.
  e('leg-press', 'Leg press', 'strength', 'squat', ['legPress'], 1, 'Feet shoulder-width on the platform, lower until knees reach about 90 degrees.');
  e('smith-squat', 'Smith machine squat', 'strength', 'squat', ['smith'], 2, 'Feet slightly in front of the bar, sit down between your hips.');
  e('leg-extension', 'Leg extension', 'strength', 'squat', ['legExtension'], 1, 'Pad on the front of your ankles, straighten slowly, lower for two seconds.', { iso: true });
  e('leg-curl', 'Leg curl', 'strength', 'hinge', ['legCurl'], 1, 'Pad just above your heels, curl back, control the return.', { iso: true });
  e('back-extension', 'Back extension (Roman chair)', 'strength', 'hinge', ['backExtension'], 1, 'Hinge at the hips, rise until your body is in a line, no further.', { caution: ['back'] });
  e('cable-pull-through', 'Cable pull-through', 'strength', 'hinge', ['cable'], 1, 'Rope at the low pulley between your legs, hips back then squeeze forward.');
  e('hip-abduction-machine', 'Hip abduction machine', 'strength', 'lunge', ['hipAbductor'], 1, 'Sit tall, press your knees out against the pads, return slowly.', { iso: true });
  e('smith-split-squat', 'Smith machine split squat', 'strength', 'lunge', ['smith'], 2, 'Staggered stance under the bar, drop the back knee straight down.', { dose: 'side', caution: ['knees'] });
  e('machine-chest-press', 'Chest press machine', 'strength', 'pushH', ['chestPress'], 1, 'Handles at mid-chest, press forward without locking elbows hard.');
  e('pec-deck', 'Pec deck (chest fly)', 'strength', 'pushH', ['pecDeck'], 1, 'Slight bend in the elbows, bring the handles together in front of your chest.', { iso: true, caution: ['shoulders'] });
  e('machine-shoulder-press', 'Shoulder press machine', 'strength', 'pushV', ['shoulderPress'], 1, 'Handles at shoulder height, press up, ribs down.', { caution: ['shoulders'] });
  e('cable-lateral-raise', 'Cable lateral raise', 'strength', 'pushV', ['cable'], 2, 'Low pulley across your body, raise to shoulder height.', { dose: 'side', iso: true });
  e('machine-row', 'Seated row machine', 'strength', 'pullH', ['seatedRow'], 1, 'Chest on the pad, pull elbows back, squeeze shoulder blades.');
  e('cable-row', 'Seated cable row', 'strength', 'pullH', ['cable'], 1, 'Sit tall, pull the handle to your stomach, pause.');
  e('cable-face-pull', 'Cable face pull', 'strength', 'pullH', ['cable'], 1, 'Rope at face height, pull to your eyebrows, elbows high.');
  e('reverse-pec-deck', 'Reverse pec deck (rear delt)', 'strength', 'pullH', ['pecDeck'], 1, 'Face the pad, sweep the handles back with straight-ish arms.', { iso: true });
  e('lat-pulldown', 'Lat pulldown', 'strength', 'pullV', ['latPulldown'], 1, 'Thighs under the pad, pull the bar to your upper chest.');
  e('assisted-pullup-machine', 'Assisted pull-up machine', 'strength', 'pullV', ['assistedPullup'], 1, 'Kneel on the pad; more weight means more help.', { assist: true, caution: ['shoulders'] });
  e('ab-crunch-machine', 'Ab crunch machine', 'core', 'core', ['abCrunch'], 1, 'Curl your ribs toward your hips, no yanking with the arms.');
  e('cable-pallof', 'Cable Pallof press', 'core', 'core', ['cable'], 1, 'Stand side-on to the cable, press out and resist turning.', { dose: 'side' });
  e('cable-woodchop', 'Cable woodchop', 'core', 'core', ['cable'], 2, 'High pulley to opposite hip, rotate through the hips and chest.', { dose: 'side', caution: ['back'] });

  // group: free = free weights & small kit, cardio = cardio machines, machine = gym machines.
  // pf: typically found at Planet Fitness (varies by club - the profile form lets people untick what their club lacks).
  const EQUIPMENT = [
    { key: 'dumbbells', label: 'Dumbbells', group: 'free', pf: true },
    { key: 'kettlebells', label: 'Kettlebells', group: 'free', pf: true },
    { key: 'bands', label: 'Resistance bands', group: 'free', pf: true },
    { key: 'bench', label: 'Bench', group: 'free', pf: true },
    { key: 'pullupBar', label: 'Pull-up bar', group: 'free' },
    { key: 'bike', label: 'Stationary bike', group: 'cardio', cardio: true, pf: true },
    { key: 'treadmill', label: 'Treadmill', group: 'cardio', cardio: true, pf: true },
    { key: 'rower', label: 'Rowing machine', group: 'cardio', cardio: true, pf: true },
    { key: 'elliptical', label: 'Elliptical', group: 'cardio', cardio: true, pf: true },
    { key: 'arcTrainer', label: 'Arc trainer', group: 'cardio', cardio: true, pf: true },
    { key: 'stairClimber', label: 'Stair climber', group: 'cardio', cardio: true, pf: true },
    { key: 'smith', label: 'Smith machine', group: 'machine', pf: true },
    { key: 'legPress', label: 'Leg press', group: 'machine', pf: true },
    { key: 'legExtension', label: 'Leg extension', group: 'machine', pf: true },
    { key: 'legCurl', label: 'Leg curl', group: 'machine', pf: true },
    { key: 'hipAbductor', label: 'Hip abductor / adductor', group: 'machine', pf: true },
    { key: 'chestPress', label: 'Chest press machine', group: 'machine', pf: true },
    { key: 'pecDeck', label: 'Pec deck / rear delt', group: 'machine', pf: true },
    { key: 'shoulderPress', label: 'Shoulder press machine', group: 'machine', pf: true },
    { key: 'latPulldown', label: 'Lat pulldown', group: 'machine', pf: true },
    { key: 'seatedRow', label: 'Seated row machine', group: 'machine', pf: true },
    { key: 'assistedPullup', label: 'Assisted pull-up machine', group: 'machine', pf: true },
    { key: 'cable', label: 'Cable machine', group: 'machine', pf: true },
    { key: 'abCrunch', label: 'Ab crunch machine', group: 'machine', pf: true },
    { key: 'backExtension', label: 'Back extension / Roman chair', group: 'machine', pf: true },
  ];
  const EQUIPMENT_GROUPS = [
    { key: 'free', label: 'Free weights & small equipment' },
    { key: 'cardio', label: 'Cardio machines' },
    { key: 'machine', label: 'Gym machines' },
  ];
  const LIMITATIONS = [
    { key: 'knees', label: 'Knees' },
    { key: 'back', label: 'Lower back' },
    { key: 'shoulders', label: 'Shoulders' },
    { key: 'wrists', label: 'Wrists' },
    { key: 'balance', label: 'Balance' },
  ];
  const GOALS = [
    { key: 'strength', label: 'Build muscle & strength' },
    { key: 'fatLoss', label: 'Lose fat / weight' },
    { key: 'cardio', label: 'Cardio & endurance' },
    { key: 'mobility', label: 'Mobility & general health' },
  ];

  return { EXERCISES: list, EQUIPMENT, EQUIPMENT_GROUPS, LIMITATIONS, GOALS };
});
