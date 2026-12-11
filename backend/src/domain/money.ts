// Prices are stored as integer cents so totals never pick up float rounding errors.

export const toCents = (price: number): number => Math.round(price * 100);

export const fromCents = (cents: number): number => cents / 100;

export const totalFor = (priceCents: number, tickets: number): number => priceCents * tickets;
