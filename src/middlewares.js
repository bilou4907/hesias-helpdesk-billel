import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { prisma } from './prisma.js';
import { HttpError } from './errors.js';

// À chaque requête : on lit le JWT dans le cookie "token" et on retrouve l'utilisateur
export async function loadUser(req, res, next) {
  req.user = null;
  res.locals.user = null; // "user" est disponible dans toutes les vues EJS

  const token = req.cookies.token;
  if (!token) return next(); // pas connecté

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET); // vérifie la signature et l'expiration
  } catch {
    res.clearCookie('token'); // jeton faux ou expiré : on l'efface
    return next();
  }

  // On relit l'utilisateur en base : s'il a été supprimé ou a changé de rôle, on le sait tout de suite
  req.user = await prisma.user.findUnique({ where: { id: payload.id } });
  res.locals.user = req.user;
  next();
}

// Bloque les visiteurs non connectés
export function requireLogin(req, res, next) {
  if (req.user) return next();
  if (req.originalUrl.startsWith('/api')) throw new HttpError(401, 'Vous devez être connecté');
  res.redirect('/login');
}

// Bloque si l'utilisateur n'a pas un des rôles demandés. Exemple : requireRole('ADMIN')
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) throw new HttpError(403, 'Accès interdit');
    next();
  };
}

// Anti brute-force : 10 essais maximum par adresse IP toutes les 15 minutes
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: 'Trop de tentatives, réessayez dans 15 minutes.',
});
