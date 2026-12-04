import { IApiClient } from './client';
import { OfflineRequestQueue, QueuedRequest, DrainResult } from './offlineQueue';
import { SyncPayload, SyncPreferences, SyncResponse } from './types';
import { IFavoritesRepository, parseFavoriteTags } from '../db/repositories/favoritesRepository';
import { IReadingPlanRepository } from '../db/repositories/readingPlanRepository';
import { IQuizRepository } from '../db/repositories/quizRepository';
import { DEFAULT_PLANS } from '@/src/features/plan/data/defaultPlans';

const DEFAULT_PLAN_IDS = new Set(DEFAULT_PLANS.map((p) => p.id));

export interface SyncDependencies {
  apiClient: IApiClient;
  queue: OfflineRequestQueue;
  favoritesRepo: IFavoritesRepository;
  readingPlanRepo: IReadingPlanRepository;
  quizRepo?: IQuizRepository | null;
  getPreferences?: () => SyncPreferences | undefined;
  applyPreferences?: (prefs: SyncPreferences) => void;
  onSyncedAt?: (timestamp: string) => void;
}

export async function applyCloudState(
  cloudState: SyncResponse['cloudState'],
  deps: Pick<SyncDependencies, 'favoritesRepo' | 'readingPlanRepo' | 'quizRepo' | 'applyPreferences'>
): Promise<void> {
  if (!cloudState) return;

  if (cloudState.customPlans && cloudState.customPlans.length > 0) {
    for (const plan of cloudState.customPlans) {
      if (plan.deleted) {
        await deps.readingPlanRepo.applyCloudCustomPlanDeletion(plan.id);
      } else {
        await deps.readingPlanRepo.createCustomPlan({
          id: plan.id,
          title: plan.title,
          description: plan.description,
          totalDays: plan.totalDays,
          readings: plan.readings,
        });
      }
    }
  }

  for (const fav of cloudState.favorites) {
    await deps.favoritesRepo.applyCloudFavorite(fav);
  }

  for (const prog of cloudState.readingProgress) {
    await deps.readingPlanRepo.applyCloudProgress(
      prog.planId,
      prog.dayNumber,
      prog.isCompleted,
      prog.updatedAt
    );
  }

  if (deps.quizRepo && cloudState.quizScores) {
    for (const score of cloudState.quizScores) {
      await deps.quizRepo.applyCloudQuizResult(
        score.category,
        score.score,
        score.totalQuestions,
        score.playedAt
      );
    }
  }

  if (cloudState.preferences && deps.applyPreferences) {
    deps.applyPreferences(cloudState.preferences);
  }
}

export async function buildFullSyncPayload(
  userId: string,
  lastSyncedAt: string | null,
  deps: Pick<SyncDependencies, 'favoritesRepo' | 'readingPlanRepo' | 'quizRepo' | 'getPreferences'>
): Promise<SyncPayload> {
  const [localFavs, deletedFavs, allPlans, deletedPlans, allPlanDays, allQuizScores] = await Promise.all([
    deps.favoritesRepo.getFavorites(),
    deps.favoritesRepo.getDeletedFavorites(),
    deps.readingPlanRepo.getPlans(),
    deps.readingPlanRepo.getDeletedCustomPlans(),
    deps.readingPlanRepo.getAllProgress(),
    deps.quizRepo ? deps.quizRepo.getAllResults() : Promise.resolve([]),
  ]);

  const activeCustomPlans = allPlans
    .filter((p) => !DEFAULT_PLAN_IDS.has(p.id))
    .map((p) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      totalDays: p.total_days,
      readings: allPlanDays
        .filter((d) => d.plan_id === p.id)
        .map((d) => ({ day: d.day_number, passage: d.passage_reference })),
      deleted: false,
      updatedAt: new Date().toISOString(),
    }));

  const deletedCustomPlanPayloads = deletedPlans.map((dp) => ({
    id: dp.plan_id,
    title: '',
    description: '',
    totalDays: 0,
    readings: [],
    deleted: true,
    updatedAt: dp.deleted_at,
  }));

  const preferences = deps.getPreferences?.();

  return {
    userId,
    ...(lastSyncedAt ? { lastSyncedAt } : {}),
    favorites: [
      ...localFavs.map((f) => ({
        translationId: f.translation_id,
        bookId: f.book_id,
        chapter: f.chapter,
        verse: f.verse,
        highlightColor: f.highlight_color,
        note: f.note,
        tags: parseFavoriteTags(f.tags),
        deleted: false,
        updatedAt: f.updated_at ?? f.created_at ?? new Date().toISOString(),
      })),
      ...deletedFavs.map((d) => ({
        translationId: d.translation_id,
        bookId: d.book_id,
        chapter: d.chapter,
        verse: d.verse,
        highlightColor: null,
        note: null,
        tags: [],
        deleted: true,
        updatedAt: d.deleted_at,
      })),
    ],
    readingProgress: allPlanDays.map((d) => ({
      planId: d.plan_id,
      dayNumber: d.day_number,
      isCompleted: d.is_completed === 1,
      updatedAt: d.completed_at ?? new Date().toISOString(),
    })),
    customPlans: [...activeCustomPlans, ...deletedCustomPlanPayloads],
    quizScores: allQuizScores.map((q) => ({
      category: q.category,
      score: q.score,
      totalQuestions: q.total_questions,
      playedAt: q.played_at,
    })),
    ...(preferences ? { preferences } : {}),
  };
}

