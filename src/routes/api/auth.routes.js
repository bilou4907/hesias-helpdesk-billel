// API JSON : authentification. Le JWT est déposé dans un cookie httpOnly, jamais dans la réponse.
import { Router } from 'express';
import { clearAuthCookie, setAuthCookie } from '../../lib/jwt.js';
import { requireAuth } from '../../middlewares/auth.js';
import { authLimiter } from '../../middlewares/rateLimit.js';
import { validate } from '../../middlewares/validate.js';
import { loginSchema, registerSchema } from '../../schemas/auth.schema.js';
import * as authService from '../../services/auth.service.js';

const router = Router();

// 201 Created : un compte a été créé
router.post('/register', authLimiter, validate({ body: registerSchema }), async (req, res) => {
  const { user, token } = await authService.register(req.validated.body);
  setAuthCookie(res, token);
  res.status(201).json(user);
});

router.post('/login', authLimiter, validate({ body: loginSchema }), async (req, res) => {
  const { user, token } = await authService.login(req.validated.body);
  setAuthCookie(res, token);
  res.json(user);
});

// 204 No Content : c'est fait, rien à renvoyer
router.post('/logout', (req, res) => {
  clearAuthCookie(res);
  res.status(204).end();
});

router.get('/me', requireAuth, (req, res) => {
  res.json(req.user);
});

export default router;
