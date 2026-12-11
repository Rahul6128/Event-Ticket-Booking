import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  bearer,
  createEvent,
  createTestContext,
  registerAdmin,
  registerUser,
  sampleEvent,
  type TestContext,
} from './helpers';

let ctx: TestContext;
let admin: { token: string };
let user: { token: string };

beforeEach(async () => {
  ctx = createTestContext();
  admin = await registerAdmin(ctx);
  user = await registerUser(ctx);
});
afterEach(() => ctx.cleanup());

describe('POST /api/events', () => {
  it('lets an admin create an event', async () => {
    const res = await request(ctx.app).post('/api/events').set(bearer(admin.token)).send(sampleEvent());

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      code: 'CONC-001',
      name: 'Summer Concert',
      category: 'concert',
      price: 500,
      seatsAvailable: 10,
    });
    expect(res.body.id).toEqual(expect.any(Number));
  });

  it('normalises the event code to upper case', async () => {
    const res = await request(ctx.app)
      .post('/api/events')
      .set(bearer(admin.token))
      .send(sampleEvent({ code: 'conc-001' }));
    expect(res.body.code).toBe('CONC-001');
  });

  it('forbids regular users', async () => {
    const res = await request(ctx.app).post('/api/events').set(bearer(user.token)).send(sampleEvent());
    expect(res.status).toBe(403);
  });

  it('rejects a duplicate event code', async () => {
    await createEvent(ctx, admin.token);
    const res = await request(ctx.app)
      .post('/api/events')
      .set(bearer(admin.token))
      .send(sampleEvent({ name: 'Another show' }));

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/CONC-001.*already in use/);
  });

  it('treats codes that differ only in case as duplicates', async () => {
    await createEvent(ctx, admin.token);
    const res = await request(ctx.app)
      .post('/api/events')
      .set(bearer(admin.token))
      .send(sampleEvent({ code: 'conc-001' }));
    expect(res.status).toBe(409);
  });

  it('rejects an event in the past', async () => {
    const res = await request(ctx.app)
      .post('/api/events')
      .set(bearer(admin.token))
      .send(sampleEvent({ startsAt: '2029-01-01T10:00:00.000Z' }));
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/future/);
  });

  it.each([
    ['negative price', { price: -5 }],
    ['fractional seats', { seatsAvailable: 2.5 }],
    ['negative seats', { seatsAvailable: -1 }],
    ['unknown category', { category: 'rodeo' }],
    ['invalid date', { startsAt: 'next friday' }],
    ['bad code', { code: 'a b' }],
    ['string price', { price: '500' }],
  ])('rejects %s', async (_label, override) => {
    const res = await request(ctx.app)
      .post('/api/events')
      .set(bearer(admin.token))
      .send(sampleEvent(override));
    expect(res.status).toBe(400);
  });
});

describe('GET /api/events', () => {
  it('lists upcoming events in date order', async () => {
    await createEvent(ctx, admin.token, { code: 'LATE-1', startsAt: '2030-06-01T10:00:00.000Z' });
    await createEvent(ctx, admin.token, { code: 'SOON-1', startsAt: '2030-02-01T10:00:00.000Z' });

    const res = await request(ctx.app).get('/api/events').set(bearer(user.token));

    expect(res.status).toBe(200);
    expect(res.body.map((e: { code: string }) => e.code)).toEqual(['SOON-1', 'LATE-1']);
  });

  it('hides events that have already started', async () => {
    await createEvent(ctx, admin.token, { code: 'OLD-1', startsAt: '2030-02-01T10:00:00.000Z' });
    await createEvent(ctx, admin.token, { code: 'NEW-1', startsAt: '2030-06-01T10:00:00.000Z' });
    ctx.setNow('2030-03-01T00:00:00.000Z');

    const res = await request(ctx.app).get('/api/events').set(bearer(user.token));
    expect(res.body.map((e: { code: string }) => e.code)).toEqual(['NEW-1']);
  });
});

describe('GET /api/events/search', () => {
  beforeEach(async () => {
    await createEvent(ctx, admin.token, {
      code: 'ROCK-1', name: 'Rock Night', venue: 'City Arena', category: 'concert',
      startsAt: '2030-02-10T20:00:00.000Z', price: 1000,
    });
    await createEvent(ctx, admin.token, {
      code: 'TECH-1', name: 'Tech Summit', venue: 'Expo Hall', category: 'conference',
      startsAt: '2030-03-15T09:00:00.000Z', price: 3000,
    });
    await createEvent(ctx, admin.token, {
      code: 'CUP-1', name: 'Cup Final', venue: 'City Stadium', category: 'sports',
      startsAt: '2030-04-20T15:00:00.000Z', price: 250,
    });
  });

  const search = async (query: Record<string, string>) => {
    const res = await request(ctx.app).get('/api/events/search').query(query).set(bearer(user.token));
    return { status: res.status, codes: (res.body as { code: string }[]).map?.((e) => e.code) ?? [], body: res.body };
  };

  it('finds by name, ignoring case and matching part of the word', async () => {
    expect((await search({ name: 'summ' })).codes).toEqual(['TECH-1']);
  });

  it('finds by venue', async () => {
    expect((await search({ venue: 'city' })).codes).toEqual(['ROCK-1', 'CUP-1']);
  });

  it('finds by category', async () => {
    expect((await search({ category: 'sports' })).codes).toEqual(['CUP-1']);
  });

  it('finds by date range, including the whole last day', async () => {
    expect((await search({ from: '2030-02-01', to: '2030-03-15' })).codes).toEqual(['ROCK-1', 'TECH-1']);
  });

  it('finds by price range', async () => {
    expect((await search({ minPrice: '500', maxPrice: '1500' })).codes).toEqual(['ROCK-1']);
  });

  it('combines filters', async () => {
    expect((await search({ venue: 'city', maxPrice: '500' })).codes).toEqual(['CUP-1']);
  });

  it('returns an empty list when nothing matches', async () => {
    expect((await search({ name: 'zzz' })).codes).toEqual([]);
  });

  it('treats % and _ in the search text literally', async () => {
    expect((await search({ name: '%' })).codes).toEqual([]);
  });

  it('is not routed to /:id', async () => {
    expect((await search({})).status).toBe(200);
  });

  it.each([
    ['reversed price range', { minPrice: '900', maxPrice: '100' }],
    ['reversed dates', { from: '2030-05-01', to: '2030-01-01' }],
    ['invalid date', { from: 'soon' }],
    ['non numeric price', { minPrice: 'cheap' }],
    ['unknown category', { category: 'rodeo' }],
  ])('rejects %s', async (_label, query) => {
    expect((await search(query)).status).toBe(400);
  });
});

