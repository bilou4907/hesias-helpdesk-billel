// Pages web : inscription, connexion, déconnexion.
import { Router } from 'express';
import { HttpError } from '../../lib/errors.js';
import { clearAuthCookie, setAuthCookie } from '../../lib/jwt.js';
import { guestOnly } from '../../middlewares/auth.js';
import { authLimiter } from '../../middlewares/rateLimit.js';
import { validate } from '../../middlewares/validate.js';
import { loginSchema, registerSchema } from '../../schemas/auth.schema.js';
import * as authService from '../../services/auth.service.js';

const router = Router();

router.get('/register', guestOnly, (req, res) => {
  res.render('auth/register', { title: 'Inscription' });
});

router.post(
  '/register',
  authLimiter,
  validate({ body: registerSchema }, { view: 'auth/register' }),
  async (req, res) => {
    const { email } = req.validated.body;
    try {
      const { token } = await authService.register(req.validated.body);
      setAuthCookie(res, token);
      res.redirect('/tickets');
    } catch (err) {
      // Email déjà utilisé : on réaffiche le formulaire avec le message
      if (err instanceof HttpError && err.status === 409) {
        return res.status(409).render('auth/register', {
          title: 'Inscription',
          errors: [{ message: err.message }],
          values: { email },
        });
      }
      throw err;
    }
  },
);

router.get('/login', guestOnly, (req, res) => {
  res.render('auth/login', { title: 'Connexion' });
});

router.post(
  '/login',
  authLimiter,
  validate({ body: loginSchema }, { view: 'auth/login' }),
  async (req, res) => {
    const { email } = req.validated.body;
    try {
      const { token } = await authService.login(req.validated.body);
      setAuthCookie(res, token);
      res.redirect('/tickets');
    } catch (err) {
      if (err instanceof HttpError && err.status === 401) {
        return res.status(401).render('auth/login', {
          title: 'Connexion',
          errors: [{ message: err.message }],
          values: { email },
        });
      }
      throw err;
    }
  },
);

// En POST (et pas un simple lien GET) : un autre site ne peut pas déconnecter l'utilisateur
router.post('/logout', (req, res) => {
  clearAuthCookie(res);
  res.redirect('/login');
});

export default router;
