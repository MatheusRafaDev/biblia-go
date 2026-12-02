import { z } from 'zod';
import { ISqliteDb } from '../db/types';
import { DEFAULT_PLANS } from '@/src/features/plan/data/defaultPlans';

const DEFAULT_PLAN_IDS = new Set(DEFAULT_PLANS.map((p) => p.id));

const BackupCustomPlanSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().default(''),
  total_days: z.number().int().positive(),
  readings: z.array(z.object({ day: z.number().int().positive(), passage: z.string().min(1) })).default([]),
});

const BackupReadingHistorySchema = z.object({
  book_id: z.number().int().min(1).max(66),
  chapter: z.number().int().positive(),
  read_at: z.string(),
});

const BackupSettingSchema = z.object({
  key: z.string().min(1),
  value: z.string(),
});

export const UserBackupSchema = z.object({
  version: z.union([z.literal(1), z.literal(2)]),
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
      tags: z.union([z.string(), z.array(z.string())]).optional().nullable(),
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
  customPlans: z.array(BackupCustomPlanSchema).optional().default([]),
  readingHistory: z.array(BackupReadingHistorySchema).optional().default([]),
  settings: z.array(BackupSettingSchema).optional().default([]),
});

export type UserBackupData = z.infer<typeof UserBackupSchema>;

export interface ImportSummary {
  favoritesImported: number;
  progressImported: number;
  quizScoresImported: number;
  customPlansImported: number;
  readingHistoryImported: number;
  settingsImported: number;
}

function normalizeTagsToJson(raw: string | string[] | null | undefined): string | null {
  if (!raw) return null;
  if (Array.isArray(raw)) {
    const clean = Array.from(new Set(raw.map((t) => t.trim()).filter(Boolean)));
    return clean.length > 0 ? JSON.stringify(clean) : null;
  }
  return raw;
}

