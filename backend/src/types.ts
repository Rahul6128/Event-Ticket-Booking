export type Role = 'user' | 'admin';

export const CATEGORIES = [
  'concert',
  'conference',
  'sports',
  'theatre',
  'comedy',
  'festival',
  'workshop',
] as const;
export type Category = (typeof CATEGORIES)[number];

export type BookingStatus = 'confirmed' | 'cancelled';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
}

export interface UserWithHash extends User {
  passwordHash: string;
}

export interface EventRecord {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: Category;
  startsAt: string; // ISO string, always UTC
  priceCents: number;
  seatsAvailable: number;
}

export interface BookingRecord {
  id: number;
  userId: number;
  eventId: number;
  tickets: number;
  totalCents: number;
  bookedAt: string;
  status: BookingStatus;
  cancelledAt: string | null;
}

export interface BookingWithEvent extends BookingRecord {
  eventName: string;
  eventCode: string;
  eventVenue: string;
  eventStartsAt: string;
}

export type Clock = () => Date;

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: { id: number; role: Role };
    }
  }
}
