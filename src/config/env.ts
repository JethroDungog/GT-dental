import { z } from 'zod';
import * as fs from 'fs';

// ─── Environment Schema ────────────────────────────────────────────────────────

const envSchema = z.object({
  DATABASE_URL: z.string().url(),
  PORT: z.coerce.number().default(3000),
  HOST: z.string().default('0.0.0.0'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),

  // JWT
  JWT_PRIVATE_KEY_PATH: z.string().default('./keys/private.pem'),
  JWT_PUBLIC_KEY_PATH: z.string().default('./keys/public.pem'),
  ACCESS_TOKEN_TTL: z.coerce.number().default(900),
  REFRESH_TOKEN_TTL: z.coerce.number().default(604800),

  // Cookies
  COOKIE_SECRET: z.string().min(32),

  // CORS
  ALLOWED_ORIGINS: z.string().default('https://localhost'),

  // Storage
  STORAGE_PROVIDER: z.enum(['local', 's3']).default('local'),
  LOCAL_STORAGE_PATH: z.string().default('./uploads'),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().optional(),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),

  // Rate limiting
  RATE_LIMIT_MAX: z.coerce.number().default(10),
  RATE_LIMIT_TIME_WINDOW: z.coerce.number().default(900000),

  // Clinic
  CLINIC_NAME: z.string().default('Dental Clinic'),
  CLINIC_TIMEZONE: z.string().default('Asia/Manila'),
  DEFAULT_SLOT_DURATION: z.coerce.number().default(30),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    console.error('❌ Invalid environment variables:');
    console.error(result.error.flatten().fieldErrors);
    process.exit(1);
  }
  return result.data;
}

export const env = loadEnv();

// ─── JWT Keys ─────────────────────────────────────────────────────────────────

export function loadJwtKeys(): { privateKey: string; publicKey: string } {
  try {
    const privateKey = fs.readFileSync(env.JWT_PRIVATE_KEY_PATH, 'utf-8');
    const publicKey = fs.readFileSync(env.JWT_PUBLIC_KEY_PATH, 'utf-8');
    return { privateKey, publicKey };
  } catch {
    throw new Error(
      `JWT key files not found. Run "npm run keys:generate" first.\n` +
      `Expected: ${env.JWT_PRIVATE_KEY_PATH}, ${env.JWT_PUBLIC_KEY_PATH}`
    );
  }
}

// ─── Parsed CORS Origins ──────────────────────────────────────────────────────

export function getAllowedOrigins(): string[] {
  return env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean);
}
