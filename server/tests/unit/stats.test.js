const { expect } = require('chai');
const s = require('../../src/services/stats');

describe('stats service (unit)', () => {
  it('setVolume multiplies reps by weight and handles bad input', () => {
    expect(s.setVolume({ reps: 10, weight: 50 })).to.equal(500);
    expect(s.setVolume({ reps: '5', weight: '20' })).to.equal(100);
    expect(s.setVolume(null)).to.equal(0);
    expect(s.setVolume({})).to.equal(0);
  });

  it('workoutVolume sums all sets across entries', () => {
    const entries = [
      { exercise: 'a', sets: [{ reps: 10, weight: 100 }, { reps: 8, weight: 100 }] },
      { exercise: 'b', sets: [{ reps: 12, weight: 20 }] },
    ];
    expect(s.workoutVolume(entries)).to.equal(1000 + 800 + 240);
    expect(s.workoutVolume([])).to.equal(0);
    expect(s.workoutVolume()).to.equal(0);
  });

  it('estimate1RM uses the Epley formula', () => {
    expect(s.estimate1RM(100, 1)).to.equal(100);
    expect(s.estimate1RM(100, 10)).to.be.closeTo(133.3, 0.05);
    expect(s.estimate1RM(0, 5)).to.equal(0);
    expect(s.estimate1RM(100, 0)).to.equal(0);
  });

  it('bestSet picks the highest estimated 1RM', () => {
    const best = s.bestSet([{ reps: 10, weight: 60 }, { reps: 3, weight: 80 }, { reps: 1, weight: 85 }]);
    expect(best.weight).to.equal(80);
    expect(s.bestSet([])).to.be.null;
  });

  it('bestByExercise and detectPRs find new personal records', () => {
    const history = [
      { entries: [{ exercise: 'bench', sets: [{ reps: 5, weight: 80 }] }] },
      { entries: [{ exercise: { _id: 'bench' }, sets: [{ reps: 5, weight: 85 }] }] },
    ];
    const best = s.bestByExercise(history);
    expect(best.bench).to.be.closeTo(99.2, 0.05);

    const prs = s.detectPRs(best, [
      { exercise: 'bench', sets: [{ reps: 5, weight: 90 }] },
      { exercise: 'squat', sets: [{ reps: 5, weight: 100 }] },
    ]);
    expect(prs.map((p) => p.exercise)).to.deep.equal(['bench', 'squat']);
    expect(s.detectPRs(best, [{ exercise: 'bench', sets: [{ reps: 5, weight: 70 }] }])).to.deep.equal([]);
  });

  it('isGoalMet requires both target weight and reps', () => {
    // Arrange
    const goal = { exercise: 'bench', targetWeight: 100, targetReps: 5 };
    // Act + Assert: boundary (exactly met), too few reps, wrong exercise
    expect(s.isGoalMet(goal, [{ exercise: 'bench', sets: [{ reps: 5, weight: 100 }] }])).to.equal(true);
    expect(s.isGoalMet(goal, [{ exercise: 'bench', sets: [{ reps: 4, weight: 110 }] }])).to.equal(false);
    expect(s.isGoalMet(goal, [{ exercise: 'squat', sets: [{ reps: 5, weight: 200 }] }])).to.equal(false);
  });

  it('heaviestFor respects minimum reps', () => {
    const w = [{ entries: [{ exercise: 'x', sets: [{ reps: 1, weight: 120 }, { reps: 5, weight: 100 }] }] }];
    expect(s.heaviestFor(w, 'x', 1)).to.equal(120);
    expect(s.heaviestFor(w, 'x', 5)).to.equal(100);
    expect(s.heaviestFor(w, 'y', 1)).to.equal(0);
  });

  it('weekStreak counts consecutive weeks with workouts', () => {
    const now = new Date('2026-06-17T12:00:00Z'); // Wednesday
    const d = (iso) => new Date(iso);
    expect(s.weekStreak([d('2026-06-16'), d('2026-06-09'), d('2026-06-02')], now)).to.equal(3);
    expect(s.weekStreak([d('2026-06-16'), d('2026-05-26')], now)).to.equal(1);
    expect(s.weekStreak([], now)).to.equal(0);
  });
});
