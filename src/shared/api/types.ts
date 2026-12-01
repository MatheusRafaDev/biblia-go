import { z } from 'zod';

export const RagCitationSchema = z.object({
  bookId: z.number(),
  bookName: z.string(),
  chapter: z.number(),
  verse: z.number(),
  text: z.string(),
});

export const RagChatResponseSchema = z.object({
  answer: z.string(),
  citations: z.array(RagCitationSchema),
  confidence: z.number().min(0).max(1),
  mode: z.enum(['rag', 'thematic']).optional(),
});

export type RagChatResponse = z.infer<typeof RagChatResponseSchema>;

export const SemanticSearchResultSchema = z.object({
  bookId: z.number(),
  bookName: z.string(),
  chapter: z.number(),
  verse: z.number(),
  text: z.string(),
  similarityScore: z.number(),
  themeTags: z.array(z.string()),
});

export type SemanticSearchResult = z.infer<typeof SemanticSearchResultSchema>;

export const SyncFavoriteSchema = z.object({
  translationId: z.string(),
  bookId: z.number(),
  chapter: z.number(),
  verse: z.number(),
  highlightColor: z.string().nullable(),
  note: z.string().nullable(),
  deleted: z.boolean().optional(),
  updatedAt: z.string().optional(),
});

export const SyncReadingProgressSchema = z.object({
  planId: z.string(),
  dayNumber: z.number(),
  isCompleted: z.boolean(),
  updatedAt: z.string().optional(),
});

export const SyncCustomPlanSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().default(''),
  totalDays: z.number(),
  readings: z.array(z.object({ day: z.number(), passage: z.string() })).default([]),
  updatedAt: z.string().optional(),
});

export const SyncQuizScoreSchema = z.object({
  category: z.string(),
  score: z.number(),
  totalQuestions: z.number(),
  playedAt: z.string(),
});

export const SyncPayloadSchema = z.object({
  userId: z.string().optional(),
  lastSyncedAt: z.string().optional(),
  favorites: z.array(SyncFavoriteSchema),
  readingProgress: z.array(SyncReadingProgressSchema),
  customPlans: z.array(SyncCustomPlanSchema).optional(),
  quizScores: z.array(SyncQuizScoreSchema).optional(),
});

export type SyncPayload = z.infer<typeof SyncPayloadSchema>;

export const SyncResponseSchema = z.object({
  success: z.boolean(),
  syncedAt: z.string(),
  cloudState: z
    .object({
      favorites: z.array(SyncFavoriteSchema),
      readingProgress: z.array(SyncReadingProgressSchema),
      customPlans: z.array(SyncCustomPlanSchema).optional(),
      quizScores: z.array(SyncQuizScoreSchema).optional(),
    })
    .optional(),
});

export type SyncResponse = z.infer<typeof SyncResponseSchema>;

export const AuthUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
});

export const AuthResponseSchema = z.object({
  user: AuthUserSchema,
  token: z.string(),
});

export type AuthResponse = z.infer<typeof AuthResponseSchema>;
