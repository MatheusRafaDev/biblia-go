import { describe, it, expect } from 'vitest';
import {
  exportLocalUserData,
  importLocalUserData,
  validateBackupData,
  UserBackupData,
} from '../../src/shared/utils/backupManager';
import { ISqliteDb } from '../../src/shared/db/types';

class MockBackupDb implements ISqliteDb {
  public favorites: Record<string, unknown>[] = [];
  public progress: Record<string, unknown>[] = [];
  public plans: Record<string, unknown>[] = [];
  public quizScores: Record<string, unknown>[] = [];
  public readingHistory: Record<string, unknown>[] = [];
  public settings: Record<string, unknown>[] = [];
  private nextFavId = 1;
  private nextQuizId = 1;
  private nextHistoryId = 1;

  async getAllAsync<T>(sql: string, ...params: unknown[]): Promise<T[]> {
    if (sql.includes('FROM favorites')) {
      return this.favorites as unknown as T[];
    }
    if (sql.includes('FROM reading_plans')) {
      return this.plans as unknown as T[];
    }
    if (sql.includes('FROM reading_progress WHERE plan_id = ?')) {
      const [planId] = params;
      return this.progress.filter((p) => p.plan_id === planId) as unknown as T[];
    }
    if (sql.includes('FROM reading_progress')) {
      return this.progress as unknown as T[];
    }
    if (sql.includes('FROM quiz_progress')) {
      return this.quizScores as unknown as T[];
    }
    if (sql.includes('FROM reading_history')) {
      return this.readingHistory as unknown as T[];
    }
    if (sql.includes('FROM app_settings')) {
      return this.settings as unknown as T[];
    }
    return [];
  }

  async getFirstAsync<T>(sql: string, ...params: unknown[]): Promise<T | null> {
    if (sql.includes('FROM quiz_progress')) {
      const [category, score, total_questions, played_at] = params;
      const found = this.quizScores.find(
        (q) =>
          q.category === category &&
          q.score === score &&
          q.total_questions === total_questions &&
          q.played_at === played_at
      );
      return (found ? { id: found.id } : null) as unknown as T;
    }
    if (sql.includes('FROM reading_progress')) {
      const [plan_id, day_number] = params;
      const found = this.progress.find((p) => p.plan_id === plan_id && p.day_number === day_number);
      return (found ? { id: found.id ?? 1 } : null) as unknown as T;
    }
    if (sql.includes('FROM reading_history')) {
      const [book_id, chapter, read_at] = params;
      const found = this.readingHistory.find(
        (h) => h.book_id === book_id && h.chapter === chapter && h.read_at === read_at
      );
      return (found ? { id: found.id } : null) as unknown as T;
    }
    return null;
  }

  async runAsync(sql: string, ...params: unknown[]): Promise<{ changes: number; lastInsertRowId: number }> {
    if (sql.includes('INTO favorites')) {
      const existing = this.favorites.find(
        (f) =>
          f.translation_id === params[0] &&
          f.book_id === params[1] &&
          f.chapter === params[2] &&
          f.verse === params[3]
      );
      if (existing) {
        existing.highlight_color = params[4];
        existing.note = params[5];
        existing.tags = params[6];
        existing.updated_at = params[8] ?? params[7];
        return { changes: 1, lastInsertRowId: Number(existing.id) };
      }
      const id = this.nextFavId++;
      this.favorites.push({
        id,
        translation_id: params[0],
        book_id: params[1],
        chapter: params[2],
        verse: params[3],
        highlight_color: params[4],
        note: params[5],
        tags: params[6],
        created_at: params[7],
        updated_at: params[8] ?? params[7],
      });
      return { changes: 1, lastInsertRowId: id };
    } else if (sql.includes('INTO reading_plans')) {
      const existingIdx = this.plans.findIndex((p) => p.id === params[0]);
      const record = { id: params[0], title: params[1], description: params[2], total_days: params[3] };
      if (existingIdx >= 0) this.plans[existingIdx] = record;
      else this.plans.push(record);
    } else if (sql.includes('DELETE FROM reading_progress WHERE plan_id')) {
      this.progress = this.progress.filter((p) => p.plan_id !== params[0]);
    } else if (sql.includes('INTO reading_progress')) {
      this.progress.push({
        id: this.progress.length + 1,
        plan_id: params[0],
        day_number: params[1],
        passage_reference: params[2],
        completed_at: params[3] ?? null,
      });
    } else if (sql.includes('UPDATE reading_progress')) {
      const [completed_at, id] = params;
      const found = this.progress.find((p) => p.id === id);
      if (found) found.completed_at = completed_at;
    } else if (sql.includes('INTO quiz_progress')) {
      this.quizScores.push({
        id: this.nextQuizId++,
        category: params[0],
        score: params[1],
        total_questions: params[2],
        played_at: params[3],
      });
    } else if (sql.includes('INTO reading_history')) {
      this.readingHistory.push({
        id: this.nextHistoryId++,
        book_id: params[0],
        chapter: params[1],
        read_at: params[2],
      });
    } else if (sql.includes('INTO app_settings')) {
      const existing = this.settings.find((s) => s.key === params[0]);
      if (existing) existing.value = params[1];
      else this.settings.push({ key: params[0], value: params[1] });
    }
    return { changes: 1, lastInsertRowId: 1 };
  }

