// Gestion des comptes par l'admin : liste, changement de rôle, suppression.
import { prisma } from '../lib/prisma.js';
import { forbidden, notFound } from '../lib/errors.js';

export function listUsers() {
  // Le mot de passe est masqué automatiquement (omit global dans lib/prisma.js)
  return prisma.user.findMany({
    orderBy: { createdAt: 'asc' },
    include: { _count: { select: { tickets: true, assignedTickets: true } } },
  });
}

export async function changeRole(admin, userId, role) {
  // Un admin ne peut pas se retirer ses propres droits (sinon plus personne ne gère les comptes)
  if (admin.id === userId) throw forbidden('Vous ne pouvez pas modifier votre propre rôle.');
  await findUserOrThrow(userId);

  // Si le compte redevient simple utilisateur, ses tickets en cours sont libérés
  const operations = [prisma.user.update({ where: { id: userId }, data: { role } })];
  if (role === 'USER') operations.unshift(releaseTicketsInProgress(userId));

  // $transaction : tout est enregistré, ou rien (pas d'état à moitié modifié)
  const results = await prisma.$transaction(operations);
  return results.at(-1);
}

export async function deleteUser(admin, userId) {
  if (admin.id === userId) throw forbidden('Vous ne pouvez pas supprimer votre propre compte.');
  await findUserOrThrow(userId);

  // La suppression efface aussi ses tickets et commentaires (onDelete: Cascade dans le schéma).
  // Les tickets qui lui étaient assignés deviennent "non assignés" (onDelete: SetNull) :
  // on remet d'abord ceux qui étaient EN_COURS au statut OUVERT pour qu'un autre technicien les prenne.
  await prisma.$transaction([
    releaseTicketsInProgress(userId),
    prisma.user.delete({ where: { id: userId } }),
  ]);
}

function releaseTicketsInProgress(technicianId) {
  return prisma.ticket.updateMany({
    where: { assigneeId: technicianId, status: 'EN_COURS' },
    data: { assigneeId: null, status: 'OUVERT' },
  });
}

async function findUserOrThrow(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw notFound('Compte introuvable.');
  return user;
}
