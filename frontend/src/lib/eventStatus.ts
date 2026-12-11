import type { EventItem } from '../api/types';

export type EventStatus = 'open' | 'sold-out' | 'started';

/** Decides whether the Book button should be usable. "Started" wins over "sold out". */
export function getEventStatus(event: Pick<EventItem, 'startsAt' | 'seatsAvailable'>, now = new Date()): EventStatus {
  if (new Date(event.startsAt).getTime() <= now.getTime()) return 'started';
  if (event.seatsAvailable <= 0) return 'sold-out';
  return 'open';
}
