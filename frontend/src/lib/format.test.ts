import { describe, expect, it } from 'vitest';
import { formatPrice, toLocalInputValue } from './format';

describe('formatPrice', () => {
  it('shows zero as Free', () => expect(formatPrice(0)).toBe('Free'));
  it('formats rupees with grouping', () => expect(formatPrice(12500)).toBe('₹12,500.00'));
});

describe('toLocalInputValue', () => {
  it('produces the datetime-local format', () => {
    expect(toLocalInputValue('2030-05-01T08:05:00Z')).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  });
});
