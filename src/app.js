// Construction de l'application Express : l'ordre des middlewares compte,
// une requête les traverse de haut en bas.
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { isProduction } from './config/env.js';
import { authenticate } from './middlewares/auth.js';
import { errorHandler, notFoundHandler } from './middlewares/error.js';
import apiRoutes from './routes/api/index.js';
import webRoutes from './routes/web/index.js';
import { formatDate, labels } from './lib/view-helpers.js';

const rootDir = path.join(import.meta.dirname, '..');

export function createApp() {
  const app = express();

  // Moteur de vues EJS
  app.set('view engine', 'ejs');
  app.set('views', path.join(rootDir, 'views'));
  app.locals.labels = labels; // accessibles dans toutes les vues
  app.locals.formatDate = formatDate;

  // 1. En-têtes de sécurité HTTP (Content-Security-Policy, anti-clickjacking, etc.)
  app.use(
    helmet({
      contentSecurityPolicy: {
        // En local on est en HTTP : on ne force pas le passage en HTTPS des ressources
        directives: { upgradeInsecureRequests: isProduction ? [] : null },
      },
    }),
  );

  // 2. Fichiers statiques (CSS, JS du navigateur) : servis sans authentification
  app.use(express.static(path.join(rootDir, 'public')));

  // 3. Lecture des cookies, puis vérification du JWT sur toutes les requêtes
  app.use(cookieParser());
  app.use(authenticate);

  // 4. Les routes. L'API n'accepte que du JSON, les pages web que des formulaires HTML.
  app.use('/api', express.json({ limit: '100kb' }), apiRoutes);
  app.use('/', express.urlencoded({ extended: false, limit: '100kb' }), webRoutes);

  // 5. Aucune route trouvée → 404, puis le middleware d'erreur (toujours en dernier)
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
