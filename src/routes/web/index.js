// Toutes les pages web (rendues avec EJS)
import { Router } from 'express';
import authRoutes from './auth.routes.js';
import ticketRoutes from './ticket.routes.js';
import adminRoutes from './admin.routes.js';

const router = Router();

router.get('/', (req, res) => {
  res.redirect(req.user ? '/tickets' : '/login');
});

router.use('/', authRoutes);
router.use('/tickets', ticketRoutes);
router.use('/admin', adminRoutes);

export default router;