export async function performFullCloudSync(
  userId: string,
  lastSyncedAt: string | null,
  deps: SyncDependencies
): Promise<SyncResponse> {
  const payload = await buildFullSyncPayload(userId, lastSyncedAt, deps);
  try {
    const result = await deps.apiClient.syncCloudProgress(payload);
    await applyCloudState(result.cloudState, deps);
    await deps.favoritesRepo.clearDeletedFavorites();
    await deps.readingPlanRepo.clearDeletedCustomPlans();
    if (deps.queue.length > 0) {
      deps.queue.clear();
    }
    deps.onSyncedAt?.(result.syncedAt);
    return result;
  } catch (err) {
    deps.queue.enqueue('SYNC_PUSH', payload);
    throw err;
  }
}

export async function drainOfflineSyncQueue(
  userId: string,
  deps: SyncDependencies
): Promise<DrainResult> {
  if (deps.queue.length === 0) {
    return { succeeded: 0, failed: 0, remaining: 0 };
  }

  const processItem = async (item: QueuedRequest): Promise<boolean> => {
    const raw = (item.payload ?? {}) as Record<string, unknown>;
    let payload: SyncPayload;

    if (item.type === 'FAVORITE_SYNC' || item.type === 'NOTE_SYNC') {
      payload = {
        userId,
        favorites: [
          {
            translationId: String(raw.translationId ?? 'ACF11'),
            bookId: Number(raw.bookId ?? 1),
            chapter: Number(raw.chapter ?? 1),
            verse: Number(raw.verse ?? 1),
            highlightColor: (raw.highlightColor as string | null | undefined) ?? null,
            note: (raw.note as string | null | undefined) ?? null,
            tags: Array.isArray(raw.tags) ? (raw.tags as string[]) : undefined,
            deleted: Boolean(raw.deleted),
            updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
          },
        ],
        readingProgress: [],
      };
    } else {
      payload = {
        userId,
        favorites: Array.isArray(raw.favorites) ? (raw.favorites as SyncPayload['favorites']) : [],
        readingProgress: Array.isArray(raw.readingProgress)
          ? (raw.readingProgress as SyncPayload['readingProgress'])
          : [],
        customPlans: Array.isArray(raw.customPlans)
          ? (raw.customPlans as SyncPayload['customPlans'])
          : undefined,
        quizScores: Array.isArray(raw.quizScores)
          ? (raw.quizScores as SyncPayload['quizScores'])
          : undefined,
        preferences: raw.preferences as SyncPreferences | undefined,
      };
    }

    const result = await deps.apiClient.syncCloudProgress(payload);
    await applyCloudState(result.cloudState, deps);
    deps.onSyncedAt?.(result.syncedAt);
    return true;
  };

  const drainResult = await deps.queue.drain(processItem);
  if (drainResult.succeeded > 0 && drainResult.remaining === 0) {
    await deps.favoritesRepo.clearDeletedFavorites();
    await deps.readingPlanRepo.clearDeletedCustomPlans();
  }
  return drainResult;
}
