import type { Db } from '../db';
import type { Category, EventRecord } from '../types';

interface EventRow {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: Category;
  starts_at: string;
  price_cents: number;
  seats_available: number;
}

const toEvent = (r: EventRow): EventRecord => ({
  id: r.id,
  code: r.code,
  name: r.name,
  venue: r.venue,
  category: r.category,
  startsAt: r.starts_at,
  priceCents: r.price_cents,
  seatsAvailable: r.seats_available,
});

export type NewEvent = Omit<EventRecord, 'id'>;
export type EventChanges = Partial<Omit<NewEvent, 'seatsAvailable'>>;

export interface EventFilters {
  name?: string;
  venue?: string;
  category?: Category;
  from?: string;
  to?: string;
  minPriceCents?: number;
  maxPriceCents?: number;
}

// maps our field names to column names for dynamic UPDATEs
const UPDATABLE: Record<keyof EventChanges, string> = {
  code: 'code',
  name: 'name',
  venue: 'venue',
  category: 'category',
  startsAt: 'starts_at',
  priceCents: 'price_cents',
};

/** Escapes % and _ so user input is matched literally inside a LIKE. */
const likePattern = (text: string) => `%${text.replace(/[\\%_]/g, '\\$&')}%`;

export class EventRepository {
  constructor(private readonly db: Db) {}

  insert(e: NewEvent): EventRecord {
    const info = this.db
      .prepare(
        `INSERT INTO events (code, name, venue, category, starts_at, price_cents, seats_available)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(e.code, e.name, e.venue, e.category, e.startsAt, e.priceCents, e.seatsAvailable);
    return this.findById(Number(info.lastInsertRowid))!;
  }

  findById(id: number): EventRecord | undefined {
    const row = this.db.prepare('SELECT * FROM events WHERE id = ?').get(id) as unknown as EventRow | undefined;
    return row && toEvent(row);
  }

  findByCode(code: string): EventRecord | undefined {
    const row = this.db.prepare('SELECT * FROM events WHERE code = ?').get(code) as unknown as EventRow | undefined;
    return row && toEvent(row);
  }

  /** Upcoming events (starting after `nowIso`) that match every filter given. */
  searchUpcoming(filters: EventFilters, nowIso: string): EventRecord[] {
    const where = ['starts_at > ?'];
    const params: (string | number)[] = [nowIso];

    if (filters.name) {
      where.push("name LIKE ? ESCAPE '\\'");
      params.push(likePattern(filters.name));
    }
    if (filters.venue) {
      where.push("venue LIKE ? ESCAPE '\\'");
      params.push(likePattern(filters.venue));
    }
    if (filters.category) {
      where.push('category = ?');
      params.push(filters.category);
    }
    if (filters.from) {
      where.push('starts_at >= ?');
      params.push(filters.from);
    }
    if (filters.to) {
      where.push('starts_at <= ?');
      params.push(filters.to);
    }
    if (filters.minPriceCents !== undefined) {
      where.push('price_cents >= ?');
      params.push(filters.minPriceCents);
    }
    if (filters.maxPriceCents !== undefined) {
      where.push('price_cents <= ?');
      params.push(filters.maxPriceCents);
    }

    const sql = `SELECT * FROM events WHERE ${where.join(' AND ')} ORDER BY starts_at ASC, id ASC`;
    return (this.db.prepare(sql).all(...params) as unknown as EventRow[]).map(toEvent);
  }

  update(id: number, changes: EventChanges): EventRecord | undefined {
    const entries = Object.entries(changes).filter(([, v]) => v !== undefined) as [
      keyof EventChanges,
      string | number,
    ][];
    if (entries.length > 0) {
      const setClause = entries.map(([key]) => `${UPDATABLE[key]} = ?`).join(', ');
      this.db
        .prepare(`UPDATE events SET ${setClause} WHERE id = ?`)
        .run(...entries.map(([, v]) => v), id);
    }
    return this.findById(id);
  }

  delete(id: number): void {
    this.db.prepare('DELETE FROM events WHERE id = ?').run(id);
  }

  addSeats(id: number, seats: number): void {
    this.db.prepare('UPDATE events SET seats_available = seats_available + ? WHERE id = ?').run(seats, id);
  }

  /** Takes seats only if enough are left. Returns false when it could not. */
  takeSeats(id: number, seats: number): boolean {
    const info = this.db
      .prepare(
        'UPDATE events SET seats_available = seats_available - ? WHERE id = ? AND seats_available >= ?',
      )
      .run(seats, id, seats);
    return info.changes === 1;
  }
}
