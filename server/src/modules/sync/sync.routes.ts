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
  title: z.string().min(1),
  description: z.string().default(''),
  totalDays: z.number().int().positive(),
  readings: z.array(z.object({ day: z.number().int().positive(), passage: z.string().min(1) })).default([]),
  updatedAt: isoDateString.optional(),
});

const syncQuizScoreSchema = z.object({
  category: z.string().min(1),
  score: z.number().int().min(0),
  totalQuestions: z.number().int().positive(),
  playedAt: isoDateString,
});

const syncPayloadSchema = z.object({
  userId: z.string().min(1).optional(),
  lastSyncedAt: isoDateString.optional(),
  favorites: z.array(syncFavoriteItemSchema).default([]),
  readingProgress: z.array(syncProgressItemSchema).default([]),
  customPlans: z.array(syncCustomPlanSchema).default([]),
  quizScores: z.array(syncQuizScoreSchema).default([]),
});

function toIsoTimestamp(value?: string): string {
  if (!value) return new Date().toISOString();
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? new Date().toISOString() : new Date(parsed).toISOString();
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

    // Verify user still exists in database before attempting foreign-key writes
    const existingUser = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
    if (!existingUser) {
      return reply.status(404).send({
        error: 'Usuário não encontrado',
        message: 'A conta associada a este token não existe mais.',
      });
    }

    const { lastSyncedAt, favorites, readingProgress, customPlans, quizScores } = parsed.data;
    const syncTimestamp = new Date().toISOString();

    // Execute atomic transaction for bulk sync using client-timestamp Last-Write-Wins
    db.exec('BEGIN TRANSACTION;');
    try {
      // 1. Upsert incoming favorites (including tombstones for deletions)
      const upsertFavStmt = db.prepare(`
        INSERT INTO user_favorites (id, user_id, translation_id, book_id, chapter, verse, highlight_color, note, deleted, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id, translation_id, book_id, chapter, verse) DO UPDATE SET
          highlight_color = excluded.highlight_color,
          note = excluded.note,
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

      // 3. Upsert custom reading plans
      const upsertCustomPlanStmt = db.prepare(`
        INSERT INTO user_custom_plans (id, user_id, title, description, total_days, readings_json, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id, id) DO UPDATE SET
          title = excluded.title,
          description = excluded.description,
          total_days = excluded.total_days,
          readings_json = excluded.readings_json,
          updated_at = excluded.updated_at
        WHERE excluded.updated_at >= user_custom_plans.updated_at
      `);

      for (const plan of customPlans) {
        upsertCustomPlanStmt.run(
          plan.id,
          userId,
          plan.title,
          plan.description,
          plan.totalDays,
          JSON.stringify(plan.readings),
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

    // 5. Query consolidated cloud state (incremental when lastSyncedAt is provided)
    interface CloudFavRow {
      translation_id: string;
      book_id: number;
      chapter: number;
      verse: number;
      highlight_color: string | null;
      note: string | null;
      deleted: number;
      updated_at: string;
    }

    const normalizedSince = lastSyncedAt ? toIsoTimestamp(lastSyncedAt) : null;

    const cloudFavs = (
      normalizedSince
        ? db
            .prepare(
              'SELECT translation_id, book_id, chapter, verse, highlight_color, note, deleted, updated_at FROM user_favorites WHERE user_id = ? AND updated_at > ?'
            )
            .all(userId, normalizedSince)
        : db
            .prepare(
              'SELECT translation_id, book_id, chapter, verse, highlight_color, note, deleted, updated_at FROM user_favorites WHERE user_id = ?'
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
      updated_at: string;
    }

    const cloudCustomPlans = (
      normalizedSince
        ? db
            .prepare(
              'SELECT id, title, description, total_days, readings_json, updated_at FROM user_custom_plans WHERE user_id = ? AND updated_at > ?'
            )
            .all(userId, normalizedSince)
        : db
            .prepare(
              'SELECT id, title, description, total_days, readings_json, updated_at FROM user_custom_plans WHERE user_id = ?'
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
            updatedAt: plan.updated_at,
          };
        }),
        quizScores: cloudQuizScores.map((q) => ({
          category: q.category,
          score: q.score,
          totalQuestions: q.total_questions,
          playedAt: q.played_at,
        })),
      },
    });
  });
}
