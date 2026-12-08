// Charge le fichier .env, puis vérifie chaque variable avec Zod.
// Si une variable manque ou est invalide, l'application refuse de démarrer :
// mieux vaut une erreur claire au lancement qu'un bug plus tard.
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ quiet: true });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.string().startsWith('file:', 'doit commencer par "file:" (base SQLite)'),
  JWT_SECRET: z.string().min(32, 'doit contenir au moins 32 caractères (voir .env.example)'),
  JWT_EXPIRES_IN: z
    .string()
    .regex(/^\d+[smhd]$/, 'format attendu : un nombre suivi de s, m, h ou d (ex : 2h)')
    .default('2h'),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  // On affiche le NOM des variables en erreur, jamais leur valeur (ce sont des secrets)
  console.error('Configuration invalide dans le fichier .env :');
  for (const issue of result.error.issues) {
    console.error(`  - ${issue.path.join('.')} : ${issue.message}`);
  }
  process.exit(1);
}

export const env = result.data;
export const isProduction = env.NODE_ENV === 'production';
