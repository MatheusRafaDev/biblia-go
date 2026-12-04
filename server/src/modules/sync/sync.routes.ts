import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import crypto from 'node:crypto';
import { getDatabase } from '../../db/client.js';

const isoDateString = z
  .string()
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Data ISO inválida');

const syncFavoriteItemSchema = z.object({
  translationId: z.string().min(1),
  bookId: z.number().int().positive(),
  chapter: z.number().int().positive(),
  verse: z.number().int().positive(),
  highlightColor: z.string().nullable().optional(),
  note: z.string().nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(12).optional(),
  deleted: z.boolean().optional(),
  updatedAt: isoDateString.optional(),
});

const syncProgressItemSchema = z.object({
  planId: z.string().min(1),
  dayNumber: z.number().int().positive(),
  isCompleted: z.boolean(),
  updatedAt: isoDateString.optional(),
});

const syncCustomPlanSchema = z.object({
  id: z.string().min(1),
  title: z.string().default(''),
  description: z.string().default(''),
  totalDays: z.number().int().nonnegative().default(0),
  readings: z.array(z.object({ day: z.number().int().positive(), passage: z.string().min(1) })).default([]),
  deleted: z.boolean().optional(),
  updatedAt: isoDateString.optional(),
});

const syncQuizScoreSchema = z.object({
  category: z.string().min(1),
  score: z.number().int().min(0),
  totalQuestions: z.number().int().positive(),
  playedAt: isoDateString,
});

const syncPreferencesSchema = z.object({
  themeMode: z.enum(['light', 'dark', 'system']).optional(),
  translationId: z.string().min(1).max(20).optional(),
  fontSize: z.number().int().min(12).max(36).optional(),
  lineHeightMultiplier: z.number().min(1.2).max(2.6).optional(),
  lastBookId: z.number().int().min(1).max(66).optional(),
  lastChapter: z.number().int().min(1).max(150).optional(),
  updatedAt: isoDateString.optional(),
});

const syncPayloadSchema = z.object({
  userId: z.string().min(1).optional(),
  lastSyncedAt: isoDateString.optional(),
  favorites: z.array(syncFavoriteItemSchema).default([]),
  readingProgress: z.array(syncProgressItemSchema).default([]),
  customPlans: z.array(syncCustomPlanSchema).default([]),
  quizScores: z.array(syncQuizScoreSchema).default([]),
  preferences: syncPreferencesSchema.optional(),
});

function toIsoTimestamp(value?: string): string {
  if (!value) return new Date().toISOString();
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? new Date().toISOString() : new Date(parsed).toISOString();
}

function serializeTags(tags?: string[]): string | null {
  if (!tags || tags.length === 0) return null;
  const normalized = Array.from(new Set(tags.map((t) => t.trim()).filter(Boolean)));
  return normalized.length > 0 ? JSON.stringify(normalized) : null;
}

function parseTags(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((t): t is string => typeof t === 'string') : [];
  } catch {
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
}

