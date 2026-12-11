import { describe, expect, it } from 'vitest';
import { hasStarted, validateTicketCount } from '../src/domain/bookingRules';
import { toCents, totalFor } from '../src/domain/money';

describe('validateTicketCount', () => {
  it('accepts a whole number within the available seats', () => {
    expect(validateTicketCount(3, 10)).toBe(3);
  });

  it('accepts exactly the number of seats left', () => {
    expect(validateTicketCount(10, 10)).toBe(10);
  });

  it.each([0, -1, -100])('rejects %s tickets', (n) => {
    expect(() => validateTicketCount(n, 10)).toThrow(/at least 1/);
  });

  it.each([1.5, NaN, Infinity, '2', null, undefined, true])('rejects non-integer value %s', (n) => {
    expect(() => validateTicketCount(n, 10)).toThrow(/whole number/);
  });

  it('rejects more tickets than seats left', () => {
    expect(() => validateTicketCount(4, 3)).toThrow('Only 3 seats left');
  });

  it('says sold out when nothing is left', () => {
    expect(() => validateTicketCount(1, 0)).toThrow(/sold out/);
  });
});

describe('hasStarted', () => {
  const now = new Date('2030-01-01T10:00:00Z');
  it('is true for a past start time', () => expect(hasStarted('2029-12-31T10:00:00Z', now)).toBe(true));
  it('is true at the exact start time', () => expect(hasStarted('2030-01-01T10:00:00Z', now)).toBe(true));
  it('is false for a future start time', () => expect(hasStarted('2030-01-01T10:00:01Z', now)).toBe(false));
});

describe('money', () => {
  it('converts to cents without float drift', () => {
    expect(toCents(19.99)).toBe(1999);
    expect(toCents(0.1 + 0.2)).toBe(30);
  });

  it('multiplies price by ticket count', () => {
    expect(totalFor(1999, 3)).toBe(5997);
  });
});
