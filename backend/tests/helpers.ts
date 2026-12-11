import fs from 'fs';
import os from 'os';
import path from 'path';
import request from 'supertest';
import { createApp } from '../src/app';
import { openDatabase, type Db } from '../src/db';
import type { AppConfig } from '../src/config';

export const START = new Date('2030-01-01T10:00:00.000Z');

const testConfig: AppConfig = {
  jwtSecret: 'test-secret',
  jwtExpiresIn: '1h',
  bcryptRounds: 4,
  corsOrigin: '*',
};

export interface TestContext {
  db: Db;
  app: ReturnType<typeof createApp>;
  /** Moves the fake clock. */
  setNow(iso: string): void;
  cleanup(): void;
}

/** Fresh app + fresh sqlite file per test, with a clock we control. */
export function createTestContext(): TestContext {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tickets-'));
  const db = openDatabase(path.join(dir, 'test.db'));
  let now = new Date(START);
  const app = createApp({ db, config: testConfig, clock: () => new Date(now) });
  return {
    db,
    app,
    setNow: (iso) => {
      now = new Date(iso);
    },
    cleanup: () => {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

let counter = 0;

export async function registerUser(ctx: TestContext, overrides: Record<string, string> = {}) {
  counter += 1;
  const body = {
    name: 'Test User',
    email: `user${counter}@example.com`,
    password: 'password123',
    ...overrides,
  };
  const res = await request(ctx.app).post('/api/auth/register').send(body);
  return { ...res.body, credentials: body } as {
    token: string;
    user: { id: number; role: string };
    credentials: typeof body;
  };
}

export async function registerAdmin(ctx: TestContext) {
  const { credentials } = await registerUser(ctx);
  ctx.db.prepare("UPDATE users SET role = 'admin' WHERE email = ?").run(credentials.email);
  const res = await request(ctx.app)
    .post('/api/auth/login')
    .send({ email: credentials.email, password: credentials.password });
  return res.body as { token: string; user: { id: number; role: string } };
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

export const sampleEvent = (overrides: Record<string, unknown> = {}) => ({
  code: 'CONC-001',
  name: 'Summer Concert',
  venue: 'City Arena',
  category: 'concert',
  startsAt: '2030-03-01T18:00:00.000Z',
  price: 500,
  seatsAvailable: 10,
  ...overrides,
});

export async function createEvent(ctx: TestContext, adminToken: string, overrides = {}) {
  const res = await request(ctx.app)
    .post('/api/events')
    .set(bearer(adminToken))
    .send(sampleEvent(overrides));
  return res.body as { id: number; seatsAvailable: number; price: number };
}
