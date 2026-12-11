import path from 'path';

export interface AppConfig {
  jwtSecret: string;
  jwtExpiresIn: string;
  bcryptRounds: number;
  corsOrigin: string;
}

export function loadConfig(): AppConfig {
  return {
    jwtSecret: process.env.JWT_SECRET ?? 'dev-only-secret',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '4h',
    bcryptRounds: Number(process.env.BCRYPT_ROUNDS ?? 10),
    corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  };
}

export const defaultDbFile = () =>
  process.env.DB_FILE ?? path.join(process.cwd(), 'data', 'tickets.db');
