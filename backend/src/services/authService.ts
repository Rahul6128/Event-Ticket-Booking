import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { AppConfig } from '../config';
import { conflict, isUniqueViolation, unauthorized } from '../errors';
import type { UserRepository } from '../repositories/userRepository';
import type { Role, User, UserWithHash } from '../types';

export interface AuthResult {
  user: User;
  token: string;
}

const withoutHash = ({ id, name, email, role }: UserWithHash): User => ({ id, name, email, role });

export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly config: AppConfig,
  ) {}

  async register(input: { name: string; email: string; password: string }): Promise<AuthResult> {
    if (this.users.findByEmail(input.email)) {
      throw conflict('An account with this email already exists');
    }
    const passwordHash = await bcrypt.hash(input.password, this.config.bcryptRounds);
    try {
      // everybody who signs up through the API is a regular user
      const created = this.users.create({ name: input.name, email: input.email, passwordHash });
      const user = withoutHash(created);
      return { user, token: this.signToken(user.id, user.role) };
    } catch (err) {
      // two requests with the same email can slip past the check above
      if (isUniqueViolation(err)) throw conflict('An account with this email already exists');
      throw err;
    }
  }

  async login(input: { email: string; password: string }): Promise<AuthResult> {
    const found = this.users.findByEmail(input.email);
    const ok = found ? await bcrypt.compare(input.password, found.passwordHash) : false;
    if (!found || !ok) throw unauthorized('Invalid email or password');

    const user = withoutHash(found);
    return { user, token: this.signToken(user.id, user.role) };
  }

  private signToken(userId: number, role: Role): string {
    return jwt.sign({ role }, this.config.jwtSecret, {
      subject: String(userId),
      expiresIn: this.config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
    });
  }
}