export async function exportLocalUserData(db: ISqliteDb): Promise<UserBackupData> {
  const favoritesRows = await db.getAllAsync<{
    translation_id: string;
    book_id: number;
    chapter: number;
    verse: number;
    highlight_color: string | null;
    note: string | null;
    tags?: string | null;
    created_at: string | null;
    updated_at?: string | null;
  }>(
    'SELECT translation_id, book_id, chapter, verse, highlight_color, note, tags, created_at, updated_at FROM favorites ORDER BY id ASC;'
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

  const allPlans = await db
    .getAllAsync<{ id: string; title: string; description: string; total_days: number }>(
      'SELECT id, title, description, total_days FROM reading_plans ORDER BY id ASC;'
    )
    .catch(() => []);

  const customPlanEntities = allPlans.filter((p) => !DEFAULT_PLAN_IDS.has(p.id));
  const customPlans: UserBackupData['customPlans'] = [];
  for (const plan of customPlanEntities) {
    const planDays = await db
      .getAllAsync<{ day_number: number; passage_reference: string }>(
        'SELECT day_number, passage_reference FROM reading_progress WHERE plan_id = ? ORDER BY day_number ASC;',
        plan.id
      )
      .catch(() => []);
    customPlans.push({
      id: plan.id,
      title: plan.title,
      description: plan.description,
      total_days: plan.total_days,
      readings: planDays.map((d) => ({ day: d.day_number, passage: d.passage_reference })),
    });
  }

  const quizRows = await db.getAllAsync<{
    category: string;
    score: number;
    total_questions: number;
    played_at: string | null;
  }>('SELECT category, score, total_questions, played_at FROM quiz_progress ORDER BY id ASC;');

  const historyRows = await db
    .getAllAsync<{ book_id: number; chapter: number; read_at: string }>(
      'SELECT book_id, chapter, read_at FROM reading_history ORDER BY id ASC;'
    )
    .catch(() => []);

  const settingsRows = await db
    .getAllAsync<{ key: string; value: string }>(
      'SELECT key, value FROM app_settings ORDER BY key ASC;'
    )
    .catch(() => []);

  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    favorites: favoritesRows.map((f) => ({
      translation_id: f.translation_id,
      book_id: f.book_id,
      chapter: f.chapter,
      verse: f.verse,
      highlight_color: f.highlight_color,
      color: f.highlight_color,
      note: f.note,
      tags: f.tags ?? null,
      created_at: f.created_at,
      updated_at: f.updated_at ?? f.created_at,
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
    customPlans,
    readingHistory: historyRows,
    settings: settingsRows,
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
  let customPlansCount = 0;
  let readingHistoryCount = 0;
  let settingsCount = 0;

  await db.withTransactionAsync(async () => {
    // 1. Custom reading plans first so progress rows can attach to them
    for (const plan of backup.customPlans ?? []) {
      await db.runAsync(
        `INSERT OR REPLACE INTO reading_plans (id, title, description, total_days) VALUES (?, ?, ?, ?);`,
        plan.id,
        plan.title,
        plan.description,
        plan.total_days
      );
      await db.runAsync(`DELETE FROM reading_progress WHERE plan_id = ?;`, plan.id);
      for (const r of plan.readings) {
        await db.runAsync(
          `INSERT INTO reading_progress (plan_id, day_number, passage_reference, is_completed) VALUES (?, ?, ?, 0);`,
          plan.id,
          r.day,
          r.passage
        );
      }
      customPlansCount++;
    }

    // 2. Favorites (preserving IDs + tags via ON CONFLICT DO UPDATE)
    for (const fav of backup.favorites) {
      const activeColor = fav.highlight_color ?? fav.color ?? '#FFE699';
      const createdAt = fav.created_at ?? new Date().toISOString();
      const updatedAt = fav.updated_at ?? createdAt;
      const serializedTags = normalizeTagsToJson(fav.tags);

      await db.runAsync(
        `INSERT INTO favorites (translation_id, book_id, chapter, verse, highlight_color, note, tags, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(translation_id, book_id, chapter, verse) DO UPDATE SET
           highlight_color = excluded.highlight_color,
           note = excluded.note,
           tags = excluded.tags,
           updated_at = excluded.updated_at`,
        fav.translation_id,
        fav.book_id,
        fav.chapter,
        fav.verse,
        activeColor,
        fav.note ?? null,
        serializedTags,
        createdAt,
        updatedAt
      );
      favCount++;
    }

    // 3. Reading progress
    for (const p of backup.readingProgress) {
      const dayNum = p.day_number ?? p.day ?? 1;
      const completedAt = p.completed_at ?? new Date().toISOString();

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

    // 4. Deduplicated quiz scores
    for (const q of backup.quizScores) {
      const playedAt = q.played_at ?? q.completed_at ?? backup.exportedAt;

      const existingQuiz = await db.getFirstAsync<{ id: number }>(
        `SELECT id FROM quiz_progress
         WHERE category = ? AND score = ? AND total_questions = ? AND played_at = ?`,
        q.category,
        q.score,
        q.total_questions,
        playedAt
      );

      if (!existingQuiz) {
        await db.runAsync(
          `INSERT INTO quiz_progress (category, score, total_questions, played_at)
           VALUES (?, ?, ?, ?)`,
          q.category,
          q.score,
          q.total_questions,
          playedAt
        );
        quizCount++;
      }
    }

    // 5. Deduplicated reading history
    for (const h of backup.readingHistory ?? []) {
      const existingHistory = await db
        .getFirstAsync<{ id: number }>(
          `SELECT id FROM reading_history WHERE book_id = ? AND chapter = ? AND read_at = ?`,
          h.book_id,
          h.chapter,
          h.read_at
        )
        .catch(() => null);

      if (!existingHistory) {
        await db.runAsync(
          `INSERT INTO reading_history (book_id, chapter, read_at) VALUES (?, ?, ?)`,
          h.book_id,
          h.chapter,
          h.read_at
        );
        readingHistoryCount++;
      }
    }

    // 6. Local preferences / settings
    for (const s of backup.settings ?? []) {
      await db.runAsync(
        `INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at;`,
        s.key,
        s.value
      );
      settingsCount++;
    }
  });

  return {
    favoritesImported: favCount,
    progressImported: progCount,
    quizScoresImported: quizCount,
    customPlansImported: customPlansCount,
    readingHistoryImported: readingHistoryCount,
    settingsImported: settingsCount,
  };
}
