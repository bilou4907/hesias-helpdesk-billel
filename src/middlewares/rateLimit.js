// Limitation du nombre de tentatives sur les routes visées par le "brute-force"
// (essayer des milliers de mots de passe) : connexion et inscription.
import { rateLimit } from 'express-rate-limit';
import { tooManyRequests } from '../lib/errors.js';

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // fenêtre de 15 minutes
  limit: 10, // 10 échecs maximum par adresse IP dans la fenêtre
  skipSuccessfulRequests: true, // seules les tentatives ratées comptent
  standardHeaders: 'draft-8', // en-tête RateLimit pour indiquer la limite au client
  legacyHeaders: false,
  // On passe par notre middleware d'erreur : réponse JSON pour l'API, page d'erreur pour le web
  handler: (req, res, next) => {
    next(tooManyRequests('Trop de tentatives. Réessayez dans quelques minutes.'));
  },
});
