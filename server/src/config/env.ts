import { z } from 'zod';

const KNOWN_WEAK_SECRETS = new Set([
  'biblia-go-super-secret-jwt-key-2026',
  'biblia-go-production-jwt-secret-key-2026',
  'secret',
  'changeme',
]);

const DEV_FALLBACK_JWT_SECRET = 'biblia-go-local-dev-only-jwt-secret-not-for-prod';

const booleanEnvSchema = z
  .union([z.boolean(), z.string()])
  .optional()
  .transform((val) => {
    if (typeof val === 'boolean') return val;
    if (typeof val === 'string') {
      const normalized = val.trim().toLowerCase();
      return normalized === 'true' || normalized === '1' || normalized === 'yes';
    }
    return false;
  });

const rawEnvSchema = z.object({
  PORT: z.coerce.number().default(3333),
  HOST: z.string().default('0.0.0.0'),
  JWT_SECRET: z.string().optional(),
  DATABASE_PATH: z.string().default('biblia_go_server.db'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  CORS_ORIGINS: z.string().optional(),
  TRUST_PROXY: booleanEnvSchema,
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
  BACKUP_INTERVAL_MINUTES: z.coerce.number().min(0).default(0),
  BACKUP_DIR: z.string().default('backups'),
});

export interface ServerEnv {
  PORT: number;
  HOST: string;
  JWT_SECRET: string;
  DATABASE_PATH: string;
  NODE_ENV: 'development' | 'test' | 'production';
  CORS_ORIGINS: string[];
  TRUST_PROXY: boolean;
  GEMINI_API_KEY: string | null;
  GEMINI_MODEL: string;
  BACKUP_INTERVAL_MINUTES: number;
  BACKUP_DIR: string;
}

export function parseEnv(raw: NodeJS.ProcessEnv = process.env): ServerEnv {
  const parsed = rawEnvSchema.parse(raw);

  let jwtSecret = parsed.JWT_SECRET?.trim() ?? '';
  if (parsed.NODE_ENV === 'production') {
    if (!jwtSecret || jwtSecret.length < 32 || KNOWN_WEAK_SECRETS.has(jwtSecret)) {
      throw new Error(
        'JWT_SECRET obrigatório em produção: defina uma chave aleatória forte com pelo menos 32 caracteres.'
      );
    }
  } else if (!jwtSecret) {
    jwtSecret = DEV_FALLBACK_JWT_SECRET;
  }

  const defaultCorsOrigins =
    parsed.NODE_ENV === 'production'
      ? []
      : ['http://localhost:8081', 'http://localhost:19006', 'http://localhost:3000', 'http://127.0.0.1:8081'];

  const corsOrigins = parsed.CORS_ORIGINS
    ? parsed.CORS_ORIGINS.split(',')
        .map((origin) => origin.trim())
        .filter(Boolean)
    : defaultCorsOrigins;

  return {
    PORT: parsed.PORT,
    HOST: parsed.HOST,
    JWT_SECRET: jwtSecret,
    DATABASE_PATH: parsed.DATABASE_PATH,
    NODE_ENV: parsed.NODE_ENV,
    CORS_ORIGINS: corsOrigins,
    TRUST_PROXY: parsed.TRUST_PROXY,
    GEMINI_API_KEY: parsed.GEMINI_API_KEY?.trim() || null,
    GEMINI_MODEL: parsed.GEMINI_MODEL.trim() || 'gemini-2.5-flash',
    BACKUP_INTERVAL_MINUTES: parsed.BACKUP_INTERVAL_MINUTES,
    BACKUP_DIR: parsed.BACKUP_DIR.trim() || 'backups',
  };
}

export const env = parseEnv();
