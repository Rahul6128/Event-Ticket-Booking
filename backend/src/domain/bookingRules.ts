import { badRequest, conflict } from '../errors';

/**
 * A ticket count has to be a whole number, at least 1, and no more than what is left.
 * We deliberately do not coerce strings ("2") - the API contract is a JSON number.
 */
export function validateTicketCount(tickets: unknown, seatsAvailable: number): number {
  if (typeof tickets !== 'number' || !Number.isInteger(tickets)) {
    throw badRequest('Number of tickets must be a whole number');
  }
  if (tickets < 1) {
    throw badRequest('You need to book at least 1 ticket');
  }
  if (tickets > seatsAvailable) {
    throw conflict(
      seatsAvailable === 0
        ? 'This event is sold out'
        : `Only ${seatsAvailable} seat${seatsAvailable === 1 ? '' : 's'} left`,
    );
  }
  return tickets;
}

export const hasStarted = (startsAtIso: string, now: Date): boolean =>
  new Date(startsAtIso).getTime() <= now.getTime();
