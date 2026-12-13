import { expect } from 'chai';
import { avatarColor, compact, entriesVolume, estimate1RM, initials, passwordScore, timeAgo, greeting } from '../src/utils.js';

describe('client utils (unit)', () => {
  it('initials takes the first letter of up to two words', () => {
    expect(initials('Qais Ahmed')).to.equal('QA');
    expect(initials('madonna')).to.equal('M');
    expect(initials('')).to.equal('?');
  });

  it('avatarColor is deterministic', () => {
    expect(avatarColor('abc')).to.equal(avatarColor('abc'));
  });

  it('compact formats large numbers', () => {
    expect(compact(950)).to.equal('950');
    expect(compact(12400)).to.equal('12.4k');
    expect(compact(100000)).to.equal('100k');
    expect(compact(2_500_000)).to.equal('2.5M');
  });

  it('volume and estimated 1RM', () => {
    // Arrange: one exercise with two sets (one given as strings, like form input)
    const entries = [{ sets: [{ reps: 10, weight: 50 }, { reps: '5', weight: '20' }] }];
    // Act + Assert
    expect(entriesVolume(entries)).to.equal(600);
    expect(estimate1RM(100, 1)).to.equal(100);
    expect(estimate1RM(100, 10)).to.equal(133.3);
    expect(estimate1RM(0, 10)).to.equal(0);
  });

  it('passwordScore rates strength from 0 to 4', () => {
    expect(passwordScore('abc')).to.equal(0);
    expect(passwordScore('abcdefgh')).to.equal(1);
    expect(passwordScore('abcdefg1')).to.equal(2);
    expect(passwordScore('Abcdefg1!')).to.equal(4);
  });

  it('timeAgo gives a short relative time', () => {
    const now = new Date('2026-01-10T12:00:00Z').getTime();
    expect(timeAgo('2026-01-10T11:59:50Z', now)).to.equal('just now');
    expect(timeAgo('2026-01-10T11:30:00Z', now)).to.equal('30m ago');
    expect(timeAgo('2026-01-10T09:00:00Z', now)).to.equal('3h ago');
    expect(timeAgo('2026-01-08T12:00:00Z', now)).to.equal('2d ago');
  });

  it('greeting depends on the hour', () => {
    expect(greeting(new Date(2026, 0, 1, 8))).to.equal('Good morning');
    expect(greeting(new Date(2026, 0, 1, 14))).to.equal('Good afternoon');
    expect(greeting(new Date(2026, 0, 1, 21))).to.equal('Good evening');
  });
});
