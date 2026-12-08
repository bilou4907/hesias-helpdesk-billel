import { z } from '../lib/zod.js';

// Données envoyées par le navigateur avec l'événement "ticket:join"
export const joinTicketSchema = z.object({
  ticketId: z.coerce.number().int().positive(),
});
