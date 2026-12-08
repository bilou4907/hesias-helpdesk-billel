import { z } from '../lib/zod.js';

// L'email est nettoyé (espaces retirés, minuscules) AVANT d'être vérifié :
// "  Alice@Hesias.FR " et "alice@hesias.fr" sont donc le même compte.
const emailSchema = z
  .string({ error: "L'email est obligatoire." })
  .trim()
  .toLowerCase()
  .max(254, "L'email est trop long.")
  .pipe(z.email({ error: 'Adresse email invalide.' }));

// Remarque : z.object() supprime les champs inconnus. Si quelqu'un envoie { role: "ADMIN" }
// à l'inscription, le champ est ignoré : impossible de se donner un rôle soi-même.
export const registerSchema = z.object({
  email: emailSchema,
  password: z
    .string({ error: 'Le mot de passe est obligatoire.' })
    .min(8, 'Le mot de passe doit contenir au moins 8 caractères.')
    .max(128, 'Le mot de passe est trop long (128 caractères maximum).'),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string({ error: 'Le mot de passe est obligatoire.' })
    .min(1, 'Le mot de passe est obligatoire.')
    .max(128, 'Le mot de passe est trop long.'),
});
