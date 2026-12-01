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
  public quizScores: Record<string, unknown>[] = [];
  private nextFavId = 1;
  private nextQuizId = 1;

  async getAllAsync<T>(sql: string): Promise<T[]> {
    if (sql.includes('FROM favorites')) {
      return this.favorites as unknown as T[];
    }
    if (sql.includes('FROM reading_progress')) {
      return this.progress as unknown as T[];
    }
    if (sql.includes('FROM quiz_progress')) {
      return this.quizScores as unknown as T[];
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
        existing.updated_at = params[7] ?? params[6];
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
        created_at: params[6],
        updated_at: params[7] ?? params[6],
      });
      return { changes: 1, lastInsertRowId: id };
    } else if (sql.includes('INTO reading_progress')) {
      this.progress.push({
        id: this.progress.length + 1,
        plan_id: params[0],
        day_number: params[1],
        passage_reference: params[2],
        completed_at: params[3],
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
    }
    return { changes: 1, lastInsertRowId: 1 };
  }

  async execAsync(): Promise<void> {}
  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    await task();
  }
}

describe('backupManager', () => {
  it('exports local user data correctly into valid JSON structure', async () => {
    const db = new MockBackupDb();
    db.favorites.push({
      translation_id: 'ACF11',
      book_id: 1,
      chapter: 1,
      verse: 1,
      highlight_color: '#FFE699',
      note: 'Primeiro versículo da Bíblia',
      created_at: '2026-01-01T00:00:00.000Z',
    });

    db.progress.push({
      plan_id: 'plano_anual',
      day_number: 1,
      passage_reference: 'Gênesis 1-3',
      completed_at: '2026-01-01T00:00:00.000Z',
      is_completed: 1,
    });

    db.quizScores.push({
      category: 'Gênesis',
      score: 100,
      total_questions: 5,
      played_at: '2026-01-01T00:00:00.000Z',
    });

    const backup = await exportLocalUserData(db);

    expect(backup.version).toBe(1);
    expect(backup.exportedAt).toBeDefined();
    expect(backup.favorites).toHaveLength(1);
    expect(backup.readingProgress).toHaveLength(1);
    expect(backup.quizScores).toHaveLength(1);

    // Validate using Zod schema
    const validated = validateBackupData(backup);
    expect(validated.version).toBe(1);
  });

  it('rejects invalid backup schema structure', () => {
    expect(() =>
      validateBackupData({
        version: 99, // invalid version
        exportedAt: 'invalid-date',
        favorites: 'not-an-array',
      })
    ).toThrow();
  });

  it('imports valid backup data into target database', async () => {
    const db = new MockBackupDb();
    const backupData: UserBackupData = {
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
        },
      ],
      readingProgress: [{ plan_id: 'nt_90_dias', day_number: 14, day: 14 }],
      quizScores: [
        {
          category: 'Evangelhos',
          score: 80,
          total_questions: 10,
        },
      ],
    };

    const summary = await importLocalUserData(db, backupData);

    expect(summary.favoritesImported).toBe(1);
    expect(summary.progressImported).toBe(1);
    expect(summary.quizScoresImported).toBe(1);

    expect(db.favorites).toHaveLength(1);
    expect(db.favorites[0].book_id).toBe(43);
    expect(db.progress).toHaveLength(1);
    expect(db.progress[0].day_number).toBe(14);
    expect(db.quizScores).toHaveLength(1);
    expect(db.quizScores[0].score).toBe(80);
  });

  it('é idempotente ao importar o mesmo backup duas vezes (não duplica quiz e preserva id de favorito)', async () => {
    const db = new MockBackupDb();
    const backupData: UserBackupData = {
      version: 1,
      exportedAt: '2026-06-01T10:00:00.000Z',
      favorites: [
        {
          translation_id: 'ACF11',
          book_id: 1,
          chapter: 1,
          verse: 1,
          highlight_color: '#FFE699',
          note: 'Nota original',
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
    };

    const firstSummary = await importLocalUserData(db, backupData);
    expect(firstSummary.quizScoresImported).toBe(1);
    const initialFavId = db.favorites[0].id;

    // Importa o mesmo backup novamente
    const secondSummary = await importLocalUserData(db, backupData);
    expect(secondSummary.quizScoresImported).toBe(0);
    expect(db.quizScores).toHaveLength(1);
    expect(db.favorites).toHaveLength(1);
    expect(db.favorites[0].id).toBe(initialFavId);
  });
});
