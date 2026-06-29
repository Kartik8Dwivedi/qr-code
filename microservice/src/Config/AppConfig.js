import dotenv from 'dotenv';
import { z } from 'zod';

import RateLimiter from './rateLimiter.js';

dotenv.config();

/**
 * Validate and coerce environment variables ONCE at startup. Failing fast here
 * (with a readable message) is far better than discovering a missing/invalid
 * variable deep inside a request later on.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3001),
  MONGO_URI: z.string().min(1, 'MONGO_URI is required'),
  // Comma-separated list of allowed CORS origins; "*" allows all.
  CORS_ORIGIN: z.string().default('*'),

  // Short.io — the link/QR/analytics provider this service integrates with.
  // The secret key must stay server-side; the frontend never sees it.
  SHORTIO_API_KEY: z.string().min(1, 'SHORTIO_API_KEY is required'),
  SHORTIO_DOMAIN: z.string().min(1, 'SHORTIO_DOMAIN is required'),
  SHORTIO_DOMAIN_ID: z.coerce.number().int().positive(),
  SHORTIO_API_URL: z.string().url().default('https://api.short.io'),
  SHORTIO_STATS_URL: z.string().url().default('https://statistics.short.io'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
    .join('\n');
  console.error(`❌ Invalid environment configuration:\n${issues}`);
  process.exit(1);
}

const env = parsed.data;

const AppConfig = Object.freeze({
  NODE_ENV: env.NODE_ENV,
  IS_PRODUCTION: env.NODE_ENV === 'production',
  PORT: env.PORT,
  MONGO_URI: env.MONGO_URI,
  CORS_ORIGIN: env.CORS_ORIGIN === '*' ? '*' : env.CORS_ORIGIN.split(',').map((o) => o.trim()),
  RateLimiter,

  SHORTIO: {
    API_KEY: env.SHORTIO_API_KEY,
    DOMAIN: env.SHORTIO_DOMAIN,
    DOMAIN_ID: env.SHORTIO_DOMAIN_ID,
    API_URL: env.SHORTIO_API_URL,
    STATS_URL: env.SHORTIO_STATS_URL,
  },
});

export default AppConfig;
