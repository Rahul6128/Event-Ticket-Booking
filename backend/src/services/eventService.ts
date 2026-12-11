import { inTransaction, type Db } from '../db';
import { toCents } from '../domain/money';
import { badRequest, conflict, isUniqueViolation, notFound } from '../errors';
import type { BookingRepository } from '../repositories/bookingRepository';
import type { EventFilters, EventRepository } from '../repositories/eventRepository';
import type { Category, Clock, EventRecord } from '../types';

export interface CreateEventInput {
  code: string;
  name: string;
  venue: string;
  category: Category;
  startsAt: string;
  price: number;
  seatsAvailable: number;
}

export type UpdateEventInput = Partial<Omit<CreateEventInput, 'seatsAvailable'>>;

export interface SearchInput {
  name?: string;
  venue?: string;
  category?: Category;
  from?: string;
  to?: string;
  minPrice?: number;
  maxPrice?: number;
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

// "2030-05-01" as an upper bound should include the whole day
const lowerBound = (v: string) => new Date(DATE_ONLY.test(v) ? `${v}T00:00:00.000Z` : v).toISOString();
const upperBound = (v: string) => new Date(DATE_ONLY.test(v) ? `${v}T23:59:59.999Z` : v).toISOString();

export class EventService {
  constructor(
    private readonly db: Db,
    private readonly events: EventRepository,
    private readonly bookings: BookingRepository,
    private readonly clock: Clock,
  ) {}

  create(input: CreateEventInput): EventRecord {
    const startsAt = this.requireFutureDate(input.startsAt);
    this.assertCodeFree(input.code);
    try {
      return this.events.insert({
        code: input.code,
        name: input.name,
        venue: input.venue,
        category: input.category,
        startsAt,
        priceCents: toCents(input.price),
        seatsAvailable: input.seatsAvailable,
      });
    } catch (err) {
      throw this.translateCodeClash(err, input.code);
    }
  }

  getById(id: number): EventRecord {
    const event = this.events.findById(id);
    if (!event) throw notFound('Event');
    return event;
  }

  /** Upcoming events, optionally narrowed down by the search filters. */
  search(input: SearchInput = {}): EventRecord[] {
    const filters: EventFilters = {
      name: input.name,
      venue: input.venue,
      category: input.category,
      from: input.from ? lowerBound(input.from) : undefined,
      to: input.to ? upperBound(input.to) : undefined,
      minPriceCents: input.minPrice === undefined ? undefined : toCents(input.minPrice),
      maxPriceCents: input.maxPrice === undefined ? undefined : toCents(input.maxPrice),
    };

    if (filters.from && filters.to && filters.from > filters.to) {
      throw badRequest('"from" date must not be after "to" date');
    }
    if (
      filters.minPriceCents !== undefined &&
      filters.maxPriceCents !== undefined &&
      filters.minPriceCents > filters.maxPriceCents
    ) {
      throw badRequest('minPrice must not be greater than maxPrice');
    }
    return this.events.searchUpcoming(filters, this.clock().toISOString());
  }

  update(id: number, input: UpdateEventInput): EventRecord {
    const existing = this.getById(id);

    if (input.code && input.code !== existing.code) this.assertCodeFree(input.code);

    try {
      return this.events.update(id, {
        code: input.code,
        name: input.name,
        venue: input.venue,
        category: input.category,
        startsAt: input.startsAt ? this.requireFutureDate(input.startsAt) : undefined,
        priceCents: input.price === undefined ? undefined : toCents(input.price),
      })!;
    } catch (err) {
      throw this.translateCodeClash(err, input.code);
    }
  }

  remove(id: number): void {
    this.getById(id);
    if (this.bookings.countConfirmedForEvent(id) > 0) {
      throw conflict('This event has confirmed bookings and cannot be deleted');
    }
    inTransaction(this.db, () => {
      this.bookings.deleteForEvent(id); // only cancelled ones can be left at this point
      this.events.delete(id);
    });
  }

  addSeats(id: number, seats: number): EventRecord {
    this.getById(id);
    this.events.addSeats(id, seats);
    return this.getById(id);
  }

  private requireFutureDate(value: string): string {
    const date = new Date(value);
    if (date.getTime() <= this.clock().getTime()) {
      throw badRequest('Event date must be in the future');
    }
    return date.toISOString();
  }

  private assertCodeFree(code: string) {
    if (this.events.findByCode(code)) {
      throw conflict(`Event code "${code}" is already in use`);
    }
  }

  private translateCodeClash(err: unknown, code?: string) {
    return isUniqueViolation(err) ? conflict(`Event code "${code}" is already in use`) : err;
  }
}
