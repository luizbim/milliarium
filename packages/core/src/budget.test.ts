import { describe, expect, it } from 'vitest';
import { estimateTokens, fitToBudget } from './budget.js';

describe('estimateTokens', () => {
  it('estimates roughly four characters per token, rounding up', () => {
    expect(estimateTokens('')).toBe(0);
    expect(estimateTokens('abcd')).toBe(1);
    expect(estimateTokens('abcde')).toBe(2);
  });
});

describe('fitToBudget', () => {
  const lines = ['line one', 'line two', 'line three', 'line four'];

  it('returns all lines joined when no budget is given', () => {
    expect(fitToBudget(lines)).toBe(lines.join('\n'));
  });

  it('returns all lines when they fit the budget', () => {
    expect(fitToBudget(lines, 1000)).toBe(lines.join('\n'));
  });

  it('drops trailing lines and says how many were omitted', () => {
    // Each of the first two lines costs 3 tokens; the third would exceed 7.
    const text = fitToBudget(lines, 7);
    expect(text).toBe('line one\nline two\n... 2 more lines omitted (raise budget_tokens)');
  });

  it('always keeps the first line so the response is never empty', () => {
    expect(fitToBudget(lines, 1)).toBe('line one\n... 3 more lines omitted (raise budget_tokens)');
  });
});
