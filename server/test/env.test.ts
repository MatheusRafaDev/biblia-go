import { describe, it, expect } from 'vitest';
import { parseEnv } from '../src/config/env.js';

describe('Environment Configuration Validation (parseEnv)', () => {
  it('rejeita boot em produção sem JWT_SECRET definido', () => {
    expect(() =>
      parseEnv({
        NODE_ENV: 'production',
      })
    ).toThrow(/JWT_SECRET obrigatório em produção/);
  });

  it('rejeita boot em produção com JWT_SECRET curto ou padrão conhecido', () => {
    expect(() =>
      parseEnv({
        NODE_ENV: 'production',
        JWT_SECRET: 'curto',
      })
    ).toThrow(/JWT_SECRET obrigatório em produção/);

    expect(() =>
      parseEnv({
        NODE_ENV: 'production',
        JWT_SECRET: 'biblia-go-production-jwt-secret-key-2026',
      })
    ).toThrow(/JWT_SECRET obrigatório em produção/);
  });

  it('aceita configuração de produção válida com segredo forte, CORS_ORIGINS e TRUST_PROXY', () => {
    const parsed = parseEnv({
      NODE_ENV: 'production',
      JWT_SECRET: 'a-very-strong-random-production-secret-key-with-64-chars-123456',
      CORS_ORIGINS: 'https://bibliago.app, https://admin.bibliago.app',
      TRUST_PROXY: 'true',
    });

    expect(parsed.NODE_ENV).toBe('production');
    expect(parsed.CORS_ORIGINS).toEqual(['https://bibliago.app', 'https://admin.bibliago.app']);
    expect(parsed.TRUST_PROXY).toBe(true);
  });
});
