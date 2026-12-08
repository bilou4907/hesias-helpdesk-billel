// Middlewares d'authentification (qui es-tu ?) et d'autorisation (as-tu le droit ?).
import { AUTH_COOKIE, clearAuthCookie } from '../lib/jwt.js';
import { forbidden, unauthorized } from '../lib/errors.js';
import { getUserFromToken } from '../services/auth.service.js';

// Exécuté sur TOUTES les requêtes : vérifie le JWT du cookie et charge l'utilisateur.
// Il ne bloque rien : il remplit req.user (ou null). Le blocage est fait par requireAuth.
export async function authenticate(req, res, next) {
  const token = req.cookies[AUTH_COOKIE];
  req.user = await getUserFromToken(token);

  // Jeton invalide, expiré, ou compte supprimé : on efface le cookie devenu inutile
  if (token && !req.user) clearAuthCookie(res);

  res.locals.user = req.user; // "user" est disponible dans toutes les vues EJS
  next();
}

// Bloque si personne n'est connecté (401). Le middleware d'erreur redirige les pages vers /login.
export function requireAuth(req, res, next) {
  if (!req.user) throw unauthorized();
  next();
}

// Bloque si le rôle n'est pas dans la liste (403). Exemple : requireRole('ADMIN')
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) throw unauthorized();
    if (!roles.includes(req.user.role)) throw forbidden();
    next();
  };
}

// Pages de connexion / inscription : inutiles si on est déjà connecté
export function guestOnly(req, res, next) {
  if (req.user) return res.redirect('/tickets');
  next();
}
