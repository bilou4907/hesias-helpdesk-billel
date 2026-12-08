// Le service des tickets : toutes les règles métier sont vérifiées ici, côté serveur
import { prisma } from './prisma.js';
import { HttpError } from './errors.js';
import { sendToTechs, sendToAuthorAndTechs } from './socket.js';

// Un technicien ou un admin
const isTech = (user) => user.role === 'TECH' || user.role === 'ADMIN';

// Ce qu'on charge avec chaque ticket : l'auteur, le technicien et le nombre de commentaires
const include = {
  author: true,
  assignee: true,
  _count: { select: { comments: true } },
};

// Le cycle de vie : depuis chaque statut, vers quels statuts on peut aller
const TRANSITIONS = {
  OUVERT: ['EN_COURS'],
  EN_COURS: ['RESOLU'],
  RESOLU: ['FERME', 'OUVERT'], // OUVERT = l'auteur rouvre son ticket
  FERME: [], // un ticket fermé ne bouge plus
};

const PRIORITY_ORDER = { HAUTE: 1, NORMALE: 2, BASSE: 3 };

// La liste : un utilisateur voit ses tickets, un technicien voit tout
export async function listTickets(user, status) {
  const where = {};
  if (!isTech(user)) where.authorId = user.id;
  if (status) where.status = status;

  const tickets = await prisma.ticket.findMany({ where, include, orderBy: { createdAt: 'desc' } });

  // Pour les techniciens : les non assignés d'abord, puis par priorité, puis le plus ancien d'abord
  if (isTech(user)) {
    tickets.sort(
      (a, b) =>
        (a.assigneeId ? 1 : 0) - (b.assigneeId ? 1 : 0) ||
        PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] ||
        a.createdAt - b.createdAt,
    );
  }
  return tickets;
}

// Un ticket et ses commentaires, si l'utilisateur a le droit de le voir
export async function getTicket(user, id) {
  const ticket = await prisma.ticket.findUnique({
    where: { id },
    include: { ...include, comments: { include: { author: true }, orderBy: { createdAt: 'asc' } } },
  });
  if (!ticket) throw new HttpError(404, 'Ticket introuvable');
  // Un utilisateur ne voit que ses propres tickets
  if (!isTech(user) && ticket.authorId !== user.id) throw new HttpError(403, "Ce ticket n'est pas à vous");
  return ticket;
}

export async function createTicket(user, data) {
  const ticket = await prisma.ticket.create({ data: { ...data, authorId: user.id }, include });
  sendToTechs('ticket:new', ticket); // les techniciens le voient arriver en direct
  return ticket;
}

export async function addComment(user, ticketId, content) {
  const ticket = await getTicket(user, ticketId); // vérifie que c'est l'auteur ou un technicien
  if (ticket.status === 'FERME') throw new HttpError(409, 'Ticket fermé : on ne peut plus le commenter');

  const comment = await prisma.comment.create({
    data: { content, ticketId, authorId: user.id },
    include: { author: true },
  });
  sendToAuthorAndTechs(ticket.authorId, 'comment:new', comment);
  return comment;
}

// Prendre un ticket : il est assigné au technicien et passe EN_COURS
export async function takeTicket(user, id) {
  if (!isTech(user)) throw new HttpError(403, 'Réservé aux techniciens');
  const ticket = await getTicket(user, id);

  if (ticket.status !== 'OUVERT' && ticket.status !== 'EN_COURS') {
    throw new HttpError(409, `Un ticket ${ticket.status} ne peut pas être pris`);
  }
  // Déjà pris par un autre technicien : seul l'admin peut le reprendre
  if (ticket.assigneeId && ticket.assigneeId !== user.id && user.role !== 'ADMIN') {
    throw new HttpError(409, 'Ce ticket est déjà pris par un autre technicien');
  }
  return saveTicket(ticket, { assigneeId: user.id, status: 'EN_COURS' });
}

// Changer le statut d'un ticket
export async function changeStatus(user, id, status) {
  const ticket = await getTicket(user, id);

  if (ticket.status === 'FERME') throw new HttpError(409, 'Ticket fermé : son statut ne change plus');
  if (!TRANSITIONS[ticket.status].includes(status)) {
    throw new HttpError(409, `Impossible de passer de ${ticket.status} à ${status}`);
  }

  // RESOLU -> OUVERT : seul l'auteur rouvre son ticket
  if (status === 'OUVERT') {
    if (ticket.authorId !== user.id) throw new HttpError(403, "Seul l'auteur peut rouvrir son ticket");
    return saveTicket(ticket, { status });
  }

  // Les autres changements : seulement les techniciens et l'admin
  if (!isTech(user)) throw new HttpError(403, 'Réservé aux techniciens');
  if (status === 'EN_COURS') return takeTicket(user, id); // passer EN_COURS = prendre le ticket
  return saveTicket(ticket, { status });
}

// Enregistre la modification puis prévient l'auteur et les techniciens en direct
async function saveTicket(ticket, data) {
  const updated = await prisma.ticket.update({ where: { id: ticket.id }, data, include });
  sendToAuthorAndTechs(updated.authorId, 'ticket:updated', updated);
  return updated;
}
