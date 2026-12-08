// Les événements temps réel envoyés aux navigateurs. Les services les appellent après
// chaque modification réussie en base.
// Envoyer à plusieurs rooms d'un coup (.to(a).to(b)) n'envoie qu'UNE fois l'événement
// à un socket qui serait dans plusieurs de ces rooms.
import { getIO, rooms } from './socket.js';

// Nouveau ticket → les techniciens le voient arriver dans leur liste
export function emitTicketCreated(ticket) {
  getIO()?.to(rooms.staff).emit('ticket:created', { ticket });
}

// Statut ou technicien modifié → l'auteur, les techniciens et la page du ticket sont prévenus.
// "actor" = qui a fait la modification (pour ne pas se notifier soi-même).
export function emitTicketUpdated(ticket, actor) {
  getIO()
    ?.to(rooms.staff)
    .to(rooms.user(ticket.authorId))
    .to(rooms.ticket(ticket.id))
    .emit('ticket:updated', { ticket, actor: { id: actor.id, email: actor.email } });
}

// Nouveau commentaire → il apparaît sur la page du ticket, et l'auteur du ticket est prévenu
export function emitCommentCreated(ticket, comment) {
  getIO()
    ?.to(rooms.staff)
    .to(rooms.user(ticket.authorId))
    .to(rooms.ticket(ticket.id))
    .emit('comment:created', { ticketId: ticket.id, ticketAuthorId: ticket.authorId, comment });
}
