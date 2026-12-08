// Validation Zod de tout ce qui arrive : corps (body), paramètres d'URL (params), query string (query).
// Usage : validate({ params: idParamsSchema, body: commentSchema })
// Les données validées (et nettoyées : trim, conversion en nombre...) sont rangées dans req.validated.
// (Express 5 ne permet pas de remplacer req.query, d'où un objet à part.)
//
// Option "view" (pages web) : en cas d'erreur, on réaffiche le formulaire avec les messages,
// au lieu de renvoyer une erreur JSON.
import { badRequest } from '../lib/errors.js';

export function validate(schemas, { view } = {}) {
  return (req, res, next) => {
    req.validated = {};
    const errors = [];

    for (const [part, schema] of Object.entries(schemas)) {
      const result = schema.safeParse(req[part]);
      if (result.success) {
        req.validated[part] = result.data;
      } else {
        for (const issue of result.error.issues) {
          errors.push({ field: issue.path.join('.') || part, message: issue.message });
        }
      }
    }

    if (errors.length === 0) return next();

    if (view) {
      // On renvoie ce qui a été saisi pour pré-remplir le formulaire (la vue n'affiche jamais le mot de passe)
      return res.status(400).render(view, { errors, values: req.body ?? {} });
    }
    throw badRequest('Données invalides.', errors);
  };
}
