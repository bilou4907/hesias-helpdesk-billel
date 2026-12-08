// Mise en place de Socket.IO : authentification des sockets et "rooms".
// Une room est un groupe de sockets : on envoie un événement à une room, et seuls ses membres le reçoivent.
import { Server } from 'socket.io';
import cookieParser from 'cookie-parser';
import { AUTH_COOKIE } from '../lib/jwt.js';
import { prisma } from '../lib/prisma.js';
import { getUserFromToken } from '../services/auth.service.js';
import { canView, isStaff } from '../policies/ticket.policy.js';
import { joinTicketSchema } from '../schemas/socket.schema.js';

export const rooms = {
  staff: 'staff', // tous les techniciens et admins connectés
  user: (userId) => `user:${userId}`, // tous les onglets d'un même utilisateur
  ticket: (ticketId) => `ticket:${ticketId}`, // les personnes qui regardent la page d'un ticket
};

let io = null;

export function getIO() {
  return io;
}

export function initSocket(httpServer) {
  io = new Server(httpServer);

  // Le même middleware qu'Express lit les cookies de la requête de connexion du socket
  io.engine.use(cookieParser());

  // Vérification du JWT à CHAQUE connexion de socket : sans jeton valide, la connexion est refusée
  io.use(async (socket, next) => {
    try {
      const user = await getUserFromToken(socket.request.cookies?.[AUTH_COOKIE]);
      if (!user) return next(new Error('Non authentifié'));
      socket.data.user = user;
      next();
    } catch {
      next(new Error('Erreur serveur'));
    }
  });

  io.on('connection', (socket) => {
    const { user } = socket.data;
    socket.join(rooms.user(user.id));
    if (isStaff(user)) socket.join(rooms.staff);

    // Le navigateur demande à suivre un ticket (page du ticket ouverte)
    socket.on('ticket:join', async (payload, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      try {
        const parsed = joinTicketSchema.safeParse(payload); // validation Zod, comme pour HTTP
        if (!parsed.success) return reply({ ok: false, error: 'Données invalides' });

        const ticket = await prisma.ticket.findUnique({ where: { id: parsed.data.ticketId } });
        // Même règle que pour les pages : on ne suit que les tickets qu'on a le droit de voir
        if (!ticket || !canView(user, ticket)) return reply({ ok: false, error: 'Accès refusé' });

        socket.join(rooms.ticket(ticket.id));
        reply({ ok: true });
      } catch {
        reply({ ok: false, error: 'Erreur serveur' });
      }
    });
  });

  return io;
}
