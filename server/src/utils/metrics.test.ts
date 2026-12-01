import { describe, it, expect } from 'vitest';
import {
  calculateNewToday,
  calculateNewTodayBigInt,
  evaluateTargetStatus,
} from './metrics.js';

describe('Target Red/Green Logic', () => {
  it('returns RED when postedToday is less than dailyTarget', () => {
    expect(evaluateTargetStatus(0, 5)).toBe('RED');
    expect(evaluateTargetStatus(4, 5)).toBe('RED');
  });

  it('returns GREEN when postedToday meets or exceeds dailyTarget', () => {
    expect(evaluateTargetStatus(5, 5)).toBe('GREEN');
    expect(evaluateTargetStatus(8, 5)).toBe('GREEN');
  });
});

describe('New-Today Calculation', () => {
  it('calculates positive difference from yesterday snapshot', () => {
    expect(calculateNewToday(1500, 1380)).toBe(120);
    expect(calculateNewTodayBigInt(25000n, 20000n)).toBe(5000);
  });

  it('clamps to 0 when yesterday is missing or today is lower', () => {
    expect(calculateNewToday(1500, null)).toBe(0);
    expect(calculateNewToday(1500, undefined)).toBe(0);
    expect(calculateNewToday(1200, 1500)).toBe(0);
    expect(calculateNewTodayBigInt(1000n, 1500n)).toBe(0);
  });
});
