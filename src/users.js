// Le service des comptes : inscription, connexion et gestion par l'admin
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from './prisma.js';
import { HttpError } from './errors.js';

export async function register({ email, password }) {
  const hash = await bcrypt.hash(password, 10); // on ne garde jamais le mot de passe en clair
  return prisma.user.create({ data: { email, password: hash } }); // le rôle USER est mis par défaut
}

// Renvoie un JWT si l'email et le mot de passe sont bons, sinon null
export async function login({ email, password }) {
  // omit: { password: false } = ici seulement, on a besoin du hash pour le comparer
  const user = await prisma.user.findUnique({ where: { email }, omit: { password: false } });
  if (!user) return null;

  const ok = await bcrypt.compare(password, user.password);
  if (!ok) return null;

  // Le JWT contient seulement l'id. Il est signé avec le secret du .env et expire au bout d'1 jour
  return jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '1d' });
}

export function listUsers() {
  return prisma.user.findMany({ orderBy: { id: 'asc' } });
}

export function changeRole(admin, id, role) {
  if (id === admin.id) throw new HttpError(403, 'Vous ne pouvez pas changer votre propre rôle');
  return prisma.user.update({ where: { id }, data: { role } });
}

export function deleteUser(admin, id) {
  if (id === admin.id) throw new HttpError(403, 'Vous ne pouvez pas supprimer votre propre compte');
  return prisma.user.delete({ where: { id } }); // ses tickets et commentaires partent avec (Cascade)
}
