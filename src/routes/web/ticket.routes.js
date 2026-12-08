// Pages web des tickets. Les formulaires HTML ne connaissent que GET et POST :
// les actions (prendre, changer le statut, commenter) sont donc des POST, suivis d'une redirection.
import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { idParamsSchema } from '../../schemas/common.schema.js';
import { commentSchema } from '../../schemas/comment.schema.js';
import {
  createTicketSchema,
  listTicketsQuerySchema,
  statusSchema,
} from '../../schemas/ticket.schema.js';
import { getAvailableActions, isStaff } from '../../policies/ticket.policy.js';
import * as ticketService from '../../services/ticket.service.js';
import * as commentService from '../../services/comment.service.js';

const router = Router();
router.use(requireAuth); // toutes les pages de tickets demandent d'être connecté

// Liste : "mes tickets" pour un utilisateur, tous les tickets pour un technicien
router.get('/', validate({ query: listTicketsQuerySchema }), async (req, res) => {
  const { status } = req.validated.query;
  const tickets = await ticketService.listTickets(req.user, { status });
  res.render('tickets/list', {
    title: isStaff(req.user) ? 'Tous les tickets' : 'Mes tickets',
    page: 'ticket-list',
    tickets,
    statusFilter: status ?? '',
  });
});

router.get('/new', (req, res) => {
  res.render('tickets/new', { title: 'Nouveau ticket' });
});

router.post('/', validate({ body: createTicketSchema }, { view: 'tickets/new' }), async (req, res) => {
  const ticket = await ticketService.createTicket(req.user, req.validated.body);
  res.redirect(`/tickets/${ticket.id}`);
});

router.get('/:id', validate({ params: idParamsSchema }), async (req, res) => {
  const ticket = await ticketService.getTicket(req.user, req.validated.params.id);
  res.render('tickets/show', {
    title: `Ticket #${ticket.id}`,
    page: 'ticket',
    ticket,
    actions: getAvailableActions(req.user, ticket),
  });
});

// Morceau de page avec les boutons d'action, rechargé en direct quand le ticket change
router.get('/:id/actions', validate({ params: idParamsSchema }), async (req, res) => {
  const ticket = await ticketService.getTicket(req.user, req.validated.params.id);
  res.render('partials/ticket-actions', { ticket, actions: getAvailableActions(req.user, ticket) });
});

router.post('/:id/take', validate({ params: idParamsSchema }), async (req, res) => {
  const { id } = req.validated.params;
  await ticketService.takeTicket(req.user, id);
  res.redirect(`/tickets/${id}`);
});

router.post('/:id/status', validate({ params: idParamsSchema, body: statusSchema }), async (req, res) => {
  const { id } = req.validated.params;
  await ticketService.changeStatus(req.user, id, req.validated.body.status);
  res.redirect(`/tickets/${id}`);
});

router.post('/:id/comments', validate({ params: idParamsSchema, body: commentSchema }), async (req, res) => {
  const { id } = req.validated.params;
  const comment = await commentService.addComment(req.user, id, req.validated.body.content);
  res.redirect(`/tickets/${id}#comment-${comment.id}`);
});

export default router;
