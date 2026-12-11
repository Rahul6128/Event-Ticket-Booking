import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bearer, createTestContext, registerUser, type TestContext } from './helpers';

let ctx: TestContext;
beforeEach(() => {
  ctx = createTestContext();
});
afterEach(() => ctx.cleanup());

const valid = { name: 'Asha Rao', email: 'asha@example.com', password: 'secret-pass-1' };

describe('POST /api/auth/register', () => {
  it('creates a user and returns a token', async () => {
    const res = await request(ctx.app).post('/api/auth/register').send(valid);

    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ name: 'Asha Rao', email: 'asha@example.com', role: 'user' });
  });

  it('never returns the password hash', async () => {
    const res = await request(ctx.app).post('/api/auth/register').send(valid);
    expect(JSON.stringify(res.body)).not.toMatch(/hash|secret-pass/i);
  });

  it('stores the password hashed, not in plain text', async () => {
    await request(ctx.app).post('/api/auth/register').send(valid);
    const row = ctx.db.prepare('SELECT password_hash FROM users').get() as { password_hash: string };
    expect(row.password_hash).not.toBe(valid.password);
  });

  it('ignores a role sent by the client', async () => {
    const res = await request(ctx.app).post('/api/auth/register').send({ ...valid, role: 'admin' });
    expect(res.body.user.role).toBe('user');
  });

  it('rejects a duplicate email, whatever the casing', async () => {
    await request(ctx.app).post('/api/auth/register').send(valid);
    const res = await request(ctx.app)
      .post('/api/auth/register')
      .send({ ...valid, email: 'ASHA@Example.com' });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already exists/);
  });

  it.each([
    ['missing name', { ...valid, name: undefined }],
    ['bad email', { ...valid, email: 'not-an-email' }],
    ['short password', { ...valid, password: 'short' }],
    ['empty body', {}],
  ])('rejects %s', async (_label, body) => {
    const res = await request(ctx.app).post('/api/auth/register').send(body);
    expect(res.status).toBe(400);
    expect(res.body.details.length).toBeGreaterThan(0);
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with the right credentials', async () => {
    await request(ctx.app).post('/api/auth/register').send(valid);
    const res = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: valid.email, password: valid.password });

    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user.email).toBe(valid.email);
  });

  it('gives the same error for a wrong password and an unknown email', async () => {
    await request(ctx.app).post('/api/auth/register').send(valid);
    const wrongPassword = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: valid.email, password: 'nope-nope-nope' });
    const unknownEmail = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'ghost@example.com', password: 'whatever123' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error).toBe(unknownEmail.body.error);
  });
});

describe('route protection', () => {
  it('rejects requests without a token', async () => {
    const res = await request(ctx.app).get('/api/events');
    expect(res.status).toBe(401);
  });

  it('rejects a garbage token', async () => {
    const res = await request(ctx.app).get('/api/events').set(bearer('not.a.token'));
    expect(res.status).toBe(401);
  });

  it('lets a valid token through', async () => {
    const { token } = await registerUser(ctx);
    const res = await request(ctx.app).get('/api/events').set(bearer(token));
    expect(res.status).toBe(200);
  });

  it('answers malformed JSON with a 400, not a crash', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{ broken');
    expect(res.status).toBe(400);
  });
});
