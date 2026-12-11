import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { loadConfig, type AppConfig } from './config';
import type { Db } from './db';
import { authenticate } from './middleware/auth';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { BookingRepository } from './repositories/bookingRepository';
import { EventRepository } from './repositories/eventRepository';
import { UserRepository } from './repositories/userRepository';
import { authRoutes } from './routes/authRoutes';
import { bookingRoutes } from './routes/bookingRoutes';
import { eventRoutes } from './routes/eventRoutes';
import { AuthService } from './services/authService';
import { BookingService } from './services/bookingService';
import { EventService } from './services/eventService';
import type { Clock } from './types';

export interface AppDeps {
  db: Db;
  config?: AppConfig;
  /** Injected so tests can control "now". */
  clock?: Clock;
}

export function createApp({ db, config = loadConfig(), clock = () => new Date() }: AppDeps) {
  const users = new UserRepository(db);
  const events = new EventRepository(db);
  const bookings = new BookingRepository(db);

  const authService = new AuthService(users, config);
  const eventService = new EventService(db, events, bookings, clock);
  const bookingService = new BookingService(db, events, bookings, clock);

  const requireLogin = authenticate(config);

  const app = express();
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json());

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', authRoutes(authService));
  app.use('/api/events', requireLogin, eventRoutes(eventService, bookingService, clock));
  app.use('/api/bookings', requireLogin, bookingRoutes(bookingService, clock));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
