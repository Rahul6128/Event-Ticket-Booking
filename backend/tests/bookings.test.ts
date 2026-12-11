import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  bearer,
  createEvent,
  createTestContext,
  registerAdmin,
  registerUser,
  type TestContext,
} from './helpers';

let ctx: TestContext;
let admin: { token: string };
let alice: { token: string; user: { id: number } };
let bob: { token: string };
let eventId: number;

const book = (token: string, id: number, body: unknown) =>
  request(ctx.app).post(`/api/events/${id}/book`).set(bearer(token)).send(body as object);

const seatsLeft = async (id: number) =>
  (await request(ctx.app).get(`/api/events/${id}`).set(bearer(alice.token))).body.seatsAvailable as number;

beforeEach(async () => {
  ctx = createTestContext();
  admin = await registerAdmin(ctx);
  alice = await registerUser(ctx);
  bob = await registerUser(ctx);
  eventId = (await createEvent(ctx, admin.token, { price: 499.5, seatsAvailable: 10 })).id;
});
afterEach(() => ctx.cleanup());

describe('POST /api/events/:id/book', () => {
  it('books tickets and reduces the available seats', async () => {
    const res = await book(alice.token, eventId, { tickets: 3 });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ tickets: 3, status: 'confirmed', eventId, canCancel: true });
    expect(await seatsLeft(eventId)).toBe(7);
  });

  it('stores total price as ticket price x tickets', async () => {
    const res = await book(alice.token, eventId, { tickets: 3 });
    expect(res.body.totalPrice).toBe(1498.5);
  });

  it('records the time of booking', async () => {
    ctx.setNow('2030-01-05T12:30:00.000Z');
    const res = await book(alice.token, eventId, { tickets: 1 });
    expect(res.body.bookedAt).toBe('2030-01-05T12:30:00.000Z');
  });

  it('lets someone take the last seats', async () => {
    const res = await book(alice.token, eventId, { tickets: 10 });
    expect(res.status).toBe(201);
    expect(await seatsLeft(eventId)).toBe(0);
  });

  it('requires a login', async () => {
    const res = await request(ctx.app).post(`/api/events/${eventId}/book`).send({ tickets: 1 });
    expect(res.status).toBe(401);
  });

  it.each([
    ['zero', { tickets: 0 }],
    ['negative', { tickets: -2 }],
    ['fractional', { tickets: 1.5 }],
    ['a string', { tickets: '2' }],
    ['missing', {}],
  ])('rejects tickets that are %s and leaves seats alone', async (_label, body) => {
    const res = await book(alice.token, eventId, body);
    expect(res.status).toBe(400);
    expect(res.body.error).toBeTruthy();
    expect(await seatsLeft(eventId)).toBe(10);
  });

  it('rejects more tickets than seats left and leaves seats alone', async () => {
    const res = await book(alice.token, eventId, { tickets: 11 });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('Only 10 seats left');
    expect(await seatsLeft(eventId)).toBe(10);
  });

  it('rejects booking a sold out event', async () => {
    await book(alice.token, eventId, { tickets: 10 });
    const res = await book(bob.token, eventId, { tickets: 1 });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/sold out/);
  });

  it('rejects booking an event that already started', async () => {
    ctx.setNow('2030-03-01T18:00:00.000Z'); // exactly at start time
    const res = await book(alice.token, eventId, { tickets: 1 });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already started/);
  });

  it('404s for an unknown event', async () => {
    expect((await book(alice.token, 999, { tickets: 1 })).status).toBe(404);
  });

  it('never oversells when several bookings race for the last seats', async () => {
    await Promise.all([
      book(alice.token, eventId, { tickets: 6 }),
      book(bob.token, eventId, { tickets: 6 }),
    ]);
    const left = await seatsLeft(eventId);
    expect(left).toBeGreaterThanOrEqual(0);
    expect(left).toBe(4); // exactly one of the two went through
  });
});

