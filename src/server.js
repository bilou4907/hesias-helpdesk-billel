// Point d'entrée : crée le serveur HTTP, y branche Express et Socket.IO, puis écoute le port.
import http from 'node:http';
import { env } from './config/env.js';
import { createApp } from './app.js';
import { initSocket } from './realtime/socket.js';
import { prisma } from './lib/prisma.js';

const app = createApp();
const server = http.createServer(app); // Express et Socket.IO partagent le même serveur (même port)
initSocket(server);

server.listen(env.PORT, () => {
  console.log(`Hesias Helpdesk démarré : http://localhost:${env.PORT}`);
});

// Arrêt propre (Ctrl+C) : on ferme le serveur puis la connexion à la base
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, async () => {
    server.close();
    await prisma.$disconnect();
    process.exit(0);
  });
}
