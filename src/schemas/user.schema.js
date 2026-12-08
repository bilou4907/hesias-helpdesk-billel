import { z } from '../lib/zod.js';
import { Role } from '../generated/prisma/enums.ts';

// Page admin : changement du rôle d'un compte
export const roleSchema = z.object({
  role: z.enum(Role, { error: 'Rôle invalide.' }),
});
