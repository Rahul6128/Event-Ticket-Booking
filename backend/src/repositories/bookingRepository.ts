import type { Db } from '../db';
import type { BookingRecord, BookingStatus, BookingWithEvent } from '../types';

interface BookingRow {
  id: number;
  user_id: number;
  event_id: number;
  tickets: number;
  total_cents: number;
  booked_at: string;
  status: BookingStatus;
  cancelled_at: string | null;
}

interface BookingJoinRow extends BookingRow {
  event_name: string;
  event_code: string;
  event_venue: string;
  event_starts_at: string;
}

const toBooking = (r: BookingRow): BookingRecord => ({
  id: r.id,
  userId: r.user_id,
  eventId: r.event_id,
  tickets: r.tickets,
  totalCents: r.total_cents,
  bookedAt: r.booked_at,
  status: r.status,
  cancelledAt: r.cancelled_at,
});

const toBookingWithEvent = (r: BookingJoinRow): BookingWithEvent => ({
  ...toBooking(r),
  eventName: r.event_name,
  eventCode: r.event_code,
  eventVenue: r.event_venue,
  eventStartsAt: r.event_starts_at,
});

export class BookingRepository {
  constructor(private readonly db: Db) {}

  insert(b: { userId: number; eventId: number; tickets: number; totalCents: number; bookedAt: string }) {
    const info = this.db
      .prepare(
        `INSERT INTO bookings (user_id, event_id, tickets, total_cents, booked_at, status)
         VALUES (?, ?, ?, ?, ?, 'confirmed')`,
      )
      .run(b.userId, b.eventId, b.tickets, b.totalCents, b.bookedAt);
    return this.findById(Number(info.lastInsertRowid))!;
  }

  findById(id: number): BookingRecord | undefined {
    const row = this.db.prepare('SELECT * FROM bookings WHERE id = ?').get(id) as unknown as BookingRow | undefined;
    return row && toBooking(row);
  }

  findByIdWithEvent(id: number): BookingWithEvent | undefined {
    const row = this.db.prepare(JOINED_SELECT + ' WHERE b.id = ?').get(id) as unknown as BookingJoinRow | undefined;
    return row && toBookingWithEvent(row);
  }

  listForUser(userId: number): BookingWithEvent[] {
    const rows = this.db
      .prepare(JOINED_SELECT + ' WHERE b.user_id = ? ORDER BY b.booked_at DESC, b.id DESC')
      .all(userId) as unknown as BookingJoinRow[];
    return rows.map(toBookingWithEvent);
  }

  countConfirmedForEvent(eventId: number): number {
    const row = this.db
      .prepare("SELECT COUNT(*) AS n FROM bookings WHERE event_id = ? AND status = 'confirmed'")
      .get(eventId) as { n: number };
    return row.n;
  }

  /** Removes every booking (cancelled ones included) for an event; used when an event is deleted. */
  deleteForEvent(eventId: number): void {
    this.db.prepare('DELETE FROM bookings WHERE event_id = ?').run(eventId);
  }

  markCancelled(id: number, cancelledAt: string): void {
    this.db
      .prepare("UPDATE bookings SET status = 'cancelled', cancelled_at = ? WHERE id = ?")
      .run(cancelledAt, id);
  }
}

const JOINED_SELECT = `
  SELECT b.*, e.name AS event_name, e.code AS event_code, e.venue AS event_venue, e.starts_at AS event_starts_at
  FROM bookings b
  JOIN events e ON e.id = b.event_id`;
