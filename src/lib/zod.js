// Zod configuré en français : les schémas importent "z" depuis ce fichier.
import { z } from 'zod';

z.config(z.locales.fr());

export { z };
