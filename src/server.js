// Point d'entrée : on crée l'application Express, le serveur HTTP et Socket.IO
import 'dotenv/config'; // charge les variables du fichier .env
import http from 'node:http';
import express from 'express';
import cookieParser from 'cookie-parser';
import { loadUser } from './middlewares.js';
import { HttpError, errorHandler } from './errors.js';
import { initSocket } from './socket.js';
import pagesRouter from './routes/pages.js';
import apiRouter from './routes/api.js';

// Sans secret, impossible de signer les JWT : on refuse de démarrer
if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET manquant dans le fichier .env');
  process.exit(1);
}

const app = express();
app.set('view engine', 'ejs'); // les pages sont dans le dossier views/

app.use(express.static('public')); // fichiers du navigateur (public/client.js)
app.use(express.urlencoded({ extended: false })); // lit les formulaires HTML
app.use(express.json()); // lit le JSON de l'API
app.use(cookieParser()); // lit les cookies (req.cookies)
app.use(loadUser); // vérifie le JWT à chaque requête

app.use('/api', apiRouter);
app.use('/', pagesRouter);

// Aucune route n'a répondu : 404
app.use((req, res, next) => next(new HttpError(404, 'Page introuvable')));
app.use(errorHandler); // toujours en dernier

const server = http.createServer(app);
initSocket(server);

const port = process.env.PORT || 3000;
server.listen(port, () => console.log(`Hesias Helpdesk : http://localhost:${port}`));
