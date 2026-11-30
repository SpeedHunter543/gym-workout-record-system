/**
 * Pure calculation helpers (no I/O) - easy to unit test.
 */

const round = (n, dp = 1) => Math.round(n * 10 ** dp) / 10 ** dp;

/** Volume of a single set = reps x weight. */
function setVolume(set) {
  if (!set) return 0;
  const reps = Number(set.reps) || 0;
  const weight = Number(set.weight) || 0;
  return reps * weight;
}

/** Total volume (kg) across every set of every entry in a workout. */
function workoutVolume(entries = []) {
  return entries.reduce(
    (total, entry) => total + (entry.sets || []).reduce((s, set) => s + setVolume(set), 0),
    0,
  );
}

/** Estimated one-rep max using the Epley formula. */
function estimate1RM(weight, reps) {
  const w = Number(weight) || 0;
  const r = Number(reps) || 0;
  if (w <= 0 || r <= 0) return 0;
  if (r === 1) return w;
  return round(w * (1 + r / 30));
}

/** Returns the best set (highest estimated 1RM) from a list of sets. */
function bestSet(sets = []) {
  let best = null;
  for (const set of sets) {
    const e1rm = estimate1RM(set.weight, set.reps);
    if (!best || e1rm > best.e1rm) best = { ...set, e1rm };
  }
  return best;
}

const idOf = (exercise) => String(exercise && exercise._id ? exercise._id : exercise);

/** Map exerciseId -> best estimated 1RM across all given workouts. */
function bestByExercise(workouts = []) {
  const map = {};
  for (const w of workouts) {
    for (const entry of w.entries || []) {
      const b = bestSet(entry.sets);
      const id = idOf(entry.exercise);
      if (b && (!map[id] || b.e1rm > map[id])) map[id] = b.e1rm;
    }
  }
  return map;
}

/**
 * Compare a new workout's entries with historic bests.
 * Returns [{ exercise, e1rm, previous }] for every personal record.
 */
function detectPRs(previousBest = {}, entries = []) {
  const prs = [];
  for (const entry of entries) {
    const b = bestSet(entry.sets);
    if (!b) continue;
    const id = idOf(entry.exercise);
    const previous = previousBest[id] || 0;
    if (b.e1rm > previous) prs.push({ exercise: id, e1rm: b.e1rm, previous });
  }
  return prs;
}

/** True when any set for the goal's exercise meets/exceeds target weight AND reps. */
function isGoalMet(goal, entries = []) {
  const goalId = idOf(goal.exercise);
  return entries.some(
    (entry) =>
      idOf(entry.exercise) === goalId &&
      (entry.sets || []).some(
        (s) => Number(s.weight) >= goal.targetWeight && Number(s.reps) >= goal.targetReps,
      ),
  );
}

/** Heaviest weight lifted for at least `minReps` reps for an exercise across workouts. */
function heaviestFor(workouts = [], exerciseId, minReps = 1) {
  let max = 0;
  for (const w of workouts) {
    for (const entry of w.entries || []) {
      if (idOf(entry.exercise) !== String(exerciseId)) continue;
      for (const s of entry.sets || []) {
        if (s.reps >= minReps && s.weight > max) max = s.weight;
      }
    }
  }
  return max;
}

/** Number of consecutive ISO weeks (ending this week) that contain at least one workout. */
function weekStreak(dates = [], now = new Date()) {
  const weekKey = (d) => {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day);
    const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return `${t.getUTCFullYear()}-${Math.ceil(((t - yearStart) / 86400000 + 1) / 7)}`;
  };
  const weeks = new Set(dates.map((d) => weekKey(new Date(d))));
  let streak = 0;
  const cursor = new Date(now);
  while (weeks.has(weekKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 7);
  }
  return streak;
}

module.exports = {
  setVolume,
  workoutVolume,
  estimate1RM,
  bestSet,
  bestByExercise,
  detectPRs,
  isGoalMet,
  heaviestFor,
  weekStreak,
};
