// Tous les schémas Zod : chaque donnée qui arrive (formulaire, JSON, URL) passe par l'un d'eux
import { z } from 'zod';

// Messages d'erreur de Zod en français
z.config(z.locales.fr());

const email = z.string().trim().toLowerCase().pipe(z.email('Email invalide'));

export const registerSchema = z.object({
  email,
  password: z.string().min(8, 'Le mot de passe doit faire au moins 8 caractères').max(100),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Mot de passe obligatoire').max(100),
});

export const ticketSchema = z.object({
  title: z.string().trim().min(3, 'Titre trop court').max(100),
  description: z.string().trim().min(5, 'Description trop courte').max(2000),
  priority: z.enum(['BASSE', 'NORMALE', 'HAUTE']).default('NORMALE'),
});

export const commentSchema = z.object({
  content: z.string().trim().min(1, 'Commentaire vide').max(2000),
});

export const statusSchema = z.enum(['OUVERT', 'EN_COURS', 'RESOLU', 'FERME']);

// Le filtre ?status= des listes (facultatif)
export const statusFilterSchema = statusSchema.optional();

// PATCH /api/tickets/:id : { "status": "RESOLU" } ou { "assignToMe": true }
export const patchTicketSchema = z
  .object({
    status: statusSchema.optional(),
    assignToMe: z.literal(true).optional(),
  })
  .refine((data) => data.status || data.assignToMe, 'Il faut envoyer "status" ou "assignToMe"');

export const roleSchema = z.object({
  role: z.enum(['USER', 'TECH', 'ADMIN']),
});

// Un identifiant dans l'URL (/tickets/12) : un nombre entier positif
export const idSchema = z.coerce.number().int().positive();
