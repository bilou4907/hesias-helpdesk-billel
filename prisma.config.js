// Configuration de la CLI Prisma (migrate, seed, studio...).
// Depuis Prisma 7, l'URL de la base et la commande de seed sont déclarées ici.
import 'dotenv/config';
import { defineConfig, env } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'node prisma/seed.js',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
