import { z } from '../lib/zod.js';
// Les valeurs des enums viennent du client Prisma : Zod et la base restent toujours d'accord.
import { Priority, TicketStatus } from '../generated/prisma/enums.ts';

export const createTicketSchema = z.object({
  title: z
    .string({ error: 'Le titre est obligatoire.' })
    .trim()
    .min(3, 'Le titre doit contenir au moins 3 caractères.')
    .max(120, 'Le titre est trop long (120 caractères maximum).'),
  description: z
    .string({ error: 'La description est obligatoire.' })
    .trim()
    .min(10, 'Décrivez le problème en au moins 10 caractères.')
    .max(5000, 'La description est trop longue (5000 caractères maximum).'),
  priority: z.enum(Priority, { error: 'Priorité invalide.' }).default(Priority.NORMALE),
});

// ?status=OUVERT dans l'URL. Une valeur vide (choix "Tous" du filtre) veut dire "pas de filtre".
export const listTicketsQuerySchema = z.object({
  status: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.enum(TicketStatus, { error: 'Statut invalide.' }).optional(),
  ),
});

// Formulaire web "changer le statut"
export const statusSchema = z.object({
  status: z.enum(TicketStatus, { error: 'Statut invalide.' }),
});

// PATCH /api/tickets/:id : soit on change le statut, soit on se l'assigne. Jamais les deux.
// .strict() refuse les champs en trop (ex : { "status": "RESOLU", "take": true }).
export const updateTicketSchema = z.union(
  [statusSchema.strict(), z.object({ take: z.literal(true) }).strict()],
  { error: 'Envoyez soit { "status": "..." }, soit { "take": true }.' },
);
