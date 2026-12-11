import { describe, expect, it } from 'vitest';
import { getEventStatus } from './eventStatus';

const now = new Date('2030-01-01T10:00:00Z');
const event = (startsAt: string, seatsAvailable: number) => ({ startsAt, seatsAvailable });

describe('getEventStatus', () => {
  it('is open for a future event with seats', () => {
    expect(getEventStatus(event('2030-02-01T10:00:00Z', 5), now)).toBe('open');
  });
  it('is sold out when no seats remain', () => {
    expect(getEventStatus(event('2030-02-01T10:00:00Z', 0), now)).toBe('sold-out');
  });
  it('is started once the start time has passed', () => {
    expect(getEventStatus(event('2029-12-31T10:00:00Z', 5), now)).toBe('started');
  });
  it('treats the exact start time as started', () => {
    expect(getEventStatus(event('2030-01-01T10:00:00Z', 5), now)).toBe('started');
  });
  it('reports started even if the event is also sold out', () => {
    expect(getEventStatus(event('2029-12-31T10:00:00Z', 0), now)).toBe('started');
  });
});
