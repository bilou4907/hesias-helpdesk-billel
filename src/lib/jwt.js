// Création et vérification du JWT, et gestion du cookie qui le transporte.
import jwt from 'jsonwebtoken';
import { env, isProduction } from '../config/env.js';

export const AUTH_COOKIE = 'token';

const cookieOptions = {
  httpOnly: true, // le JavaScript du navigateur ne peut pas lire le cookie (protège contre le vol par XSS)
  sameSite: 'lax', // le cookie n'est pas envoyé par un formulaire POST venant d'un autre site (CSRF)
  secure: isProduction, // en production, le cookie ne circule qu'en HTTPS
  path: '/',
};

// Le jeton ne contient que l'id de l'utilisateur ("sub") : le rôle est relu en base à chaque requête.
export function signToken(user) {
  return jwt.sign({}, env.JWT_SECRET, {
    subject: String(user.id),
    expiresIn: env.JWT_EXPIRES_IN,
    algorithm: 'HS256',
  });
}

// Renvoie le contenu du jeton s'il est valide, sinon null (signature fausse, expiré, mal formé...).
export function verifyToken(token) {
  try {
    // On impose l'algorithme attendu : un jeton signé autrement est refusé
    return jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    return null;
  }
}

export function setAuthCookie(res, token) {
  // Le cookie expire en même temps que le jeton qu'il contient
  const { exp } = jwt.decode(token);
  res.cookie(AUTH_COOKIE, token, { ...cookieOptions, expires: new Date(exp * 1000) });
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE, cookieOptions);
}
