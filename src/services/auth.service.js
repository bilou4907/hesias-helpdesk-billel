// Inscription, connexion, et lecture de l'utilisateur à partir de son jeton.
import { prisma } from '../lib/prisma.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import { signToken, verifyToken } from '../lib/jwt.js';
import { conflict, unauthorized } from '../lib/errors.js';

export async function register({ email, password }) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw conflict('Un compte existe déjà avec cet email.');

  // Pas de champ "role" ici : la base met USER par défaut (@default(USER) dans le schéma)
  const user = await prisma.user.create({
    data: { email, password: await hashPassword(password) },
  });
  return { user, token: signToken(user) };
}

export async function login({ email, password }) {
  // Seul endroit où l'on demande le hash (il est masqué partout ailleurs, voir lib/prisma.js)
  const user = await prisma.user.findUnique({ where: { email }, omit: { password: false } });

  // Si le compte n'existe pas, on vérifie quand même un faux hash : la réponse prend le même
  // temps, et un attaquant ne peut pas deviner quels emails ont un compte.
  const passwordIsValid = user
    ? await verifyPassword(user.password, password)
    : await verifyAgainstDummyHash(password);

  // Même message dans les deux cas, pour la même raison
  if (!user || !passwordIsValid) throw unauthorized('Email ou mot de passe incorrect.');

  const { password: _hash, ...safeUser } = user; // on retire le hash avant de renvoyer l'utilisateur
  return { user: safeUser, token: signToken(safeUser) };
}

// Utilisé à CHAQUE requête HTTP et à chaque connexion de socket.
// Renvoie l'utilisateur si le jeton est valide et que le compte existe encore, sinon null.
export async function getUserFromToken(token) {
  if (!token) return null;

  const payload = verifyToken(token);
  if (!payload) return null;

  const id = Number(payload.sub);
  if (!Number.isInteger(id)) return null;

  // On relit le compte en base : un compte supprimé ou dont le rôle a changé
  // est pris en compte tout de suite, sans attendre l'expiration du jeton.
  return prisma.user.findUnique({ where: { id } });
}

let dummyHash;
async function verifyAgainstDummyHash(password) {
  dummyHash ??= await hashPassword('mot-de-passe-factice');
  await verifyPassword(dummyHash, password);
  return false;
}
