import { z } from '../lib/zod.js';

export const commentSchema = z.object({
  content: z
    .string({ error: 'Le commentaire est obligatoire.' })
    .trim()
    .min(1, 'Le commentaire est vide.')
    .max(2000, 'Le commentaire est trop long (2000 caractères maximum).'),
});