describe('GET /api/events/:id', () => {
  it('returns the event', async () => {
    const created = await createEvent(ctx, admin.token);
    const res = await request(ctx.app).get(`/api/events/${created.id}`).set(bearer(user.token));
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(created.id);
  });

  it('404s for an unknown event', async () => {
    const res = await request(ctx.app).get('/api/events/999').set(bearer(user.token));
    expect(res.status).toBe(404);
  });

  it('400s for a bad id', async () => {
    const res = await request(ctx.app).get('/api/events/abc').set(bearer(user.token));
    expect(res.status).toBe(400);
  });
});

describe('PUT /api/events/:id', () => {
  it('lets an admin update details', async () => {
    const { id } = await createEvent(ctx, admin.token);
    const res = await request(ctx.app)
      .put(`/api/events/${id}`)
      .set(bearer(admin.token))
      .send({ name: 'Winter Concert', price: 650 });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ name: 'Winter Concert', price: 650, venue: 'City Arena' });
  });

  it('forbids regular users', async () => {
    const { id } = await createEvent(ctx, admin.token);
    const res = await request(ctx.app).put(`/api/events/${id}`).set(bearer(user.token)).send({ name: 'Hacked' });
    expect(res.status).toBe(403);
  });

  it('rejects a code that belongs to another event', async () => {
    await createEvent(ctx, admin.token, { code: 'AAA-1' });
    const { id } = await createEvent(ctx, admin.token, { code: 'BBB-1' });

    const res = await request(ctx.app).put(`/api/events/${id}`).set(bearer(admin.token)).send({ code: 'AAA-1' });
    expect(res.status).toBe(409);
  });

  it('allows keeping the event\'s own code', async () => {
    const { id } = await createEvent(ctx, admin.token);
    const res = await request(ctx.app).put(`/api/events/${id}`).set(bearer(admin.token)).send({ code: 'CONC-001' });
    expect(res.status).toBe(200);
  });

  it('does not let seats be edited directly', async () => {
    const { id } = await createEvent(ctx, admin.token);
    const res = await request(ctx.app).put(`/api/events/${id}`).set(bearer(admin.token)).send({ seatsAvailable: 999 });
    expect(res.body.seatsAvailable).toBe(10);
  });

  it('rejects moving the event into the past', async () => {
    const { id } = await createEvent(ctx, admin.token);
    const res = await request(ctx.app)
      .put(`/api/events/${id}`)
      .set(bearer(admin.token))
      .send({ startsAt: '2020-01-01T00:00:00.000Z' });
    expect(res.status).toBe(400);
  });

  it('404s for an unknown event', async () => {
    const res = await request(ctx.app).put('/api/events/999').set(bearer(admin.token)).send({ name: 'x y' });
    expect(res.status).toBe(404);
  });

  it('does not change existing bookings\' total when the price changes', async () => {
    const { id } = await createEvent(ctx, admin.token);
    await request(ctx.app).post(`/api/events/${id}/book`).set(bearer(user.token)).send({ tickets: 2 });
    await request(ctx.app).put(`/api/events/${id}`).set(bearer(admin.token)).send({ price: 900 });

    const mine = await request(ctx.app).get('/api/bookings/me').set(bearer(user.token));
    expect(mine.body[0].totalPrice).toBe(1000);
  });
});

describe('DELETE /api/events/:id', () => {
  it('lets an admin delete an event', async () => {
    const { id } = await createEvent(ctx, admin.token);
    const res = await request(ctx.app).delete(`/api/events/${id}`).set(bearer(admin.token));
    expect(res.status).toBe(204);

    const after = await request(ctx.app).get(`/api/events/${id}`).set(bearer(user.token));
    expect(after.status).toBe(404);
  });

  it('forbids regular users', async () => {
    const { id } = await createEvent(ctx, admin.token);
    const res = await request(ctx.app).delete(`/api/events/${id}`).set(bearer(user.token));
    expect(res.status).toBe(403);
  });

  it('refuses while there are confirmed bookings', async () => {
    const { id } = await createEvent(ctx, admin.token);
    await request(ctx.app).post(`/api/events/${id}/book`).set(bearer(user.token)).send({ tickets: 1 });

    const res = await request(ctx.app).delete(`/api/events/${id}`).set(bearer(admin.token));
    expect(res.status).toBe(409);
  });

  it('works once every booking has been cancelled', async () => {
    const { id } = await createEvent(ctx, admin.token);
    const booked = await request(ctx.app).post(`/api/events/${id}/book`).set(bearer(user.token)).send({ tickets: 1 });
    await request(ctx.app).post(`/api/bookings/${booked.body.id}/cancel`).set(bearer(user.token));

    const res = await request(ctx.app).delete(`/api/events/${id}`).set(bearer(admin.token));
    expect(res.status).toBe(204);
  });
});
