import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useQuizRepository } from '@/src/shared/db/client';
import { useAuthStore } from '@/src/shared/stores/useAuthStore';
import { offlineQueue } from '@/src/shared/api/offlineQueue';

export function useQuizHistory() {
  const repo = useQuizRepository();
  return useQuery({
    queryKey: ['quiz-history'],
    queryFn: () => repo.getHistory(),
  });
}

export function useQuizStats() {
  const repo = useQuizRepository();
  return useQuery({
    queryKey: ['quiz-stats'],
    queryFn: () => repo.getStats(),
  });
}

export function useSaveQuizResult() {
  const repo = useQuizRepository();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      category,
      score,
      totalQuestions,
    }: {
      category: string;
      score: number;
      totalQuestions: number;
    }) => {
      const id = await repo.saveResult(category, score, totalQuestions);
      if (useAuthStore.getState().isAuthenticated) {
        offlineQueue.enqueue('SYNC_PUSH', {
          quizScores: [
            {
              category,
              score,
              totalQuestions,
              playedAt: new Date().toISOString(),
            },
          ],
        });
      }
      return id;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quiz-history'] });
      queryClient.invalidateQueries({ queryKey: ['quiz-stats'] });
    },
  });
}

