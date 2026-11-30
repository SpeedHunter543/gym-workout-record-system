const s = require('../../src/services/stats');

describe('stats service (unit)', () => {
  test('setVolume multiplies reps by weight and handles bad input', () => {
    expect(s.setVolume({ reps: 10, weight: 50 })).toBe(500);
    expect(s.setVolume({ reps: '5', weight: '20' })).toBe(100);
    expect(s.setVolume(null)).toBe(0);
    expect(s.setVolume({})).toBe(0);
  });

  test('workoutVolume sums all sets across entries', () => {
    const entries = [
      { exercise: 'a', sets: [{ reps: 10, weight: 100 }, { reps: 8, weight: 100 }] },
      { exercise: 'b', sets: [{ reps: 12, weight: 20 }] },
    ];
    expect(s.workoutVolume(entries)).toBe(1000 + 800 + 240);
    expect(s.workoutVolume([])).toBe(0);
    expect(s.workoutVolume()).toBe(0);
  });

  test('estimate1RM uses the Epley formula', () => {
    expect(s.estimate1RM(100, 1)).toBe(100);
    expect(s.estimate1RM(100, 10)).toBeCloseTo(133.3, 1);
    expect(s.estimate1RM(0, 5)).toBe(0);
    expect(s.estimate1RM(100, 0)).toBe(0);
  });

  test('bestSet picks the highest estimated 1RM', () => {
    const best = s.bestSet([{ reps: 10, weight: 60 }, { reps: 3, weight: 80 }, { reps: 1, weight: 85 }]);
    expect(best.weight).toBe(80);
    expect(s.bestSet([])).toBeNull();
  });

  test('bestByExercise and detectPRs find new personal records', () => {
    const history = [
      { entries: [{ exercise: 'bench', sets: [{ reps: 5, weight: 80 }] }] },
      { entries: [{ exercise: { _id: 'bench' }, sets: [{ reps: 5, weight: 85 }] }] },
    ];
    const best = s.bestByExercise(history);
    expect(best.bench).toBeCloseTo(99.2, 1);

    const prs = s.detectPRs(best, [
      { exercise: 'bench', sets: [{ reps: 5, weight: 90 }] },
      { exercise: 'squat', sets: [{ reps: 5, weight: 100 }] },
    ]);
    expect(prs.map((p) => p.exercise)).toEqual(['bench', 'squat']);
    expect(s.detectPRs(best, [{ exercise: 'bench', sets: [{ reps: 5, weight: 70 }] }])).toEqual([]);
  });

  test('isGoalMet requires both target weight and reps', () => {
    const goal = { exercise: 'bench', targetWeight: 100, targetReps: 5 };
    expect(s.isGoalMet(goal, [{ exercise: 'bench', sets: [{ reps: 5, weight: 100 }] }])).toBe(true);
    expect(s.isGoalMet(goal, [{ exercise: 'bench', sets: [{ reps: 4, weight: 110 }] }])).toBe(false);
    expect(s.isGoalMet(goal, [{ exercise: 'squat', sets: [{ reps: 5, weight: 200 }] }])).toBe(false);
  });

  test('heaviestFor respects minimum reps', () => {
    const w = [{ entries: [{ exercise: 'x', sets: [{ reps: 1, weight: 120 }, { reps: 5, weight: 100 }] }] }];
    expect(s.heaviestFor(w, 'x', 1)).toBe(120);
    expect(s.heaviestFor(w, 'x', 5)).toBe(100);
    expect(s.heaviestFor(w, 'y', 1)).toBe(0);
  });

  test('weekStreak counts consecutive weeks with workouts', () => {
    const now = new Date('2026-06-17T12:00:00Z'); // Wednesday
    const d = (iso) => new Date(iso);
    expect(s.weekStreak([d('2026-06-16'), d('2026-06-09'), d('2026-06-02')], now)).toBe(3);
    expect(s.weekStreak([d('2026-06-16'), d('2026-05-26')], now)).toBe(1);
    expect(s.weekStreak([], now)).toBe(0);
  });
});
