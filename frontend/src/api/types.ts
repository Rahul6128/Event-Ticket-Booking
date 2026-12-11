export type Role = 'user' | 'admin';

export const CATEGORIES = [
  'concert', 'conference', 'sports', 'theatre', 'comedy', 'festival', 'workshop',
] as const;
export type Category = (typeof CATEGORIES)[number];

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
}

export interface EventItem {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: Category;
  startsAt: string;
  price: number;
  seatsAvailable: number;
}

export interface Booking {
  id: number;
  eventId: number;
  eventName: string;
  eventCode: string;
  venue: string;
  startsAt: string;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: 'confirmed' | 'cancelled';
  cancelledAt: string | null;
  canCancel: boolean;
}

export interface EventSearch {
  name?: string;
  venue?: string;
  category?: string;
  from?: string;
  to?: string;
  minPrice?: string;
  maxPrice?: string;
}

export interface EventPayload {
  code: string;
  name: string;
  venue: string;
  category: Category;
  startsAt: string;
  price: number;
  seatsAvailable?: number;
}
