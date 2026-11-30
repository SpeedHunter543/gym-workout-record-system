import { describe, expect, test } from 'vitest';
import { avatarColor, compact, entriesVolume, estimate1RM, initials, passwordScore, timeAgo, greeting } from '../src/utils';

describe('utils', () => {
  test('initials', () => {
    expect(initials('Qais Ahmed')).toBe('QA');
    expect(initials('madonna')).toBe('M');
    expect(initials('')).toBe('?');
  });

  test('avatarColor is deterministic', () => {
    expect(avatarColor('abc')).toBe(avatarColor('abc'));
  });

  test('compact number formatting', () => {
    expect(compact(950)).toBe('950');
    expect(compact(12400)).toBe('12.4k');
    expect(compact(100000)).toBe('100k');
    expect(compact(2_500_000)).toBe('2.5M');
  });

  test('volume and e1RM', () => {
    expect(entriesVolume([{ sets: [{ reps: 10, weight: 50 }, { reps: '5', weight: '20' }] }])).toBe(600);
    expect(estimate1RM(100, 1)).toBe(100);
    expect(estimate1RM(100, 10)).toBe(133.3);
    expect(estimate1RM(0, 10)).toBe(0);
  });

  test('passwordScore', () => {
    expect(passwordScore('abc')).toBe(0);
    expect(passwordScore('abcdefgh')).toBe(1);
    expect(passwordScore('abcdefg1')).toBe(2);
    expect(passwordScore('Abcdefg1!')).toBe(4);
  });

  test('timeAgo', () => {
    const now = new Date('2026-01-10T12:00:00Z').getTime();
    expect(timeAgo('2026-01-10T11:59:50Z', now)).toBe('just now');
    expect(timeAgo('2026-01-10T11:30:00Z', now)).toBe('30m ago');
    expect(timeAgo('2026-01-10T09:00:00Z', now)).toBe('3h ago');
    expect(timeAgo('2026-01-08T12:00:00Z', now)).toBe('2d ago');
  });

  test('greeting by hour', () => {
    expect(greeting(new Date(2026, 0, 1, 8))).toBe('Good morning');
    expect(greeting(new Date(2026, 0, 1, 14))).toBe('Good afternoon');
    expect(greeting(new Date(2026, 0, 1, 21))).toBe('Good evening');
  });
});
