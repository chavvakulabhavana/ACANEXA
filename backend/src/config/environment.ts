import path from 'path';
import dotenv from 'dotenv';
import { z } from 'zod';

// Always resolve backend/.env regardless of the caller's working directory
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

/**
 * Zod schema for environment variable validation.
 * Ensures all required variables are present and correctly typed.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.string().default('5000'),
  SQLITE_DB_PATH: z.string().default('campus360.db'),
  JWT_SECRET: z.string().min(1, 'JWT_SECRET is required'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
  CLOUDINARY_API_KEY: z.string().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().optional().default(''),
  FRONTEND_URL: z.string().default('http://localhost:5173'),
  DEFAULT_ADMIN_EMAIL: z.string().email('DEFAULT_ADMIN_EMAIL must be a valid email'),
  DEFAULT_ADMIN_PASSWORD: z.string().min(6, 'DEFAULT_ADMIN_PASSWORD must be at least 6 characters'),
  // PostgreSQL Database Configuration
  DATABASE_URL: z.string().optional(),
  PGHOST: z.string().optional(),
  PGPORT: z.string().optional().default('5432'),
  PGUSER: z.string().optional(),
  PGPASSWORD: z.string().optional(),
  PGDATABASE: z.string().optional(),
  PG_MAX_POOL: z.string().optional().default('20'),
  PG_IDLE_TIMEOUT_MS: z.string().optional().default('30000'),
});

/** Inferred TypeScript type from the Zod env schema */
export type EnvConfig = z.infer<typeof envSchema>;

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment variables:');
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const KNOWN_WEAK_JWT_SECRETS = new Set([
  'campus360_super_secret_jwt_key_2026',
  'your-super-secret-jwt-key-change-this',
  'secret',
  'changeme',
]);

const KNOWN_WEAK_ADMIN_PASSWORDS = new Set([
  'adminPassword123',
  'Admin@123',
  'admin123',
  'password',
]);

if (parsed.data.NODE_ENV === 'production') {
  const prodErrors: string[] = [];
  if (
    parsed.data.JWT_SECRET.length < 32 ||
    KNOWN_WEAK_JWT_SECRETS.has(parsed.data.JWT_SECRET)
  ) {
    prodErrors.push('JWT_SECRET must be at least 32 characters and not a default/example value in production.');
  }
  if (KNOWN_WEAK_ADMIN_PASSWORDS.has(parsed.data.DEFAULT_ADMIN_PASSWORD)) {
    prodErrors.push('DEFAULT_ADMIN_PASSWORD must not be a default/example password in production.');
  }
  if (prodErrors.length > 0) {
    console.error('❌ Insecure production configuration:');
    prodErrors.forEach((msg) => console.error(`  - ${msg}`));
    process.exit(1);
  }
} else {
  if (
    parsed.data.JWT_SECRET.length < 32 ||
    KNOWN_WEAK_JWT_SECRETS.has(parsed.data.JWT_SECRET)
  ) {
    console.warn('⚠️  [Security] Using a weak/default JWT_SECRET. Generate a strong 32+ char secret before production deployment.');
  }
}

/** Validated and typed environment configuration object */
export const env: EnvConfig = parsed.data;
