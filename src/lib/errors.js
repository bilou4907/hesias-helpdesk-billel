// Une erreur "HTTP" : elle porte le code à renvoyer au client (400, 403, 404...).
// Les services lancent ces erreurs, et le middleware d'erreur les transforme en réponse.
export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.details = details; // facultatif : détail des champs invalides (validation)
  }
}

// Raccourcis pour rendre le code plus lisible : throw forbidden('...')
export const badRequest = (message, details) => new HttpError(400, message, details);
export const unauthorized = (message = 'Vous devez être connecté.') => new HttpError(401, message);
export const forbidden = (message = "Vous n'avez pas les droits pour faire cela.") =>
  new HttpError(403, message);
export const notFound = (message = 'Ressource introuvable.') => new HttpError(404, message);
export const conflict = (message) => new HttpError(409, message);
export const tooManyRequests = (message) => new HttpError(429, message);
