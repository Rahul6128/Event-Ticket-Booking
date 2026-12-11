import { inTransaction, type Db } from '../db';
import { hasStarted, validateTicketCount } from '../domain/bookingRules';
import { totalFor } from '../domain/money';
import { conflict, forbidden, notFound } from '../errors';
import type { BookingRepository } from '../repositories/bookingRepository';
import type { EventRepository } from '../repositories/eventRepository';
import type { BookingWithEvent, Clock } from '../types';

export class BookingService {
  constructor(
    private readonly db: Db,
    private readonly events: EventRepository,
    private readonly bookings: BookingRepository,
    private readonly clock: Clock,
  ) {}

  /**
   * Books tickets for a user. The seat check, the seat update and the booking insert
   * run in one transaction so two people can never grab the same last seat.
   */
  book(userId: number, eventId: number, tickets: unknown): BookingWithEvent {
    const now = this.clock();

    const bookingId = inTransaction(this.db, () => {
      const event = this.events.findById(eventId);
      if (!event) throw notFound('Event');
      if (hasStarted(event.startsAt, now)) throw conflict('This event has already started');

      const count = validateTicketCount(tickets, event.seatsAvailable);

      if (!this.events.takeSeats(event.id, count)) {
        throw conflict('Not enough seats left'); // someone else got there first
      }
      return this.bookings.insert({
        userId,
        eventId: event.id,
        tickets: count,
        totalCents: totalFor(event.priceCents, count), // price is locked in at booking time
        bookedAt: now.toISOString(),
      }).id;
    });

    return this.bookings.findByIdWithEvent(bookingId)!;
  }

  listForUser(userId: number): BookingWithEvent[] {
    return this.bookings.listForUser(userId);
  }

  cancel(userId: number, bookingId: number): BookingWithEvent {
    const now = this.clock();

    inTransaction(this.db, () => {
      const booking = this.bookings.findById(bookingId);
      if (!booking) throw notFound('Booking');
      if (booking.userId !== userId) throw forbidden('You can only cancel your own bookings');
      if (booking.status === 'cancelled') throw conflict('This booking is already cancelled');

      const event = this.events.findById(booking.eventId)!;
      if (hasStarted(event.startsAt, now)) {
        throw conflict('This event has already started, so the booking can no longer be cancelled');
      }

      this.bookings.markCancelled(booking.id, now.toISOString());
      this.events.addSeats(event.id, booking.tickets);
    });

    return this.bookings.findByIdWithEvent(bookingId)!;
  }
}
