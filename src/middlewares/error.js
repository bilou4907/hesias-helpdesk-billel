// Gestion centralisée des erreurs. Avec Express 5, une erreur lancée (throw) dans une route ou
// un middleware async arrive automatiquement ici : pas besoin de try/catch partout.
import { Prisma } from '../generated/prisma/client.ts';
import { HttpError, notFound } from '../lib/errors.js';

// Aucune route n'a répondu : 404
export function notFoundHandler(req, res, next) {
  next(notFound('Page introuvable.'));
}

// Express reconnaît un middleware d'erreur à ses 4 paramètres (err, req, res, next)
export function errorHandler(err, req, res, next) {
  const error = toHttpError(err);
  if (error.status >= 500) logError(err);
  if (res.headersSent) return next(err);

  // API : toujours une réponse JSON
  if (req.originalUrl.startsWith('/api')) {
    const body = { status: error.status, message: error.message };
    if (error.details) body.details = error.details;
    return res.status(error.status).json({ error: body });
  }

  // Pages web : pas connecté → page de connexion, sinon page d'erreur
  if (error.status === 401) return res.redirect('/login');
  res.status(error.status).render('error', {
    title: 'Erreur',
    status: error.status,
    message: error.message,
  });
}

// Transforme n'importe quelle erreur en HttpError avec un code et un message sûrs
function toHttpError(err) {
  if (err instanceof HttpError) return err;

  // Erreurs connues de Prisma (codes documentés : https://pris.ly/d/prisma-errors)
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') return new HttpError(409, 'Cette valeur est déjà utilisée.');
    if (err.code === 'P2025') return new HttpError(404, 'Ressource introuvable.');
    if (err.code === 'P2003') return new HttpError(409, 'Opération impossible : des données liées existent.');
  }

  // Erreurs du lecteur de JSON d'Express (corps mal formé ou trop gros)
  if (err.type === 'entity.parse.failed') return new HttpError(400, 'Le corps de la requête n’est pas un JSON valide.');
  if (err.type === 'entity.too.large') return new HttpError(413, 'Requête trop volumineuse.');

  // Tout le reste : message générique. Le détail technique n'est jamais envoyé au client.
  return new HttpError(500, 'Erreur interne du serveur.');
}

function logError(err) {
  // Le message d'une erreur Prisma peut recopier les données de la requête (par exemple un hash
  // de mot de passe) : on ne journalise que son type et son code.
  if (err?.name?.startsWith('PrismaClient')) {
    console.error(`[erreur] ${err.name}${err.code ? ` (${err.code})` : ''}`);
  } else {
    console.error('[erreur]', err);
  }
}