  async execAsync(): Promise<void> {}
  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    await task();
  }
}

describe('backupManager (v2 com retrocompatibilidade v1)', () => {
  it('exporta backup v2 completo com favoritos, tags, planos customizados, histórico e configurações', async () => {
    const db = new MockBackupDb();
    db.favorites.push({
      translation_id: 'ACF11',
      book_id: 1,
      chapter: 1,
      verse: 1,
      highlight_color: '#FFE699',
      note: 'Primeiro versículo da Bíblia',
      tags: JSON.stringify(['Estudo', 'Devocional']),
      created_at: '2026-01-01T00:00:00.000Z',
    });

    db.plans.push({
      id: 'custom_salmos_7',
      title: 'Salmos 7 dias',
      description: 'Leitura semanal',
      total_days: 7,
    });

    db.progress.push({
      plan_id: 'custom_salmos_7',
      day_number: 1,
      passage_reference: 'Salmos 23',
      completed_at: '2026-01-01T00:00:00.000Z',
      is_completed: 1,
    });

    db.quizScores.push({
      category: 'Gênesis',
      score: 100,
      total_questions: 5,
      played_at: '2026-01-01T00:00:00.000Z',
    });

    db.readingHistory.push({
      book_id: 19,
      chapter: 23,
      read_at: '2026-01-01T08:00:00.000Z',
    });

    db.settings.push({ key: 'local_profile_name', value: 'Rafael' });

    const backup = await exportLocalUserData(db);

    expect(backup.version).toBe(2);
    expect(backup.favorites).toHaveLength(1);
    expect(backup.favorites[0].tags).toBe(JSON.stringify(['Estudo', 'Devocional']));
    expect(backup.customPlans).toHaveLength(1);
    expect(backup.readingHistory).toHaveLength(1);
    expect(backup.settings).toHaveLength(1);

    const validated = validateBackupData(backup);
    expect(validated.version).toBe(2);
  });

  it('rejeita schema de backup inválido', () => {
    expect(() =>
      validateBackupData({
        version: 99,
        exportedAt: 'invalid-date',
        favorites: 'not-an-array',
      })
    ).toThrow();
  });

  it('mantém retrocompatibilidade com backup v1 e restaura dados v2 completos', async () => {
    const db = new MockBackupDb();
    const legacyV1 = validateBackupData({
      version: 1,
      exportedAt: new Date().toISOString(),
      favorites: [
        {
          translation_id: 'ARA',
          book_id: 43,
          chapter: 3,
          verse: 16,
          highlight_color: '#B9FBC0',
          note: 'Versículo central da graça',
          tags: ['Promessa'],
        },
      ],
      readingProgress: [{ plan_id: 'nt_90_days', day_number: 14, day: 14 }],
      quizScores: [{ category: 'Evangelhos', score: 80, total_questions: 10 }],
    });

    const summary = await importLocalUserData(db, legacyV1);

    expect(summary.favoritesImported).toBe(1);
    expect(summary.progressImported).toBe(1);
    expect(summary.quizScoresImported).toBe(1);
    expect(db.favorites[0].tags).toBe(JSON.stringify(['Promessa']));
  });

  it('é idempotente ao importar o mesmo backup v2 duas vezes (sem duplicar quiz ou histórico)', async () => {
    const db = new MockBackupDb();
    const backupData: UserBackupData = validateBackupData({
      version: 2,
      exportedAt: '2026-06-01T10:00:00.000Z',
      favorites: [
        {
          translation_id: 'ACF11',
          book_id: 1,
          chapter: 1,
          verse: 1,
          highlight_color: '#FFE699',
          note: 'Nota original',
          tags: ['Estudo'],
          created_at: '2026-06-01T09:00:00.000Z',
        },
      ],
      readingProgress: [{ plan_id: 'nt_90_days', day_number: 1, day: 1 }],
      quizScores: [
        {
          category: 'Gênesis',
          score: 100,
          total_questions: 5,
          played_at: '2026-06-01T09:30:00.000Z',
        },
      ],
      customPlans: [
        {
          id: 'custom_proverbios',
          title: 'Provérbios',
          description: 'Sabedoria diária',
          total_days: 1,
          readings: [{ day: 1, passage: 'Provérbios 1' }],
        },
      ],
      readingHistory: [{ book_id: 1, chapter: 1, read_at: '2026-06-01T09:00:00.000Z' }],
      settings: [{ key: 'local_profile_name', value: 'Leitor' }],
    });

    const first = await importLocalUserData(db, backupData);
    expect(first.quizScoresImported).toBe(1);
    expect(first.readingHistoryImported).toBe(1);
    const initialFavId = db.favorites[0].id;

    const second = await importLocalUserData(db, backupData);
    expect(second.quizScoresImported).toBe(0);
    expect(second.readingHistoryImported).toBe(0);
    expect(db.quizScores).toHaveLength(1);
    expect(db.readingHistory).toHaveLength(1);
    expect(db.favorites[0].id).toBe(initialFavId);
  });
});
