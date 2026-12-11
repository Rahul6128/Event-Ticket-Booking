import { Router } from 'express';
import type { AuthService } from '../services/authService';
import { loginSchema, parse, registerSchema } from '../validation';

export function authRoutes(auth: AuthService): Router {
  const router = Router();

  router.post('/register', async (req, res) => {
    const result = await auth.register(parse(registerSchema, req.body));
    res.status(201).json(result);
  });

  router.post('/login', async (req, res) => {
    res.json(await auth.login(parse(loginSchema, req.body)));
  });

  return router;
}
