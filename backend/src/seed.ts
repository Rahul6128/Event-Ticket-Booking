import bcrypt from 'bcryptjs';
import { defaultDbFile } from './config';
import { openDatabase } from './db';
import { toCents } from './domain/money';
import { EventRepository } from './repositories/eventRepository';
import { UserRepository } from './repositories/userRepository';
import type { Category } from './types';

// Creates a demo admin, a demo user and a handful of events. Safe to run more than once.
const db = openDatabase(defaultDbFile());
const users = new UserRepository(db);
const events = new EventRepository(db);

const accounts = [
  { name: 'Admin', email: 'admin@example.com', password: 'Admin@12345', role: 'admin' as const },
  { name: 'Demo User', email: 'user@example.com', password: 'User@12345', role: 'user' as const },
];
for (const a of accounts) {
  if (!users.findByEmail(a.email)) {
    users.create({
      name: a.name,
      email: a.email,
      passwordHash: bcrypt.hashSync(a.password, 10),
      role: a.role,
    });
  }
}

const inDays = (days: number, hour = 19) => {
  const d = new Date();
d.setDate(d.getDate() + days);
d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};

const samples: [string, string, string, Category, number, number, number][] = [
  ['JAZZ-001', 'Midnight Jazz Sessions', 'Blue Note Lounge, Jaipur', 'concert', 6, 800, 120],
  ['TECH-101', 'DevCon India 2027', 'Convention Centre, Bengaluru', 'conference', 21, 3500, 400],
  ['CRIC-777', 'Rajasthan Royals vs Mumbai', 'SMS Stadium, Jaipur', 'sports', 14, 1500, 250],
  ['PLAY-042', 'The Last Train - Stage Play', 'Ravindra Manch, Jaipur', 'theatre', 9, 600, 80],
  ['LAFF-310', 'Stand-up Saturday', 'The Comedy Loft, Delhi', 'comedy', 3, 499, 60],
  ['FEST-900', 'Pink City Food Festival', 'Jawahar Circle, Jaipur', 'festival', 30, 250, 1000],
  ['WORK-555', 'Hands-on Docker Workshop', 'Innovation Hub, Pune', 'workshop', 12, 1200, 40],
  ['ROCK-888', 'Indie Rock Night', 'Hard Rock Cafe, Mumbai', 'concert', 18, 1800, 0],
];
for (const [code, name, venue, category, days, price, seats] of samples) {
  if (!events.findByCode(code)) {
    events.insert({
      code,
      name,
      venue,
      category,
      startsAt: inDays(days),
      priceCents: toCents(price),
      seatsAvailable: seats,
    });
  }
}

console.log('Seeded. Admin: admin@example.com / Admin@12345, User: user@example.com / User@12345');
