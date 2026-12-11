import type { Db } from '../db';
import type { Role, UserWithHash } from '../types';

interface UserRow {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: Role;
}

const toUser = (r: UserRow): UserWithHash => ({
  id: r.id,
  name: r.name,
  email: r.email,
  role: r.role,
  passwordHash: r.password_hash,
});

export class UserRepository {
  constructor(private readonly db: Db) {}

  create(input: { name: string; email: string; passwordHash: string; role?: Role }): UserWithHash {
    const info = this.db
      .prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
      .run(input.name, input.email, input.passwordHash, input.role ?? 'user');
    return this.findById(Number(info.lastInsertRowid))!;
  }

  findByEmail(email: string): UserWithHash | undefined {
    const row = this.db.prepare('SELECT * FROM users WHERE email = ?').get(email) as unknown as UserRow | undefined;
    return row && toUser(row);
  }

  findById(id: number): UserWithHash | undefined {
    const row = this.db.prepare('SELECT * FROM users WHERE id = ?').get(id) as unknown as UserRow | undefined;
    return row && toUser(row);
  }
}
