import { z } from '../lib/zod.js';

// ":id" dans l'URL arrive sous forme de texte ("12") : on le convertit en nombre entier positif
export const idParamsSchema = z.object({
  id: z.coerce.number().int().positive('Identifiant invalide'),
});
