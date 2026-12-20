import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

const WEAK_DEFAULT_SECRETS = new Set([
  'dev_only_change_this_session_secret',
  'change_this_to_a_long_random_secret',
]);

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    DATABASE_URL: z
      .string()
      .min(1)
      .default('postgresql://postgres:postgres@localhost:5432/sehatroute'),
    SESSION_SECRET: z
      .string()
      .min(8)
      .default('dev_only_change_this_session_secret'),
    GEMINI_API_KEY: z.string().optional().default(''),
    GEMINI_MODEL: z.string().default('gemini-3.5-flash'),
    CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
    PRIVATE_UPLOAD_DIR: z.string().default('../private_uploads'),
  });
export function parseEnv(raw: NodeJS.ProcessEnv = process.env) {
  return envSchema
    .superRefine((data, ctx) => {
      if (data.NODE_ENV === 'production') {
        if (WEAK_DEFAULT_SECRETS.has(data.SESSION_SECRET) || data.SESSION_SECRET.length < 32) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['SESSION_SECRET'],
            message:
              'Production requires a strong SESSION_SECRET (at least 32 characters, non-default).',
          });
        }
        if (
          !raw.DATABASE_URL ||
          data.DATABASE_URL === 'postgresql://postgres:postgres@localhost:5432/sehatroute'
        ) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['DATABASE_URL'],
            message: 'Production requires an explicit non-default DATABASE_URL.',
          });
        }
      }
    })
    .safeParse(raw);
}

const parsed = parseEnv(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
