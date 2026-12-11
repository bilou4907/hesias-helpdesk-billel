// Les pages du site (EJS)
import { Router } from 'express';
import { requireLogin, requireRole, loginLimiter } from '../middlewares.js';
import * as schemas from '../schemas.js';
import * as tickets from '../tickets.js';
import * as users from '../users.js';

const router = Router();

// Options du cookie qui contient le JWT
const cookieOptions = {
  httpOnly: true, // le JavaScript du navigateur ne peut pas le lire (protège contre le vol par XSS)
  sameSite: 'lax', // pas envoyé par les formulaires d'autres sites
  secure: process.env.NODE_ENV === 'production', // en production : seulement en HTTPS
  maxAge: 24 * 60 * 60 * 1000, // 1 jour, comme le JWT
};

router.get('/', (req, res) => res.redirect(req.user ? '/tickets' : '/login'));

// ---------- Comptes ----------

router.get('/register', (req, res) => res.render('register'));

router.post('/register', loginLimiter, async (req, res) => {
  const data = schemas.registerSchema.parse(req.body);
  await users.register(data);
  res.redirect('/login?inscrit=1'); // ?inscrit=1 : la page de connexion affichera un message de confirmation
});

// inscrit vaut true si on arrive juste après une inscription réussie
router.get('/login', (req, res) => res.render('login', { error: null, inscrit: req.query.inscrit === '1' }));

router.post('/login', loginLimiter, async (req, res) => {
  const data = schemas.loginSchema.parse(req.body);
  const token = await users.login(data);
  if (!token) return res.status(401).render('login', { error: 'Email ou mot de passe incorrect', inscrit: false });

  res.cookie('token', token, cookieOptions);
  res.redirect('/tickets');
});

router.post('/logout', (req, res) => {
  res.clearCookie('token');
  res.redirect('/login');
});

// ---------- Tickets ----------

router.get('/tickets', requireLogin, async (req, res) => {
  const status = schemas.statusFilterSchema.parse(req.query.status || undefined);
  const list = await tickets.listTickets(req.user, status);
  res.render('tickets', { tickets: list, status });
});

router.get('/tickets/new', requireLogin, (req, res) => res.render('new-ticket'));

router.post('/tickets', requireLogin, async (req, res) => {
  const data = schemas.ticketSchema.parse(req.body);
  const ticket = await tickets.createTicket(req.user, data);
  res.redirect(`/tickets/${ticket.id}`);
});

router.get('/tickets/:id', requireLogin, async (req, res) => {
  const id = schemas.idSchema.parse(req.params.id);
  const ticket = await tickets.getTicket(req.user, id);
  res.render('ticket', { ticket });
});

router.post('/tickets/:id/comments', requireLogin, async (req, res) => {
  const id = schemas.idSchema.parse(req.params.id);
  const { content } = schemas.commentSchema.parse(req.body);
  await tickets.addComment(req.user, id, content);
  res.redirect(`/tickets/${id}`);
});

router.post('/tickets/:id/take', requireLogin, requireRole('TECH', 'ADMIN'), async (req, res) => {
  const id = schemas.idSchema.parse(req.params.id);
  await tickets.takeTicket(req.user, id);
  res.redirect(`/tickets/${id}`);
});

router.post('/tickets/:id/status', requireLogin, async (req, res) => {
  const id = schemas.idSchema.parse(req.params.id);
  const status = schemas.statusSchema.parse(req.body?.status);
  await tickets.changeStatus(req.user, id, status);
  res.redirect(`/tickets/${id}`);
});

// ---------- Admin ----------

router.get('/admin', requireLogin, requireRole('ADMIN'), async (req, res) => {
  res.render('admin', { users: await users.listUsers() });
});

router.post('/admin/users/:id/role', requireLogin, requireRole('ADMIN'), async (req, res) => {
  const id = schemas.idSchema.parse(req.params.id);
  const { role } = schemas.roleSchema.parse(req.body);
  await users.changeRole(req.user, id, role);
  res.redirect('/admin');
});

router.post('/admin/users/:id/delete', requireLogin, requireRole('ADMIN'), async (req, res) => {
  const id = schemas.idSchema.parse(req.params.id);
  await users.deleteUser(req.user, id);
  res.redirect('/admin');
});

export default router;
