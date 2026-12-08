// Le client Prisma, partagé par toute l'application
import 'dotenv/config';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
// Prisma 7 génère le client en TypeScript : Node 24 sait lire un fichier .ts directement
import { PrismaClient } from './generated/prisma/client.ts';

// Depuis Prisma 7, on se connecte à SQLite via un "adapter" (ici better-sqlite3)
const adapter = new PrismaBetterSqlite3({ url: process.env.DATABASE_URL });

export const prisma = new PrismaClient({
  adapter,
  // Sécurité : le mot de passe (hash) n'est jamais renvoyé par une requête,
  // sauf si on le demande exprès (seulement à la connexion, dans users.js)
  omit: { user: { password: true } },
});
