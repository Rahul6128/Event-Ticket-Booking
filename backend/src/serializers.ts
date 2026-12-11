import { fromCents } from './domain/money';
import { hasStarted } from './domain/bookingRules';
import type { BookingWithEvent, EventRecord } from './types';

export function eventDto(e: EventRecord) {
  return {
    id: e.id,
    code: e.code,
    name: e.name,
    venue: e.venue,
    category: e.category,
    startsAt: e.startsAt,
    price: fromCents(e.priceCents),
    seatsAvailable: e.seatsAvailable,
  };
}

export function bookingDto(b: BookingWithEvent, now: Date) {
  return {
    id: b.id,
    eventId: b.eventId,
    eventName: b.eventName,
    eventCode: b.eventCode,
    venue: b.eventVenue,
    startsAt: b.eventStartsAt,
    tickets: b.tickets,
    totalPrice: fromCents(b.totalCents),
    bookedAt: b.bookedAt,
    status: b.status,
    cancelledAt: b.cancelledAt,
    canCancel: b.status === 'confirmed' && !hasStarted(b.eventStartsAt, now),
  };
}
