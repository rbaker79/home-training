/* How-to content for every exercise in exercises.js, keyed by exercise id.
 *   muscles  what it works
 *   steps    shown as a list in the pop-out and one-per-screen in the step-by-step walkthrough
 *   watch    the most common mistake to avoid
 * tests/generator.test.js checks that every exercise has an entry here.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HT = Object.assign(root.HT || {}, factory());
})(typeof self !== 'undefined' ? self : this, function () {
  const HOWTO = {};
  const t = (id, muscles, steps, watch) => { HOWTO[id] = { muscles, steps, watch }; };

  // ---- Squat
  t('sit-to-stand', 'Thighs, glutes', [
    'Stand in front of a sturdy chair or bench, feet hip-width, arms crossed or reaching forward.',
    'Push your hips back and lower slowly until you are sitting lightly.',
    'Lean your chest slightly forward and press through your whole foot to stand.',
    'Finish tall with hips fully straight. Breathe out as you stand.'],
    'Dropping onto the seat. Control the last few inches.');
  t('band-squat', 'Thighs, glutes', [
    'Stand on the middle of the band, feet shoulder-width. Hold the ends at your shoulders.',
    'Brace your stomach, then sit your hips back and down as if into a chair.',
    'Go as low as you can with heels down and chest up.',
    'Drive up against the band until you stand tall.'],
    'Knees caving inward. Push them out in line with your toes.');
  t('goblet-squat', 'Thighs, glutes, core', [
    'Hold one dumbbell or kettlebell upright against your chest, elbows tucked.',
    'Feet shoulder-width, toes turned out slightly. Take a breath and brace.',
    'Sit down between your hips, keeping the weight close and your chest tall.',
    'When thighs reach about parallel, push the floor away and stand up.'],
    'Heels lifting or chest folding forward. Go only as deep as you can stay upright.');
  t('tempo-goblet-squat', 'Thighs, glutes, core', [
    'Set up as for a goblet squat: weight at the chest, feet shoulder-width.',
    'Lower for a slow count of three.',
    'Pause for one second at the bottom without relaxing.',
    'Stand up at normal speed. Use a lighter weight than your normal goblet squat.'],
    'Rushing the lowering. The slow descent is the whole point.');
  t('db-front-squat', 'Thighs, glutes, upper back', [
    'Clean two dumbbells to your shoulders, one end resting on each shoulder, elbows pointing forward.',
    'Feet shoulder-width. Brace and keep elbows high.',
    'Squat down until thighs are about parallel, torso upright.',
    'Drive up, keeping the elbows from dropping.'],
    'Elbows dropping, which rounds the upper back.');
  t('wall-sit', 'Thighs', [
    'Lean your back flat against a wall and walk your feet out about two foot-lengths.',
    'Slide down until your knees are bent to a comfortable angle, up to 90 degrees.',
    'Keep your weight in your heels and your back pressed to the wall.',
    'Hold, breathing steadily, then push through your heels to slide back up.'],
    'Hands pushing on thighs. Let them hang or cross them on your chest.');

  // ---- Hinge
  t('glute-bridge', 'Glutes, hamstrings', [
    'Lie on your back, knees bent, feet flat and close to your hips.',
    'Flatten your lower back gently and squeeze your glutes.',
    'Lift your hips until shoulders, hips and knees form a line.',
    'Pause one second, then lower slowly.'],
    'Arching the lower back at the top. Lift with the glutes, ribs down.');
  t('band-pull-through', 'Glutes, hamstrings', [
    'Anchor a band low behind you. Face away, straddle it and hold it with both hands between your legs.',
    'Step forward to create tension. Soft knees, feet a little wider than hips.',
    'Push your hips straight back, letting your hands travel between your legs. Back stays flat.',
    'Squeeze your glutes to stand tall. Arms stay relaxed.'],
    'Turning it into a squat. Hips go back, not down.');
  t('kb-deadlift', 'Glutes, hamstrings, back, grip', [
    'Stand with the weight between your feet (or a dumbbell in each hand at your sides).',
    'Push your hips back and bend your knees until you can grip the weight. Back flat, chest proud.',
    'Squeeze the handle, brace, and push the floor away to stand.',
    'Lower by sending the hips back first, keeping the weight close.'],
    'Rounding the back to reach the weight. Raise it on a step if needed.');
  t('rdl', 'Hamstrings, glutes, lower back', [
    'Stand tall holding weights in front of your thighs, knees slightly bent.',
    'Push your hips back and slide the weights down your thighs, back flat.',
    'Stop when you feel a strong stretch in the hamstrings, usually around knee to mid-shin.',
    'Drive your hips forward to stand, squeezing the glutes.'],
    'Weights drifting away from the legs. Keep them brushing your thighs.');
  t('hip-thrust', 'Glutes, hamstrings', [
    'Sit with your shoulder blades against the long edge of the bench, weight resting on your hip crease.',
    'Feet flat, about hip-width, knees bent.',
    'Drive through your heels and lift until your torso is level with your thighs. Chin tucked.',
    'Pause and squeeze, then lower under control.'],
    'Over-arching at the top. Ribs stay down, the movement ends at the hips.');
  t('kb-swing', 'Glutes, hamstrings, core, conditioning', [
    'Stand a foot behind the kettlebell, feet wider than shoulders. Hinge and grip it with both hands.',
    'Hike it back between your legs like snapping a football.',
    'Snap your hips forward hard so the bell floats to chest height. Arms stay loose.',
    'Let it fall, and hinge only when your arms reconnect with your body. Park it in front of you to finish.'],
    'Squatting and lifting with the arms. It is a hip snap, not a front raise.');
  t('single-leg-rdl', 'Hamstrings, glutes, balance', [
    'Stand on one leg holding a weight in the opposite hand. Slight bend in the standing knee.',
    'Hinge forward while the free leg reaches straight back, hips square to the floor.',
    'Lower until your torso and back leg are near parallel to the floor, or as far as balance allows.',
    'Pull yourself back up with the standing-leg glute. Finish all reps, then switch.'],
    'Hip opening out to the side. Point the back toes at the floor.');

  // ---- Lunge / single leg
  t('side-leg-raise', 'Outer hips (glute medius)', [
    'Lie on your side, bottom knee bent for support, top leg straight and in line with your body.',
    'Turn the top toes slightly down.',
    'Lift the top leg to about 45 degrees, leading with the heel.',
    'Lower slowly. Finish all reps, then switch sides.'],
    'Rolling backward or swinging the leg forward.');
  t('band-lateral-walk', 'Outer hips, glutes', [
    'Place a loop band above your knees (easier) or around your ankles (harder).',
    'Sink into a quarter squat, feet hip-width, tension on the band.',
    'Step sideways with one foot, then follow with the other without letting the feet touch.',
    'Take all steps one way, then return. Stay low throughout.'],
    'Rocking the torso side to side. Keep shoulders level.');
  t('step-up', 'Thighs, glutes', [
    'Stand facing the bench. Place one whole foot on it.',
    'Lean slightly forward and push through that heel to stand up on the bench.',
    'Stand fully tall at the top; the trailing foot can tap the bench.',
    'Lower slowly with the same leg, taking about two seconds. Finish reps, then switch.'],
    'Pushing off the floor foot. The top leg does the work.');
  t('reverse-lunge', 'Thighs, glutes', [
    'Stand tall, feet hip-width, hands on hips or holding weights.',
    'Take a long step straight back and land on the ball of the foot.',
    'Lower until the back knee hovers above the floor; front shin stays near vertical.',
    'Push through the front heel to return to standing.'],
    'Front knee collapsing inward. Track it over the middle toes.');
  t('split-squat', 'Thighs, glutes', [
    'Take a long staggered stance, feet hip-width apart like train tracks, weights at your sides.',
    'Keep your torso tall and drop the back knee straight down.',
    'Stop just above the floor.',
    'Press through the front foot to rise. Feet stay planted. Finish reps, then switch.'],
    'Stance too narrow, like a tightrope. Keep feet hip-width for balance.');
  t('lateral-lunge', 'Inner thighs, glutes, quads', [
    'Stand tall with feet together.',
    'Take a wide step to one side, toes pointing forward.',
    'Sit your hips back over the stepping leg while the other leg stays straight.',
    'Push off the bent leg to return to the start.'],
    'Heel of the bent leg lifting. Sit back, not forward.');
  t('bulgarian-split-squat', 'Thighs, glutes', [
    'Stand about two feet in front of the bench and rest the top of one foot on it behind you.',
    'Hold weights at your sides. Lean your torso slightly forward.',
    'Lower straight down until the front thigh is about parallel.',
    'Drive through the front heel to stand. Finish reps, then switch.'],
    'Standing too close to the bench, which jams the front knee forward.');

  // ---- Horizontal push
  t('wall-push-up', 'Chest, shoulders, triceps', [
    'Stand an arm-length from a wall, hands on it at chest height, slightly wider than shoulders.',
    'Walk your feet back a little so your body leans in a straight line.',
    'Bend your elbows and bring your chest toward the wall.',
    'Press back until arms are straight.'],
    'Hips sagging or sticking out. Stay in one line from head to heels.');
  t('incline-push-up', 'Chest, shoulders, triceps', [
    'Place your hands on the edge of the bench, slightly wider than shoulders.',
    'Step back into a straight plank, squeezing glutes and stomach.',
    'Lower your chest to the bench, elbows at about 45 degrees from your body.',
    'Press back up to straight arms.'],
    'Elbows flaring straight out to the sides.');
  t('band-chest-press', 'Chest, shoulders, triceps', [
    'Anchor the band behind you at chest height (door anchor or around a post).',
    'Face away, one foot forward, handles beside your chest.',
    'Press both hands forward until arms are straight.',
    'Return slowly, resisting the band.'],
    'Shrugging the shoulders toward the ears.');
  t('floor-press', 'Chest, triceps, shoulders', [
    'Lie on your back, knees bent, a weight in each hand above your chest.',
    'Lower the weights until your upper arms touch the floor, elbows about 45 degrees out.',
    'Pause briefly without relaxing.',
    'Press back up until your arms are straight.'],
    'Bouncing the elbows off the floor.');
  t('db-bench-press', 'Chest, shoulders, triceps', [
    'Sit on the bench with dumbbells on your thighs, then lie back and bring them to your chest.',
    'Pinch shoulder blades together and plant your feet.',
    'Press the dumbbells up until arms are straight over your chest.',
    'Lower with control until the dumbbells are level with your chest.'],
    'Shoulders rolling forward at the top. Keep the blades pinned to the bench.');
  t('push-up', 'Chest, shoulders, triceps, core', [
    'Hands on the floor slightly wider than shoulders, legs straight, on your toes.',
    'Squeeze glutes and stomach so your body is one rigid line.',
    'Lower until your chest is just above the floor, elbows about 45 degrees.',
    'Push the floor away to straight arms.'],
    'Hips sagging. If form breaks, switch to incline push-ups.');
  t('incline-db-press', 'Upper chest, shoulders, triceps', [
    'Set the bench to about 30 degrees. Lie back with dumbbells at your shoulders.',
    'Pinch your shoulder blades and plant your feet.',
    'Press up and slightly in, until arms are straight above your upper chest.',
    'Lower with control to shoulder level.'],
    'Bench too steep, which turns it into a shoulder press.');

  // ---- Vertical push / shoulders
  t('lateral-raise', 'Shoulders (side)', [
    'Stand with a light dumbbell in each hand at your sides, slight bend in the elbows.',
    'Raise your arms out to the sides, leading with the elbows.',
    'Stop at shoulder height.',
    'Lower slowly over two seconds.'],
    'Swinging the weights up. If you need momentum, go lighter.');
  t('band-overhead-press', 'Shoulders, triceps', [
    'Stand on the band with feet hip-width, handles at your shoulders, palms forward.',
    'Squeeze your glutes and pull your ribs down.',
    'Press straight up until your arms are beside your ears.',
    'Lower with control to the shoulders.'],
    'Leaning back as you press.');
  t('db-overhead-press', 'Shoulders, triceps, core', [
    'Hold the weights at shoulder height, elbows slightly in front of your body.',
    'Squeeze glutes and brace your stomach.',
    'Press up until arms are straight and biceps are near your ears.',
    'Lower with control back to the shoulders.'],
    'Arching the lower back. Stagger your feet or go lighter.');
  t('half-kneeling-press', 'Shoulders, triceps, core', [
    'Kneel on one knee, other foot flat in front. Hold the weight at the shoulder on the down-knee side.',
    'Squeeze the glute of the kneeling leg and stay tall.',
    'Press straight up without leaning.',
    'Lower with control. Finish reps, then switch sides.'],
    'Torso leaning away from the weight.');
  t('pike-push-up', 'Shoulders, triceps', [
    'Start in a push-up position, then walk your feet in so your hips are high in an upside-down V.',
    'Bend your elbows and lower the top of your head toward the floor between your hands.',
    'Stop just before touching.',
    'Press back up to straight arms, keeping hips high.'],
    'Letting the hips drop, which turns it into a normal push-up.');

  // ---- Horizontal pull
  t('prone-yt', 'Upper back, rear shoulders', [
    'Lie face down, forehead on a towel, arms overhead in a Y with thumbs up.',
    'Lift your arms a few inches by squeezing your shoulder blades. Hold one second, lower.',
    'Move your arms straight out to the sides in a T and lift again.',
    'Alternate Y and T. One of each is one rep.'],
    'Lifting the chest or craning the neck. Only the arms move.');
  t('band-row', 'Upper back, lats, biceps', [
    'Sit with legs extended and loop the band around your feet (or anchor it at chest height).',
    'Sit tall, arms straight, tension on the band.',
    'Pull your elbows back past your ribs and squeeze your shoulder blades together.',
    'Pause one second and return slowly.'],
    'Leaning back to finish the pull.');
  t('band-face-pull', 'Rear shoulders, upper back', [
    'Anchor the band at face height. Hold it with both hands, palms down, and step back.',
    'Pull toward your eyebrows, elbows high and wide.',
    'Finish with hands beside your ears, thumbs pointing behind you.',
    'Return slowly.'],
    'Elbows dropping, which makes it a row.');
  t('one-arm-row', 'Lats, upper back, biceps', [
    'Place one hand and the same-side knee on the bench (or a hand on your thigh), back flat.',
    'Let the weight hang straight down from your shoulder.',
    'Pull it toward your hip pocket, elbow brushing your side.',
    'Lower fully. Finish reps, then switch sides.'],
    'Twisting the torso open to lift the weight.');
  t('chest-supported-row', 'Upper back, lats, biceps', [
    'Set the bench to a low incline and lie face down with your chest on it.',
    'Let the dumbbells hang straight down.',
    'Row both toward your hips, squeezing the shoulder blades together.',
    'Lower under control to straight arms.'],
    'Lifting the chest off the bench.');
  t('bent-over-row', 'Upper back, lats, lower back', [
    'Hold the weights, soften your knees and hinge forward to about 45 degrees with a flat back.',
    'Let your arms hang.',
    'Row the weights to your lower ribs.',
    'Lower with control, keeping your torso still.'],
    'Standing up a little with every rep.');

  // ---- Vertical pull
  t('band-pulldown', 'Lats, upper back, biceps', [
    'Anchor the band high, such as over a door or the pull-up bar.',
    'Kneel or sit facing it, arms extended up, holding the band.',
    'Pull your elbows down toward your back pockets, chest lifted.',
    'Return slowly to straight arms.'],
    'Shrugging. Start each rep by pulling the shoulders down.');
  t('dead-hang', 'Grip, shoulders, lats', [
    'Grip the bar slightly wider than shoulders, palms forward. Use a step to reach it.',
    'Hang with straight arms, feet off the floor or lightly touching for support.',
    'Pull your shoulders slightly away from your ears and breathe.',
    'Step down before your grip fails.'],
    'Dropping from the bar. Always step down.');
  t('db-pullover', 'Lats, chest', [
    'Lie on the bench holding one dumbbell with both hands above your chest, elbows slightly bent.',
    'Lower it in an arc behind your head until you feel a stretch under your arms.',
    'Keep ribs down and the lower back on the bench.',
    'Pull it back over your chest along the same arc.'],
    'Bending the elbows more as you lower, which makes it a triceps move.');
  t('assisted-pull-up', 'Lats, upper back, biceps', [
    'Loop a band over the bar and pull one end through the other. Place a knee or foot in the loop.',
    'Grip the bar slightly wider than shoulders and hang.',
    'Pull your chest toward the bar, driving elbows down.',
    'Lower slowly to straight arms.'],
    'Half reps. Use a thicker band rather than cutting the range.');
  t('pull-up', 'Lats, upper back, biceps', [
    'Hang from the bar, hands just outside shoulder width (palms away for a pull-up, toward you for a chin-up).',
    'Brace your stomach and squeeze your legs together.',
    'Pull until your chin clears the bar, driving elbows toward your ribs.',
    'Lower all the way to straight arms.'],
    'Kicking or swinging to get up.');

  // ---- Carry
  t('farmer-carry', 'Grip, traps, core', [
    'Stand between two weights. Hinge down and pick them up like a deadlift.',
    'Stand tall, shoulders back and down.',
    'Walk with short, steady steps for the set time, turning as needed.',
    'Hinge to set the weights down.'],
    'Shoulders rounding forward as you tire.');
  t('suitcase-carry', 'Side core (obliques), grip', [
    'Pick up one weight in one hand as if lifting a suitcase.',
    'Stand perfectly upright. Imagine a weight in the empty hand too.',
    'Walk for half the time with short steps.',
    'Switch hands and walk back.'],
    'Leaning away from the weight.');

  // ---- Core
  t('dead-bug', 'Deep core', [
    'Lie on your back, arms straight up, hips and knees bent to 90 degrees.',
    'Press your lower back gently into the floor.',
    'Slowly lower one arm overhead and straighten the opposite leg until both hover above the floor.',
    'Return and switch sides. Breathe out as you reach.'],
    'Lower back lifting off the floor. Shorten the reach if it does.');
  t('bird-dog', 'Core, glutes, lower back', [
    'Start on hands and knees, hands under shoulders, knees under hips.',
    'Brace as if someone will poke your stomach.',
    'Reach one arm forward and the opposite leg back until both are level with your torso.',
    'Hold two seconds, return, and switch.'],
    'Hips rocking or rotating. Imagine a glass of water on your lower back.');
  t('front-plank', 'Core, shoulders', [
    'Place forearms on the floor, elbows under shoulders.',
    'Step your feet back so your body is straight.',
    'Squeeze glutes, tighten your stomach and push the floor away.',
    'Hold while breathing steadily. Stop when your hips start to sag.'],
    'Hips sagging or piking up.');
  t('pallof-press', 'Core (anti-rotation)', [
    'Anchor the band at chest height. Stand side-on to it and hold the band at your chest with both hands.',
    'Step away to create tension, feet shoulder-width, knees soft.',
    'Press your hands straight out and hold two seconds without letting the band turn you.',
    'Bring your hands back in. Finish reps, then face the other way.'],
    'Hips or shoulders turning toward the anchor.');
  t('side-plank', 'Side core, shoulders', [
    'Lie on your side, elbow under shoulder, legs stacked (or bottom knee bent to make it easier).',
    'Lift your hips until your body is a straight line.',
    'Keep the top shoulder stacked over the bottom one.',
    'Hold, then switch sides.'],
    'Hips drifting backward.');
  t('hanging-knee-raise', 'Abs, hip flexors, grip', [
    'Hang from the bar with straight arms and active shoulders.',
    'Tuck your pelvis and raise your knees to hip height or above.',
    'Pause briefly at the top.',
    'Lower slowly, killing any swing before the next rep.'],
    'Swinging. Slow down and pause at the bottom.');

  // ---- Balance
  t('single-leg-stand', 'Ankles, hips, balance', [
    'Stand next to a wall or counter you can touch.',
    'Shift your weight to one foot and lift the other a few inches.',
    'Stand tall and fix your eyes on one spot.',
    'Hold, then switch. To progress, turn your head slowly or close your eyes.'],
    'Gripping the support. Use fingertips only.');
  t('tandem-walk', 'Balance, coordination', [
    'Stand beside a wall or along a hallway.',
    'Place one foot directly in front of the other, heel touching toe.',
    'Walk forward in a straight line, eyes ahead.',
    'Turn and repeat for the set time.'],
    'Looking at your feet.');

  // ---- Cardio (no machine)
  t('march', 'Heart and lungs, hips', [
    'Stand tall with feet hip-width.',
    'Lift one knee toward hip height while swinging the opposite arm.',
    'Alternate in a brisk rhythm.',
    'Speed up or lift the knees higher to work harder.'],
    'Leaning back as the knees come up.');
  t('step-touch', 'Heart and lungs, hips, shoulders', [
    'Stand with feet together.',
    'Step wide to the right and bring the left foot to meet it.',
    'Reach both arms overhead or out to the sides with each step.',
    'Repeat to the left and keep a steady rhythm.'],
    'Tiny steps. Go wide to raise your heart rate.');
  t('shadow-box', 'Heart and lungs, shoulders, core', [
    'Stand with one foot forward, knees soft, fists by your chin.',
    'Punch straight out with the front hand (jab), then the rear hand (cross), turning your hips.',
    'Bring each hand back to your chin.',
    'Stay light on your feet. Switch your lead foot halfway.'],
    'Locking the elbows hard at the end of a punch.');
  t('cardio-step-up', 'Heart and lungs, legs', [
    'Face the bench or a lower step.',
    'Step up with the right foot, then the left.',
    'Step down right, then left.',
    'Keep a quick rhythm. Switch the lead leg halfway.'],
    'Only the toes on the step. Place the whole foot.');
  t('squat-to-press', 'Whole body, heart and lungs', [
    'Hold light weights at your shoulders, feet shoulder-width.',
    'Squat down.',
    'Stand up fast and use that drive to press the weights overhead.',
    'Lower them to your shoulders and go straight into the next rep.'],
    'Going too heavy. This is for breathing hard, not max strength.');
  t('kb-swing-cardio', 'Glutes, hamstrings, heart and lungs', [
    'Set up as for a kettlebell swing with a moderate weight.',
    'Swing continuously for the work interval with a crisp hip snap.',
    'Park the bell on the floor in front of you for the rest interval.',
    'Stop the set early if your back rounds or the snap slows.'],
    'Form fading as you tire. Shorten the interval instead.');
  t('jumping-jacks', 'Heart and lungs, calves, shoulders', [
    'Stand with feet together, arms at your sides.',
    'Jump your feet out wide while raising your arms overhead.',
    'Jump back to the start.',
    'Land softly on the balls of your feet and keep a steady rhythm.'],
    'Heavy, flat-footed landings.');
  t('high-knees', 'Heart and lungs, hip flexors, calves', [
    'Stand tall, elbows bent.',
    'Run in place, driving each knee to hip height.',
    'Pump your arms and stay on the balls of your feet.',
    'Keep your chest up for the whole interval.'],
    'Leaning back to get the knees up.');
  t('burpee', 'Whole body, heart and lungs', [
    'Stand tall, then squat and place your hands on the floor.',
    'Step or jump your feet back into a plank.',
    'Step or jump your feet forward to your hands.',
    'Stand up and finish with a small jump, or simply rise onto your toes.'],
    'Hips sagging in the plank. Step back instead of jumping if needed.');

  // ---- Warm-up
  t('arm-circles', 'Shoulders', [
    'Stand tall with arms out to the sides.',
    'Make small forward circles and gradually make them bigger.',
    'After 10, reverse direction.'],
    'Shrugging the shoulders up.');
  t('hip-circles', 'Hips', [
    'Stand on one leg holding a wall or chair.',
    'Lift the other knee to hip height.',
    'Draw a big slow circle with the knee: out to the side, back and down.',
    'Do 5 each direction, then switch legs.'],
    'Twisting the whole torso. Only the hip moves.');
  t('leg-swings', 'Hamstrings, hip flexors', [
    'Stand side-on to a wall, holding it with one hand.',
    'Swing the outside leg forward and back like a pendulum.',
    'Let the swing get a little higher each rep, staying tall.',
    'Do 10, then switch sides.'],
    'Forcing the height. Let it loosen gradually.');
  t('easy-squats', 'Hips, knees, ankles', [
    'Stand with feet shoulder-width.',
    'Squat slowly to a comfortable depth, arms reaching forward.',
    'Stand up and go slightly deeper on each rep.'],
    'Rushing. These are to warm the joints.');
  t('band-pull-apart', 'Upper back, rear shoulders', [
    'Hold a band in front of your chest with straight arms, hands shoulder-width.',
    'Pull your hands apart until the band touches your chest.',
    'Squeeze your shoulder blades together for a second.',
    'Return slowly.'],
    'Bending the elbows or shrugging.');
  t('inchworm', 'Hamstrings, shoulders, core', [
    'Stand tall, then fold forward and place your hands on the floor, bending knees as needed.',
    'Walk your hands out until you are in a plank.',
    'Hold for a breath.',
    'Walk your hands back to your feet and stand up.'],
    'Hips sagging in the plank.');

  // ---- Mobility / cool-down
  t('cat-cow', 'Spine', [
    'Start on hands and knees.',
    'Breathe out and round your back toward the ceiling, tucking chin and tailbone.',
    'Breathe in and let your stomach drop as you lift your chest and tailbone.',
    'Move slowly between the two positions.'],
    'Moving only at the lower back. Let the whole spine take part.');
  t('open-book', 'Upper back, chest', [
    'Lie on your side with knees bent to 90 degrees and stacked, arms straight out in front, palms together.',
    'Lift the top arm and open it across your body like turning a page, following it with your eyes.',
    'Let the shoulder sink toward the floor and breathe out.',
    'Return slowly. Finish reps, then switch sides.'],
    'Knees lifting apart. Keep them stacked.');
  t('hip-flexor-stretch', 'Front of hips', [
    'Kneel on one knee (pad it), other foot flat in front.',
    'Tuck your tailbone under and squeeze the glute of the kneeling leg.',
    'Shift your hips forward slightly until you feel a stretch at the front of that hip.',
    'Hold and breathe, then switch sides.'],
    'Arching the lower back and leaning forward instead of tucking.');
  t('figure-4', 'Glutes, outer hips', [
    'Lie on your back with knees bent.',
    'Cross one ankle over the opposite knee.',
    'Reach through and pull the bottom thigh toward your chest.',
    'Hold with head and shoulders relaxed, then switch.'],
    'Lifting the head and tensing the neck.');
  t('hamstring-stretch', 'Back of thighs', [
    'Lie on your back. Loop a band or towel around one foot.',
    'Straighten that leg toward the ceiling, the other leg bent or flat.',
    'Gently pull until you feel a stretch behind the thigh.',
    'Hold and breathe, then switch.'],
    'Pulling hard enough that the knee bends or the hips lift.');
  t('childs-pose', 'Lower back, hips, shoulders', [
    'Kneel, big toes together, knees apart.',
    'Sit your hips back toward your heels.',
    'Walk your hands forward and rest your forehead down.',
    'Breathe slowly into your back and sides.'],
    'Forcing the hips down. Put a cushion between hips and heels if needed.');
  t('doorway-chest', 'Chest, front of shoulders', [
    'Stand in a doorway and place one forearm on the frame, elbow at shoulder height.',
    'Step through with the same-side foot.',
    'Turn your chest gently away until you feel a stretch across the chest.',
    'Hold, then switch sides.'],
    'Shoulder hiking up or pushing into pain at the front of the joint.');
  t('ankle-rocks', 'Ankles, calves', [
    'Face a wall with one foot a few inches from it, the other behind.',
    'Keeping the front heel down, drive the knee forward to touch the wall.',
    'Return and repeat. Move the foot back a little if it is easy.',
    'Finish reps, then switch.'],
    'Heel lifting off the floor.');
  t('ninety-ninety', 'Hip rotation', [
    'Sit on the floor, knees bent, feet wider than hips, hands behind you.',
    'Drop both knees to one side so each is bent to about 90 degrees.',
    'Sit tall over the front shin for a breath.',
    'Lift the knees and rotate to the other side.'],
    'Slumping back. Use your hands only as much as you need.');
  t('band-pass-through', 'Shoulders, chest', [
    'Hold a light band with a wide grip in front of your thighs, arms straight.',
    'Raise it overhead and continue the arc behind you as far as is comfortable.',
    'Bring it back over to the front.',
    'Move slowly and widen your grip if it pinches.'],
    'Grip too narrow, or arching the back to get the band over.');
  t('worlds-greatest', 'Hips, hamstrings, upper back', [
    'Step into a long lunge and place both hands on the floor inside the front foot.',
    'Drop the same-side elbow toward the instep.',
    'Rotate and reach that arm to the ceiling, following it with your eyes.',
    'Put the hand down, straighten the front leg for a hamstring stretch, then switch sides.'],
    'Rushing. Spend a breath in each position.');

  // ---- Gym machines
  t('leg-press', 'Thighs, glutes', [
    'Sit with your back and hips flat against the pad. Feet shoulder-width, mid-way up the platform.',
    'Release the safety handles and lower the platform until your knees bend to about 90 degrees.',
    'Keep your lower back on the pad; stop before your hips curl up.',
    'Press through your whole foot to straighten, without locking your knees hard.'],
    'Lowering so far that your hips roll off the seat.');
  t('smith-squat', 'Thighs, glutes', [
    'Set the bar at shoulder height. Step under it so it rests across your upper back.',
    'Place your feet slightly in front of the bar, shoulder-width. Twist the bar to unhook it.',
    'Sit down between your hips until thighs are about parallel, chest up.',
    'Drive up through your heels. Twist the bar back onto the hooks when done.'],
    'Feet directly under the bar, which pushes your knees far forward.');
  t('leg-extension', 'Front of thighs', [
    'Adjust the back pad so your knees line up with the machine\'s pivot point.',
    'Set the lower pad on the front of your ankles. Hold the side handles.',
    'Straighten your legs, pause for a second at the top.',
    'Lower slowly for about two seconds.'],
    'Kicking the weight up with momentum.');
  t('leg-curl', 'Hamstrings', [
    'Adjust the machine so your knees line up with the pivot and the pad sits just above your heels.',
    'Hold the handles and keep your hips down on the seat or bench.',
    'Curl your heels toward your glutes as far as is comfortable.',
    'Return slowly to straight legs.'],
    'Hips lifting off the pad to finish the rep.');
  t('back-extension', 'Lower back, glutes, hamstrings', [
    'Set the hip pad just below your hip bones so you can bend freely at the hips. Hook your ankles under the foot pads.',
    'Cross your arms on your chest and lower your torso by hinging at the hips, back flat.',
    'Squeeze your glutes to rise until your body is in a straight line.',
    'Stop there; do not arch backward past straight.'],
    'Over-arching at the top.');
  t('cable-pull-through', 'Glutes, hamstrings', [
    'Attach a rope to the low pulley. Face away, straddle the cable and hold the rope between your legs.',
    'Walk forward until there is tension. Soft knees, feet a little wider than hips.',
    'Push your hips back, letting the rope travel between your legs, back flat.',
    'Squeeze your glutes to stand tall. Arms just hold on.'],
    'Squatting down instead of pushing the hips back.');
  t('hip-abduction-machine', 'Outer hips (glute medius)', [
    'Set the pads to the inside position and sit with your back against the seat, knees against the outer pads.',
    'Hold the handles and sit tall.',
    'Press your knees outward as far as is comfortable.',
    'Return slowly; do not let the weights slam. (Flip the pads to the outside for the adductor version.)'],
    'Rocking the torso forward to move more weight.');
  t('smith-split-squat', 'Thighs, glutes', [
    'Set the bar at shoulder height and step under it, bar across your upper back.',
    'Take a long staggered stance, feet hip-width apart. Twist to unhook the bar.',
    'Drop the back knee straight down until it is just above the floor.',
    'Drive through the front foot to rise. Finish reps, then switch legs.'],
    'Front knee caving inward.');
  t('machine-chest-press', 'Chest, shoulders, triceps', [
    'Adjust the seat so the handles line up with the middle of your chest.',
    'Sit with your back against the pad, feet flat.',
    'Press the handles forward until your arms are nearly straight.',
    'Return slowly until you feel a light stretch in your chest.'],
    'Shoulders rolling forward off the pad.');
  t('pec-deck', 'Chest', [
    'Adjust the seat so the handles are at chest height. Sit with your back against the pad.',
    'Hold the handles (or rest forearms on the pads) with a slight bend in the elbows.',
    'Bring the handles together in front of your chest.',
    'Return slowly, stopping when your arms are in line with your body.'],
    'Letting the arms travel too far back, which strains the shoulders.');
  t('machine-shoulder-press', 'Shoulders, triceps', [
    'Adjust the seat so the handles start at about shoulder height.',
    'Sit tall with your back on the pad and ribs pulled down.',
    'Press the handles up until your arms are nearly straight.',
    'Lower with control back to shoulder height.'],
    'Arching your lower back off the pad.');
  t('cable-lateral-raise', 'Shoulders (side)', [
    'Set a handle on the low pulley. Stand side-on and hold it with the hand farthest from the machine.',
    'Start with the handle in front of your hips, slight bend in the elbow.',
    'Raise your arm out to the side up to shoulder height.',
    'Lower slowly. Finish reps, then switch sides.'],
    'Shrugging the shoulder up toward your ear.');
  t('machine-row', 'Upper back, lats, biceps', [
    'Adjust the seat so the handles are level with your lower chest. Rest your chest on the pad.',
    'Grip the handles with straight arms.',
    'Pull your elbows back past your ribs and squeeze your shoulder blades together.',
    'Return slowly to straight arms.'],
    'Leaning back off the chest pad.');
  t('cable-row', 'Upper back, lats, biceps', [
    'Sit at the low cable row with feet on the platform and knees slightly bent. Grip the handle.',
    'Sit tall with arms straight and tension on the cable.',
    'Pull the handle to your stomach, elbows close, squeezing your shoulder blades.',
    'Return slowly without rounding forward.'],
    'Rocking back and forth to move the weight.');
  t('cable-face-pull', 'Rear shoulders, upper back', [
    'Attach a rope at face height. Hold both ends, palms facing each other, and step back.',
    'Pull the rope toward your eyebrows, elbows high and wide.',
    'Finish with your hands beside your ears.',
    'Return slowly.'],
    'Using too much weight, which turns it into a row.');
  t('reverse-pec-deck', 'Rear shoulders, upper back', [
    'Set the handles to the rear position. Sit facing the pad, chest against it.',
    'Grip the handles with arms straight out in front, slight bend in the elbows.',
    'Sweep your arms back and out until they are in line with your body.',
    'Return slowly.'],
    'Shrugging, or pulling with bent elbows like a row.');
  t('lat-pulldown', 'Lats, upper back, biceps', [
    'Adjust the thigh pad so your legs are held snugly. Grip the bar a little wider than shoulders.',
    'Sit tall and lean back slightly.',
    'Pull the bar to your upper chest, driving elbows down toward your back pockets.',
    'Return slowly until your arms are straight.'],
    'Pulling the bar behind your neck, or swinging back to move it.');
  t('assisted-pullup-machine', 'Lats, upper back, biceps', [
    'Choose an assistance weight. More weight means more help, so start higher.',
    'Step up, kneel (or stand) on the pad and grip the handles.',
    'Pull your chest up toward the handles, elbows driving down.',
    'Lower slowly to straight arms. Over time, use less assistance.'],
    'Dropping fast at the bottom. Control the lowering.');
  t('ab-crunch-machine', 'Abs', [
    'Adjust the seat so the handles or pads sit at your chest or shoulders.',
    'Sit tall and hold the handles lightly.',
    'Curl your ribs down toward your hips, rounding your upper back.',
    'Return slowly without letting the weights touch.'],
    'Pulling with the arms instead of crunching with the abs.');
  t('cable-pallof', 'Core (anti-rotation)', [
    'Set a handle at chest height. Stand side-on to the machine holding it at your chest with both hands.',
    'Step away for tension, feet shoulder-width, knees soft.',
    'Press straight out and hold two seconds without letting the cable turn you.',
    'Bring your hands back in. Finish reps, then face the other way.'],
    'Hips or shoulders rotating toward the machine.');
  t('cable-woodchop', 'Obliques, core', [
    'Set a handle on the high pulley. Stand side-on and hold it with both hands above the near shoulder.',
    'Feet wider than shoulders, arms long.',
    'Pull diagonally down and across to the opposite hip, turning through your hips and chest.',
    'Return slowly. Finish reps, then switch sides.'],
    'Twisting from the lower back only. Let the hips and feet pivot.');

  return { HOWTO };
});
