// Client Prisma unique, partagé par toute l'application.
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
// Prisma 7 génère le client en TypeScript (dossier src/generated, créé par "prisma generate").
// Node 24 sait exécuter un fichier .ts en retirant simplement ses types : on peut donc l'importer
// directement depuis notre code JavaScript.
import { PrismaClient } from '../generated/prisma/client.ts';
import { env } from '../config/env.js';

// Depuis Prisma 7, la connexion passe par un "driver adapter" : ici better-sqlite3 pour SQLite.
const adapter = new PrismaBetterSqlite3({ url: env.DATABASE_URL });

export const prisma = new PrismaClient({
  adapter,
  // Sécurité : le hash du mot de passe n'est JAMAIS renvoyé par une requête, sauf si on le
  // demande explicitement avec omit: { password: false } (seulement à la connexion).
  omit: { user: { password: true } },
});
