// API JSON des tickets. Mêmes services (donc mêmes règles) que les pages web.
import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { idParamsSchema } from '../../schemas/common.schema.js';
import { commentSchema } from '../../schemas/comment.schema.js';
import {
  createTicketSchema,
  listTicketsQuerySchema,
  updateTicketSchema,
} from '../../schemas/ticket.schema.js';
import * as ticketService from '../../services/ticket.service.js';
import * as commentService from '../../services/comment.service.js';

const router = Router();
router.use(requireAuth); // sans JWT valide : 401

// GET /api/tickets?status=OUVERT → mes tickets (ou tous pour un technicien)
router.get('/', validate({ query: listTicketsQuerySchema }), async (req, res) => {
  res.json(await ticketService.listTickets(req.user, req.validated.query));
});

// GET /api/tickets/:id → un ticket et ses commentaires
router.get('/:id', validate({ params: idParamsSchema }), async (req, res) => {
  res.json(await ticketService.getTicket(req.user, req.validated.params.id));
});

// POST /api/tickets → 201 Created + en-tête Location (adresse de la nouvelle ressource)
router.post('/', validate({ body: createTicketSchema }), async (req, res) => {
  const ticket = await ticketService.createTicket(req.user, req.validated.body);
  res.status(201).location(`/api/tickets/${ticket.id}`).json(ticket);
});

// PATCH /api/tickets/:id → { "status": "RESOLU" } ou { "take": true }
router.patch('/:id', validate({ params: idParamsSchema, body: updateTicketSchema }), async (req, res) => {
  const { id } = req.validated.params;
  const body = req.validated.body;
  const ticket = body.take
    ? await ticketService.takeTicket(req.user, id)
    : await ticketService.changeStatus(req.user, id, body.status);
  res.json(ticket);
});

// POST /api/tickets/:id/comments → 201 Created
router.post('/:id/comments', validate({ params: idParamsSchema, body: commentSchema }), async (req, res) => {
  const comment = await commentService.addComment(req.user, req.validated.params.id, req.validated.body.content);
  res.status(201).json(comment);
});

export default router;
