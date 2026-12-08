// Logique des tickets : lecture, création, prise en charge, changement de statut.
// Chaque fonction reçoit l'utilisateur connecté et vérifie les règles métier (policies)
// avant de toucher à la base. Les routes web ET l'API passent par ici.
import { prisma } from '../lib/prisma.js';
import { conflict, notFound } from '../lib/errors.js';
import { serializeComment, serializeTicket, TICKET_INCLUDE, USER_SUMMARY } from '../lib/serializers.js';
import {
  assertCanChangeStatus,
  assertCanTake,
  assertCanView,
  isStaff,
} from '../policies/ticket.policy.js';
import { emitTicketCreated, emitTicketUpdated } from '../realtime/events.js';

export async function listTickets(user, { status } = {}) {
  const where = {};
  if (status) where.status = status;

  // Règle : un utilisateur ne voit que ses propres tickets, les plus récents en premier
  if (!isStaff(user)) {
    where.authorId = user.id;
    const tickets = await prisma.ticket.findMany({
      where,
      include: TICKET_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
    return tickets.map(serializeTicket);
  }

  // Techniciens : tous les tickets, triés en JavaScript (voir compareForStaff)
  const tickets = await prisma.ticket.findMany({ where, include: TICKET_INCLUDE });
  return tickets.sort(compareForStaff).map(serializeTicket);
}

// SQLite stocke les enums comme du texte : un ORDER BY trierait les priorités par ordre
// alphabétique (BASSE, HAUTE, NORMALE). On donne donc un rang à chaque priorité.
const PRIORITY_RANK = { HAUTE: 0, NORMALE: 1, BASSE: 2 };

// Ordre de la liste des techniciens :
// 1) les tickets non assignés d'abord, 2) puis par priorité, 3) puis du plus ancien au plus récent
// (le ticket qui attend depuis le plus longtemps passe en premier).
export function compareForStaff(a, b) {
  const aAssigned = a.assigneeId !== null;
  const bAssigned = b.assigneeId !== null;
  if (aAssigned !== bAssigned) return aAssigned ? 1 : -1;

  const byPriority = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  if (byPriority !== 0) return byPriority;

  return a.createdAt - b.createdAt;
}

export async function getTicket(user, ticketId) {
  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    include: {
      ...TICKET_INCLUDE,
      comments: { orderBy: { createdAt: 'asc' }, include: { author: USER_SUMMARY } },
    },
  });
  if (!ticket) throw notFound('Ticket introuvable.');
  assertCanView(user, ticket);

  return { ...serializeTicket(ticket), comments: ticket.comments.map(serializeComment) };
}

// Version courte : juste le ticket, pour vérifier les droits avant une action
export async function findTicketOrThrow(ticketId) {
  const ticket = await prisma.ticket.findUnique({ where: { id: ticketId } });
  if (!ticket) throw notFound('Ticket introuvable.');
  return ticket;
}

export async function createTicket(user, data) {
  const ticket = await prisma.ticket.create({
    data: { ...data, authorId: user.id }, // l'auteur vient du jeton, jamais du formulaire
    include: TICKET_INCLUDE,
  });
  const result = serializeTicket(ticket);
  emitTicketCreated(result); // les techniciens le voient arriver en direct
  return result;
}

// Un technicien prend le ticket : il lui est assigné et passe EN_COURS
export async function takeTicket(user, ticketId) {
  const ticket = await findTicketOrThrow(ticketId);
  assertCanTake(user, ticket);
  return applyUpdate(user, ticket, { assigneeId: user.id, status: 'EN_COURS' });
}

export async function changeStatus(user, ticketId, newStatus) {
  const ticket = await findTicketOrThrow(ticketId);
  assertCanView(user, ticket); // un utilisateur ne touche pas aux tickets des autres
  assertCanChangeStatus(user, ticket, newStatus);
  return applyUpdate(user, ticket, { status: newStatus });
}

// Enregistre la modification SEULEMENT si le ticket n'a pas changé depuis qu'on l'a lu.
// Exemple : deux techniciens cliquent sur "Prendre" en même temps. Les deux lisent le ticket
// "non assigné", mais seul le premier update trouve encore le ticket dans cet état ;
// le second ne modifie rien (count = 0) et reçoit une erreur 409.
async function applyUpdate(user, ticket, data) {
  const { count } = await prisma.ticket.updateMany({
    where: { id: ticket.id, status: ticket.status, assigneeId: ticket.assigneeId },
    data,
  });
  if (count === 0) {
    throw conflict('Le ticket vient d’être modifié par quelqu’un d’autre. Rechargez la page.');
  }

  const updated = await prisma.ticket.findUnique({ where: { id: ticket.id }, include: TICKET_INCLUDE });
  const result = serializeTicket(updated);
  // L'auteur (et toute personne sur la page du ticket) voit le changement sans recharger
  emitTicketUpdated(result, user);
  return result;
}
