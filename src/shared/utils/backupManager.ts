import { z } from 'zod';
import { ISqliteDb } from '../db/types';

export const UserBackupSchema = z.object({
  version: z.literal(1),
  exportedAt: z.string(),
  favorites: z.array(
    z.object({
      translation_id: z.string(),
      book_id: z.union([z.number(), z.string()]).transform((val) => Number(val)),
      chapter: z.number(),
      verse: z.number(),
      highlight_color: z.string().optional().nullable(),
      color: z.string().optional().nullable(),
      note: z.string().optional().nullable(),
      created_at: z.string().optional().nullable(),
      updated_at: z.string().optional().nullable(),
    })
  ),
  readingProgress: z.array(
    z.object({
      plan_id: z.string(),
      day_number: z.number().optional(),
      day: z.number().optional(),
      passage_reference: z.string().optional().nullable(),
      completed_at: z.string().optional().nullable(),
      is_completed: z.union([z.number(), z.boolean()]).optional().nullable(),
    })
  ),
  quizScores: z.array(
    z.object({
      category: z.string(),
      score: z.number(),
      total_questions: z.number(),
      correct_answers: z.number().optional().nullable(),
      played_at: z.string().optional().nullable(),
      completed_at: z.string().optional().nullable(),
    })
  ),
});

export type UserBackupData = z.infer<typeof UserBackupSchema>;

export interface ImportSummary {
  favoritesImported: number;
  progressImported: number;
  quizScoresImported: number;
}

export async function exportLocalUserData(db: ISqliteDb): Promise<UserBackupData> {
  const favoritesRows = await db.getAllAsync<{
    translation_id: string;
    book_id: number;
    chapter: number;
    verse: number;
    highlight_color: string | null;
    note: string | null;
    created_at: string | null;
  }>(
    'SELECT translation_id, book_id, chapter, verse, highlight_color, note, created_at FROM favorites ORDER BY id ASC;'
  );

  const readingRows = await db.getAllAsync<{
    plan_id: string;
    day_number: number;
    passage_reference: string;
    completed_at: string | null;
    is_completed: number;
  }>(
    'SELECT plan_id, day_number, passage_reference, completed_at, is_completed FROM reading_progress WHERE is_completed = 1 ORDER BY plan_id ASC, day_number ASC;'
  );

  const quizRows = await db.getAllAsync<{
    category: string;
    score: number;
    total_questions: number;
    played_at: string | null;
  }>(
    'SELECT category, score, total_questions, played_at FROM quiz_progress ORDER BY id ASC;'
  );

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    favorites: favoritesRows.map((f) => ({
      translation_id: f.translation_id,
      book_id: f.book_id,
      chapter: f.chapter,
      verse: f.verse,
      highlight_color: f.highlight_color,
      color: f.highlight_color,
      note: f.note,
      created_at: f.created_at,
    })),
    readingProgress: readingRows.map((r) => ({
      plan_id: r.plan_id,
      day_number: r.day_number,
      day: r.day_number,
      passage_reference: r.passage_reference,
      completed_at: r.completed_at,
      is_completed: 1,
    })),
    quizScores: quizRows.map((q) => ({
      category: q.category,
      score: q.score,
      total_questions: q.total_questions,
      played_at: q.played_at,
      completed_at: q.played_at,
    })),
  };
}

export function validateBackupData(data: unknown): UserBackupData {
  return UserBackupSchema.parse(data);
}

export async function importLocalUserData(
  db: ISqliteDb,
  backup: UserBackupData
): Promise<ImportSummary> {
  let favCount = 0;
  let progCount = 0;
  let quizCount = 0;

  await db.withTransactionAsync(async () => {
    for (const fav of backup.favorites) {
      const activeColor = fav.highlight_color ?? fav.color ?? '#FFE699';
      await db.runAsync(
        `INSERT OR REPLACE INTO favorites (translation_id, book_id, chapter, verse, highlight_color, note, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        fav.translation_id,
        fav.book_id,
        fav.chapter,
        fav.verse,
        activeColor,
        fav.note ?? null,
        fav.created_at ?? new Date().toISOString()
      );
      favCount++;
    }

    for (const p of backup.readingProgress) {
      const dayNum = p.day_number ?? p.day ?? 1;
      const completedAt = p.completed_at ?? new Date().toISOString();

      // Check if row exists in reading_progress
      const existing = await db.getFirstAsync<{ id: number }>(
        'SELECT id FROM reading_progress WHERE plan_id = ? AND day_number = ?',
        p.plan_id,
        dayNum
      );

      if (existing) {
        await db.runAsync(
          'UPDATE reading_progress SET is_completed = 1, completed_at = ? WHERE id = ?',
          completedAt,
          existing.id
        );
      } else {
        await db.runAsync(
          `INSERT INTO reading_progress (plan_id, day_number, passage_reference, completed_at, is_completed)
           VALUES (?, ?, ?, ?, 1)`,
          p.plan_id,
          dayNum,
          p.passage_reference ?? `Dia ${dayNum}`,
          completedAt
        );
      }
      progCount++;
    }

    for (const q of backup.quizScores) {
      await db.runAsync(
        `INSERT INTO quiz_progress (category, score, total_questions, played_at)
         VALUES (?, ?, ?, ?)`,
        q.category,
        q.score,
        q.total_questions,
        q.played_at ?? q.completed_at ?? new Date().toISOString()
      );
      quizCount++;
    }
  });

  return {
    favoritesImported: favCount,
    progressImported: progCount,
    quizScoresImported: quizCount,
  };
}
