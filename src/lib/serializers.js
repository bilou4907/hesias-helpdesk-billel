// Ce qu'on expose d'un ticket ou d'un commentaire (API JSON, vues EJS et événements Socket.IO).
// Un seul endroit décide des champs envoyés : aucun risque d'envoyer un mot de passe par erreur.

// Les seuls champs d'un utilisateur qu'on joint à un ticket ou à un commentaire
export const USER_SUMMARY = { select: { id: true, email: true, role: true } };

// Ce que Prisma doit charger avec un ticket pour pouvoir l'afficher
export const TICKET_INCLUDE = {
  author: USER_SUMMARY,
  assignee: USER_SUMMARY,
  _count: { select: { comments: true } }, // nombre de commentaires, calculé par la base
};

export function serializeTicket(ticket) {
  return {
    id: ticket.id,
    title: ticket.title,
    description: ticket.description,
    priority: ticket.priority,
    status: ticket.status,
    createdAt: ticket.createdAt,
    updatedAt: ticket.updatedAt,
    authorId: ticket.authorId,
    assigneeId: ticket.assigneeId,
    author: ticket.author,
    assignee: ticket.assignee,
    commentCount: ticket._count.comments,
  };
}

export function serializeComment(comment) {
  return {
    id: comment.id,
    content: comment.content,
    createdAt: comment.createdAt,
    ticketId: comment.ticketId,
    author: comment.author,
  };
}
