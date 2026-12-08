// Le temps réel avec Socket.IO
import { Server } from 'socket.io';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import { prisma } from './prisma.js';

let io;

export function initSocket(httpServer) {
  io = new Server(httpServer);
  io.engine.use(cookieParser()); // pour lire le cookie "token" au moment de la connexion

  // Vérification du JWT à chaque connexion de socket (comme pour les requêtes HTTP)
  io.use(async (socket, next) => {
    try {
      const payload = jwt.verify(socket.request.cookies.token, process.env.JWT_SECRET);
      socket.user = await prisma.user.findUnique({ where: { id: payload.id } });
    } catch {
      socket.user = null;
    }
    if (!socket.user) return next(new Error('Vous devez être connecté'));
    next();
  });

  // Chaque socket rejoint des "rooms" (des groupes) pour recevoir seulement ce qui le concerne
  io.on('connection', (socket) => {
    socket.join(`user:${socket.user.id}`); // sa room perso
    if (socket.user.role !== 'USER') socket.join('techs'); // la room de tous les techniciens et admins
  });
}

// Envoie un événement à tous les techniciens et admins
export function sendToTechs(event, data) {
  io.to('techs').emit(event, data);
}

// Envoie un événement aux personnes qui peuvent voir le ticket : son auteur + les techniciens
export function sendToAuthorAndTechs(authorId, event, data) {
  io.to('techs').to(`user:${authorId}`).emit(event, data);
}