export async function syncRoutes(app: FastifyInstance) {
  const db = getDatabase();

  // POST /api/sync (requires valid JWT authentication)
  app.post('/', { onRequest: [app.authenticate] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const authUser = request.user as { sub?: string } | undefined;
    if (!authUser?.sub) {
      return reply.status(401).send({ error: 'Token de autenticação inválido ou expirado' });
    }

    const parsed = syncPayloadSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Payload de sincronização inválido',
        details: parsed.error.format(),
      });
    }

    if (parsed.data.userId && parsed.data.userId !== authUser.sub) {
      return reply.status(403).send({
        error: 'Não autorizado',
        message: 'O token de autenticação não corresponde ao userId da requisição.',
      });
    }

    const userId = authUser.sub;

    const existingUser = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
    if (!existingUser) {
      return reply.status(404).send({
        error: 'Usuário não encontrado',
        message: 'A conta associada a este token não existe mais.',
      });
    }

    const { lastSyncedAt, favorites, readingProgress, customPlans, quizScores, preferences } = parsed.data;
    const syncTimestamp = new Date().toISOString();

    db.exec('BEGIN TRANSACTION;');
    try {
      // 1. Upsert incoming favorites (with tags and tombstones)
      const upsertFavStmt = db.prepare(`
        INSERT INTO user_favorites (id, user_id, translation_id, book_id, chapter, verse, highlight_color, note, tags, deleted, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id, translation_id, book_id, chapter, verse) DO UPDATE SET
          highlight_color = excluded.highlight_color,
          note = excluded.note,
          tags = excluded.tags,
          deleted = excluded.deleted,
          updated_at = excluded.updated_at
        WHERE excluded.updated_at >= user_favorites.updated_at
      `);

      for (const f of favorites) {
        const favId = crypto.randomUUID();
        const itemUpdatedAt = toIsoTimestamp(f.updatedAt);
        upsertFavStmt.run(
          favId,
          userId,
          f.translationId,
          f.bookId,
          f.chapter,
          f.verse,
          f.highlightColor ?? null,
          f.note ?? null,
          serializeTags(f.tags),
          f.deleted ? 1 : 0,
          itemUpdatedAt
        );
      }

      // 2. Upsert incoming reading progress
      const upsertProgressStmt = db.prepare(`
        INSERT INTO user_reading_progress (id, user_id, plan_id, day_number, is_completed, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id, plan_id, day_number) DO UPDATE SET
          is_completed = excluded.is_completed,
          updated_at = excluded.updated_at
        WHERE excluded.updated_at >= user_reading_progress.updated_at
      `);

      for (const p of readingProgress) {
        const progressId = crypto.randomUUID();
        const itemUpdatedAt = toIsoTimestamp(p.updatedAt);
        upsertProgressStmt.run(progressId, userId, p.planId, p.dayNumber, p.isCompleted ? 1 : 0, itemUpdatedAt);
      }

      // 3. Upsert custom reading plans (with deletion tombstones)
      const upsertCustomPlanStmt = db.prepare(`
        INSERT INTO user_custom_plans (id, user_id, title, description, total_days, readings_json, deleted, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id, id) DO UPDATE SET
          title = excluded.title,
          description = excluded.description,
          total_days = excluded.total_days,
          readings_json = excluded.readings_json,
          deleted = excluded.deleted,
          updated_at = excluded.updated_at
        WHERE excluded.updated_at >= user_custom_plans.updated_at
      `);

      for (const plan of customPlans) {
        upsertCustomPlanStmt.run(
          plan.id,
          userId,
          plan.title || (plan.deleted ? 'Removido' : plan.id),
          plan.description,
          plan.totalDays,
          JSON.stringify(plan.readings),
          plan.deleted ? 1 : 0,
          toIsoTimestamp(plan.updatedAt)
        );
      }

      // 4. Insert deduplicated quiz scores
      const insertQuizStmt = db.prepare(`
        INSERT OR IGNORE INTO user_quiz_progress (id, user_id, category, score, total_questions, played_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);

      for (const q of quizScores) {
        const playedIso = toIsoTimestamp(q.playedAt);
        insertQuizStmt.run(
          crypto.randomUUID(),
          userId,
          q.category,
          q.score,
          q.totalQuestions,
          playedIso,
          syncTimestamp
        );
      }

      // 5. Upsert user reader preferences (LWW by updatedAt)
      if (preferences) {
        const prefUpdatedAt = toIsoTimestamp(preferences.updatedAt);
        db.prepare(`
          INSERT INTO user_preferences (
            user_id, theme_mode, translation_id, font_size, line_height_multiplier, last_book_id, last_chapter, updated_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(user_id) DO UPDATE SET
            theme_mode = COALESCE(excluded.theme_mode, user_preferences.theme_mode),
            translation_id = COALESCE(excluded.translation_id, user_preferences.translation_id),
            font_size = COALESCE(excluded.font_size, user_preferences.font_size),
            line_height_multiplier = COALESCE(excluded.line_height_multiplier, user_preferences.line_height_multiplier),
            last_book_id = COALESCE(excluded.last_book_id, user_preferences.last_book_id),
            last_chapter = COALESCE(excluded.last_chapter, user_preferences.last_chapter),
            updated_at = excluded.updated_at
          WHERE excluded.updated_at >= user_preferences.updated_at
        `).run(
          userId,
          preferences.themeMode ?? null,
          preferences.translationId ?? null,
          preferences.fontSize ?? null,
          preferences.lineHeightMultiplier ?? null,
          preferences.lastBookId ?? null,
          preferences.lastChapter ?? null,
          prefUpdatedAt
        );
      }

      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      const message = err instanceof Error ? err.message : String(err);
      if (message.includes('FOREIGN KEY')) {
        return reply.status(404).send({
          error: 'Usuário não encontrado',
        });
      }
      request.log.error(err, 'Erro durante transação de sincronização');
      return reply.status(500).send({
        error: 'Erro interno ao processar sincronização',
      });
    }

    // 6. Query consolidated cloud state (incremental when lastSyncedAt is provided)
    interface CloudFavRow {
      translation_id: string;
      book_id: number;
      chapter: number;
      verse: number;
      highlight_color: string | null;
      note: string | null;
      tags: string | null;
      deleted: number;
      updated_at: string;
    }

    const normalizedSince = lastSyncedAt ? toIsoTimestamp(lastSyncedAt) : null;

    const cloudFavs = (
      normalizedSince
        ? db
            .prepare(
              'SELECT translation_id, book_id, chapter, verse, highlight_color, note, tags, deleted, updated_at FROM user_favorites WHERE user_id = ? AND updated_at > ?'
            )
            .all(userId, normalizedSince)
        : db
            .prepare(
              'SELECT translation_id, book_id, chapter, verse, highlight_color, note, tags, deleted, updated_at FROM user_favorites WHERE user_id = ?'
            )
            .all(userId)
    ) as unknown as CloudFavRow[];

    interface CloudProgressRow {
      plan_id: string;
      day_number: number;
      is_completed: number;
      updated_at: string;
    }

    const cloudProgress = (
      normalizedSince
        ? db
            .prepare(
              'SELECT plan_id, day_number, is_completed, updated_at FROM user_reading_progress WHERE user_id = ? AND updated_at > ?'
            )
            .all(userId, normalizedSince)
        : db
            .prepare(
              'SELECT plan_id, day_number, is_completed, updated_at FROM user_reading_progress WHERE user_id = ?'
            )
            .all(userId)
    ) as unknown as CloudProgressRow[];

    interface CloudCustomPlanRow {
      id: string;
      title: string;
      description: string;
      total_days: number;
      readings_json: string;
      deleted: number;
      updated_at: string;
    }

    const cloudCustomPlans = (
      normalizedSince
        ? db
            .prepare(
              'SELECT id, title, description, total_days, readings_json, deleted, updated_at FROM user_custom_plans WHERE user_id = ? AND updated_at > ?'
            )
            .all(userId, normalizedSince)
        : db
            .prepare(
              'SELECT id, title, description, total_days, readings_json, deleted, updated_at FROM user_custom_plans WHERE user_id = ?'
            )
            .all(userId)
    ) as unknown as CloudCustomPlanRow[];

    interface CloudQuizRow {
      category: string;
      score: number;
      total_questions: number;
      played_at: string;
    }

    const cloudQuizScores = (
      normalizedSince
        ? db
            .prepare(
              'SELECT category, score, total_questions, played_at FROM user_quiz_progress WHERE user_id = ? AND updated_at > ?'
            )
            .all(userId, normalizedSince)
        : db
            .prepare(
              'SELECT category, score, total_questions, played_at FROM user_quiz_progress WHERE user_id = ?'
            )
            .all(userId)
    ) as unknown as CloudQuizRow[];

    interface CloudPreferencesRow {
      theme_mode: 'light' | 'dark' | 'system' | null;
      translation_id: string | null;
      font_size: number | null;
      line_height_multiplier: number | null;
      last_book_id: number | null;
      last_chapter: number | null;
      updated_at: string;
    }

    const cloudPrefRow = (
      normalizedSince
        ? db
            .prepare(
              'SELECT theme_mode, translation_id, font_size, line_height_multiplier, last_book_id, last_chapter, updated_at FROM user_preferences WHERE user_id = ? AND updated_at > ?'
            )
            .get(userId, normalizedSince)
        : db
            .prepare(
              'SELECT theme_mode, translation_id, font_size, line_height_multiplier, last_book_id, last_chapter, updated_at FROM user_preferences WHERE user_id = ?'
            )
            .get(userId)
    ) as CloudPreferencesRow | undefined;

    return reply.send({
      success: true,
      syncedAt: syncTimestamp,
      cloudState: {
        favorites: cloudFavs.map((f) => ({
          translationId: f.translation_id,
          bookId: f.book_id,
          chapter: f.chapter,
          verse: f.verse,
          highlightColor: f.highlight_color,
          note: f.note,
          tags: parseTags(f.tags),
          deleted: f.deleted === 1,
          updatedAt: f.updated_at,
        })),
        readingProgress: cloudProgress.map((p) => ({
          planId: p.plan_id,
          dayNumber: p.day_number,
          isCompleted: p.is_completed === 1,
          updatedAt: p.updated_at,
        })),
        customPlans: cloudCustomPlans.map((plan) => {
          let readings: Array<{ day: number; passage: string }> = [];
          try {
            readings = JSON.parse(plan.readings_json) as Array<{ day: number; passage: string }>;
          } catch {
            readings = [];
          }
          return {
            id: plan.id,
            title: plan.title,
            description: plan.description,
            totalDays: plan.total_days,
            readings,
            deleted: plan.deleted === 1,
            updatedAt: plan.updated_at,
          };
        }),
        quizScores: cloudQuizScores.map((q) => ({
          category: q.category,
          score: q.score,
          totalQuestions: q.total_questions,
          playedAt: q.played_at,
        })),
        ...(cloudPrefRow
          ? {
              preferences: {
                ...(cloudPrefRow.theme_mode ? { themeMode: cloudPrefRow.theme_mode } : {}),
                ...(cloudPrefRow.translation_id ? { translationId: cloudPrefRow.translation_id } : {}),
                ...(cloudPrefRow.font_size !== null ? { fontSize: cloudPrefRow.font_size } : {}),
                ...(cloudPrefRow.line_height_multiplier !== null
                  ? { lineHeightMultiplier: cloudPrefRow.line_height_multiplier }
                  : {}),
                ...(cloudPrefRow.last_book_id !== null ? { lastBookId: cloudPrefRow.last_book_id } : {}),
                ...(cloudPrefRow.last_chapter !== null ? { lastChapter: cloudPrefRow.last_chapter } : {}),
                updatedAt: cloudPrefRow.updated_at,
              },
            }
          : {}),
      },
    });
  });
}
