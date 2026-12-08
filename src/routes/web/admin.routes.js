// Page d'administration des comptes : réservée au rôle ADMIN.
import { Router } from 'express';
import { requireRole } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { idParamsSchema } from '../../schemas/common.schema.js';
import { roleSchema } from '../../schemas/user.schema.js';
import * as userService from '../../services/user.service.js';

const router = Router();
router.use(requireRole('ADMIN')); // vérifié côté serveur pour chaque route de ce fichier

router.get('/users', async (req, res) => {
  const users = await userService.listUsers();
  res.render('admin/users', { title: 'Gestion des comptes', users });
});

router.post('/users/:id/role', validate({ params: idParamsSchema, body: roleSchema }), async (req, res) => {
  await userService.changeRole(req.user, req.validated.params.id, req.validated.body.role);
  res.redirect('/admin/users');
});

router.post('/users/:id/delete', validate({ params: idParamsSchema }), async (req, res) => {
  await userService.deleteUser(req.user, req.validated.params.id);
  res.redirect('/admin/users');
});

export default router;
