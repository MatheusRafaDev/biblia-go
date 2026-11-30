import { describe, it, expect, beforeEach } from 'vitest';
import { MockSqliteDb } from '../helpers/mockSqliteDb';
import { SettingsRepository } from '@/src/shared/db/repositories/settingsRepository';

describe('SettingsRepository', () => {
  let db: MockSqliteDb;
  let repo: SettingsRepository;

  beforeEach(() => {
    db = new MockSqliteDb();
    repo = new SettingsRepository(db);
  });

  it('deve armazenar e recuperar valores em string', async () => {
    expect(await repo.get('current_translation')).toBeNull();

    await repo.set('current_translation', 'ARA');
    expect(await repo.get('current_translation')).toBe('ARA');

    // Atualiza valor existente
    await repo.set('current_translation', 'ACF11');
    expect(await repo.get('current_translation')).toBe('ACF11');
  });

  it('deve converter números com fallback de forma segura', async () => {
    expect(await repo.getNumber('font_size', 18)).toBe(18);

    await repo.setNumber('font_size', 22);
    expect(await repo.getNumber('font_size')).toBe(22);
  });

  it('deve serializar e desserializar objetos JSON complexos', async () => {
    const passages = [
      { bookId: 43, chapter: 3, timestamp: 123456 },
      { bookId: 19, chapter: 23, timestamp: 123457 },
    ];

    await repo.setObject('recent_passages', passages);
    const restored = await repo.getObject<typeof passages>('recent_passages');

    expect(restored).toEqual(passages);
  });

  it('deve listar todas as configurações e permitir exclusão', async () => {
    await repo.set('theme', 'dark');
    await repo.set('lang', 'pt');

    const all = await repo.getAll();
    expect(all).toEqual({ theme: 'dark', lang: 'pt' });

    await repo.delete('lang');
    expect(await repo.get('lang')).toBeNull();
  });
});
