import { ZodError } from 'zod';

// Une erreur qui porte un code HTTP. Exemple : throw new HttpError(404, 'Ticket introuvable')
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Le middleware d'erreur : Express 5 y envoie toutes les erreurs, même celles des fonctions async.
// On choisit le code HTTP et le message, puis on répond en JSON (API) ou avec une page (site).
export function errorHandler(err, req, res, next) {
  let status = 500;
  let message = 'Erreur serveur';

  if (err instanceof HttpError) {
    status = err.status;
    message = err.message;
  } else if (err instanceof ZodError) {
    // données invalides : on liste les problèmes trouvés par Zod
    status = 400;
    message = err.issues
      .map((issue) => (issue.path.length ? `${issue.path.join('.')} : ${issue.message}` : issue.message))
      .join(' / ');
  } else if (err.code === 'P2002') {
    // erreur Prisma : valeur unique déjà utilisée (un email déjà inscrit)
    status = 409;
    message = 'Cet email est déjà utilisé';
  } else if (err.code === 'P2025') {
    // erreur Prisma : la ligne à modifier ou supprimer n'existe pas
    status = 404;
    message = 'Introuvable';
  } else {
    // Erreur imprévue : on la note dans la console, mais on ne la montre pas au client.
    // Pour une erreur Prisma on n'affiche que son code, car son message peut contenir les données (un hash...)
    console.error(err.name?.startsWith('Prisma') ? `${err.name} ${err.code}` : err);
  }

  if (req.originalUrl.startsWith('/api')) {
    return res.status(status).json({ error: message }); // l'API répond toujours en JSON
  }
  res.status(status).render('error', { status, message });
}
