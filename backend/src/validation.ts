import { z } from 'zod';
import { badRequest } from './errors';
import { CATEGORIES } from './types';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')),
  password: z.string().min(8, 'Password must be at least 8 characters').max(72),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

const isoDate = z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Must be a valid date');

const eventFields = {
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{3,20}$/, 'Code must be 3-20 letters, digits or dashes'),
  name: z.string().trim().min(2).max(120),
  venue: z.string().trim().min(2).max(120),
  category: z.enum(CATEGORIES),
  startsAt: isoDate,
  price: z.number().min(0, 'Price cannot be negative').max(1_000_000),
};

export const createEventSchema = z.object({
  ...eventFields,
  seatsAvailable: z.number().int('Seats must be a whole number').min(0).max(1_000_000),
});

// seats are changed through /add-seats and bookings, never through a plain update
export const updateEventSchema = z.object(eventFields).partial();

export const addSeatsSchema = z.object({
  seats: z.number().int('Seats must be a whole number').min(1, 'Add at least 1 seat').max(100_000),
});

const optionalNumber = z.coerce.number().min(0).optional();
const optionalText = z.string().trim().min(1).optional();

export const searchSchema = z.object({
  name: optionalText,
  venue: optionalText,
  category: z.enum(CATEGORIES).optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
  minPrice: optionalNumber,
  maxPrice: optionalNumber,
});

/** Runs a zod schema and turns failures into a 400 with readable messages. */
export function parse<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input ?? {});
  if (!result.success) {
    const details = result.error.issues.map((i) =>
      i.path.length ? `${i.path.join('.')}: ${i.message}` : i.message,
    );
    throw badRequest('Validation failed', details);
  }
  return result.data;
}
