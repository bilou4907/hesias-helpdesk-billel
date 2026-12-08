// Ajout d'un commentaire dans le fil d'un ticket.
import { prisma } from '../lib/prisma.js';
import { serializeComment, USER_SUMMARY } from '../lib/serializers.js';
import { assertCanComment } from '../policies/ticket.policy.js';
import { emitCommentCreated } from '../realtime/events.js';
import { findTicketOrThrow } from './ticket.service.js';

export async function addComment(user, ticketId, content) {
  const ticket = await findTicketOrThrow(ticketId);
  // Règles : auteur du ticket ou technicien, et ticket pas fermé
  assertCanComment(user, ticket);

  const comment = await prisma.comment.create({
    data: { content, ticketId: ticket.id, authorId: user.id },
    include: { author: USER_SUMMARY },
  });

  const result = serializeComment(comment);
  emitCommentCreated(ticket, result); // apparaît en direct sur la page du ticket
  return result;
}
