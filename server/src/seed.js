const User = require('./models/User');
const Exercise = require('./models/Exercise');

const DEFAULT_EXERCISES = [
  ['Barbell Bench Press', 'chest', 'barbell', 'Retract shoulder blades, bar to mid-chest, drive feet into the floor.'],
  ['Incline Dumbbell Press', 'chest', 'dumbbell', '30–45° bench, elbows ~45°, press up and slightly in.'],
  ['Cable Fly', 'chest', 'cable', 'Soft elbows, squeeze the chest, control the stretch.'],
  ['Back Squat', 'legs', 'barbell', 'Brace, break at hips and knees together, depth below parallel.'],
  ['Romanian Deadlift', 'legs', 'barbell', 'Hinge at the hips, soft knees, bar close to the legs.'],
  ['Leg Press', 'legs', 'machine', "Full foot on the platform, don't lock out the knees."],
  ['Walking Lunge', 'legs', 'dumbbell', 'Long stride, back knee kisses the floor, torso upright.'],
  ['Deadlift', 'back', 'barbell', 'Bar over mid-foot, flat back, push the floor away.'],
  ['Pull-Up', 'back', 'bodyweight', 'Full hang, drive elbows down, chin over the bar.'],
  ['Barbell Row', 'back', 'barbell', 'Hinge to ~45°, pull to the lower ribs, pause.'],
  ['Lat Pulldown', 'back', 'cable', 'Chest up, pull to the collarbone, control the return.'],
  ['Overhead Press', 'shoulders', 'barbell', 'Squeeze glutes, press in a straight line, head through.'],
  ['Lateral Raise', 'shoulders', 'dumbbell', 'Lead with the elbows, raise to shoulder height.'],
  ['Barbell Curl', 'arms', 'barbell', 'Elbows pinned, no swinging, slow negative.'],
  ['Tricep Pushdown', 'arms', 'cable', 'Elbows at your sides, full lockout at the bottom.'],
  ['Plank', 'core', 'bodyweight', 'Straight line head to heels, squeeze glutes and abs.'],
  ['Hanging Leg Raise', 'core', 'bodyweight', 'Posterior tilt the pelvis, avoid swinging.'],
  ['Kettlebell Swing', 'full body', 'kettlebell', 'Hip hinge, snap the hips, bell floats to chest height.'],
  ['Rowing Machine', 'cardio', 'machine', 'Legs, body, arms — then reverse on the recovery.'],
];

/** Insert a starter exercise library on first run (idempotent). */
async function seedExercises() {
  if (await Exercise.estimatedDocumentCount()) return;
  let system = await User.findOne({ email: 'coach@gymlog.local' });
  if (!system) {
    system = await User.create({
      name: 'GymLog Coach',
      email: 'coach@gymlog.local',
      password: `Coach-${Math.random().toString(36).slice(2)}1`,
      role: 'trainer',
    });
  }
  await Exercise.insertMany(
    DEFAULT_EXERCISES.map(([name, muscleGroup, equipment, description]) => ({ name, muscleGroup, equipment, description, createdBy: system._id })),
  );
  // eslint-disable-next-line no-console
  console.log(`[seed] inserted ${DEFAULT_EXERCISES.length} starter exercises`);
}

module.exports = { seedExercises, DEFAULT_EXERCISES };

if (require.main === module) {
  const db = require('./db');
  db.connect()
    .then(seedExercises)
    .then(() => db.disconnect())
    .catch((e) => {
      // eslint-disable-next-line no-console
      console.error(e);
      process.exit(1);
    });
}