describe('POST /api/events/:id/add-seats', () => {
  const addSeats = (token: string, body: unknown, id = eventId) =>
    request(ctx.app).post(`/api/events/${id}/add-seats`).set(bearer(token)).send(body as object);

  it('lets an admin add seats', async () => {
    const res = await addSeats(admin.token, { seats: 50 });
    expect(res.status).toBe(200);
    expect(res.body.seatsAvailable).toBe(60);
  });

  it('forbids regular users', async () => {
    expect((await addSeats(alice.token, { seats: 5 })).status).toBe(403);
  });

  it.each([{ seats: 0 }, { seats: -5 }, { seats: 2.5 }, { seats: 'ten' }, {}])(
    'rejects %j',
    async (body) => {
      expect((await addSeats(admin.token, body)).status).toBe(400);
    },
  );

  it('404s for an unknown event', async () => {
    expect((await addSeats(admin.token, { seats: 5 }, 999)).status).toBe(404);
  });

  it('makes a sold out event bookable again', async () => {
    await book(alice.token, eventId, { tickets: 10 });
    await addSeats(admin.token, { seats: 2 });
    expect((await book(bob.token, eventId, { tickets: 2 })).status).toBe(201);
  });
});

describe('GET /api/bookings/me', () => {
  it('lists only the logged in user\'s bookings, newest first', async () => {
    await book(alice.token, eventId, { tickets: 1 });
    ctx.setNow('2030-01-02T10:00:00.000Z');
    await book(alice.token, eventId, { tickets: 2 });
    await book(bob.token, eventId, { tickets: 4 });

    const res = await request(ctx.app).get('/api/bookings/me').set(bearer(alice.token));

    expect(res.status).toBe(200);
    expect(res.body.map((b: { tickets: number }) => b.tickets)).toEqual([2, 1]);
    expect(res.body[0]).toMatchObject({ eventName: 'Summer Concert', venue: 'City Arena' });
  });

  it('returns an empty list for a user with no bookings', async () => {
    const res = await request(ctx.app).get('/api/bookings/me').set(bearer(bob.token));
    expect(res.body).toEqual([]);
  });

  it('marks bookings as no longer cancellable once the event starts', async () => {
    await book(alice.token, eventId, { tickets: 1 });
    ctx.setNow('2030-03-01T18:00:01.000Z');
    const res = await request(ctx.app).get('/api/bookings/me').set(bearer(alice.token));
    expect(res.body[0].canCancel).toBe(false);
  });
});

describe('POST /api/bookings/:id/cancel', () => {
  const cancel = (token: string, id: number) =>
    request(ctx.app).post(`/api/bookings/${id}/cancel`).set(bearer(token));

  it('cancels the booking and gives the seats back', async () => {
    const booking = await book(alice.token, eventId, { tickets: 4 });
    expect(await seatsLeft(eventId)).toBe(6);

    const res = await cancel(alice.token, booking.body.id);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'cancelled', canCancel: false });
    expect(res.body.cancelledAt).toBeTruthy();
    expect(await seatsLeft(eventId)).toBe(10);
  });

  it('does not let another user cancel it', async () => {
    const booking = await book(alice.token, eventId, { tickets: 2 });
    const res = await cancel(bob.token, booking.body.id);

    expect(res.status).toBe(403);
    expect(await seatsLeft(eventId)).toBe(8);
  });

  it('does not let an admin cancel someone else\'s booking either', async () => {
    const booking = await book(alice.token, eventId, { tickets: 2 });
    expect((await cancel(admin.token, booking.body.id)).status).toBe(403);
  });

  it('cannot be cancelled twice, and seats are only returned once', async () => {
    const booking = await book(alice.token, eventId, { tickets: 3 });
    await cancel(alice.token, booking.body.id);
    const second = await cancel(alice.token, booking.body.id);

    expect(second.status).toBe(409);
    expect(second.body.error).toMatch(/already cancelled/);
    expect(await seatsLeft(eventId)).toBe(10);
  });

  it('cannot be cancelled after the event has started', async () => {
    const booking = await book(alice.token, eventId, { tickets: 3 });
    ctx.setNow('2030-03-01T18:00:00.000Z');

    const res = await cancel(alice.token, booking.body.id);
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already started/);
  });

  it('404s for an unknown booking', async () => {
    expect((await cancel(alice.token, 999)).status).toBe(404);
  });

  it('keeps the cancelled booking in the history', async () => {
    const booking = await book(alice.token, eventId, { tickets: 1 });
    await cancel(alice.token, booking.body.id);

    const res = await request(ctx.app).get('/api/bookings/me').set(bearer(alice.token));
    expect(res.body).toHaveLength(1);
    expect(res.body[0].status).toBe('cancelled');
  });
});

describe('unknown routes', () => {
  it('return a JSON 404', async () => {
    const res = await request(ctx.app).get('/api/nothing-here');
    expect(res.status).toBe(404);
    expect(res.body.error).toBeTruthy();
  });
});
