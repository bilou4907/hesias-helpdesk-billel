// L'API JSON. Elle utilise le même JWT (dans le cookie) et les mêmes services que les pages.
import { Router } from 'express';
import { requireLogin } from '../middlewares.js';
import * as schemas from '../schemas.js';
import * as tickets from '../tickets.js';

const router = Router();

router.use(requireLogin); // toute l'API demande d'être connecté (sinon 401)

// GET /api/tickets?status=OUVERT : mes tickets, ou tous pour un technicien
router.get('/tickets', async (req, res) => {
  const status = schemas.statusFilterSchema.parse(req.query.status || undefined);
  res.json(await tickets.listTickets(req.user, status));
});

// GET /api/tickets/:id : un ticket et ses commentaires
router.get('/tickets/:id', async (req, res) => {
  const id = schemas.idSchema.parse(req.params.id);
  res.json(await tickets.getTicket(req.user, id));
});

// POST /api/tickets : ouvrir un ticket -> 201 Created
router.post('/tickets', async (req, res) => {
  const data = schemas.ticketSchema.parse(req.body);
  res.status(201).json(await tickets.createTicket(req.user, data));
});

// PATCH /api/tickets/:id : { "status": "RESOLU" } ou { "assignToMe": true }
router.patch('/tickets/:id', async (req, res) => {
  const id = schemas.idSchema.parse(req.params.id);
  const data = schemas.patchTicketSchema.parse(req.body);
  const ticket = data.assignToMe
    ? await tickets.takeTicket(req.user, id)
    : await tickets.changeStatus(req.user, id, data.status);
  res.json(ticket);
});

// POST /api/tickets/:id/comments : commenter -> 201 Created
router.post('/tickets/:id/comments', async (req, res) => {
  const id = schemas.idSchema.parse(req.params.id);
  const { content } = schemas.commentSchema.parse(req.body);
  res.status(201).json(await tickets.addComment(req.user, id, content));
});

// Route d'API inconnue : 404, en JSON
router.use((req, res) => res.status(404).json({ error: 'Route introuvable' }));

export default router;
