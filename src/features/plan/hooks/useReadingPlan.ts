import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useReadingPlanRepository } from '@/src/shared/db/client';
import { useAuthStore } from '@/src/shared/stores/useAuthStore';
import { offlineQueue } from '@/src/shared/api/offlineQueue';
import type { CreateCustomPlanInput } from '@/src/shared/db/repositories/readingPlanRepository';

export function useReadingPlans() {
  const repo = useReadingPlanRepository();
  return useQuery({
    queryKey: ['reading-plans'],
    queryFn: () => repo.getPlans(),
  });
}

export function useReadingPlanProgress(planId: string) {
  const repo = useReadingPlanRepository();
  return useQuery({
    queryKey: ['reading-plan-progress', planId],
    queryFn: () => repo.getPlanProgress(planId),
  });
}

export function usePlanDayReadings(planId: string) {
  const repo = useReadingPlanRepository();
  return useQuery({
    queryKey: ['plan-day-readings', planId],
    queryFn: () => repo.getDayReadings(planId),
  });
}

export function useToggleDayCompleted(planId: string) {
  const repo = useReadingPlanRepository();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (dayNumber: number) => {
      const isCompleted = await repo.toggleDayCompleted(planId, dayNumber);
      if (useAuthStore.getState().isAuthenticated) {
        offlineQueue.enqueue('SYNC_PUSH', {
          readingProgress: [
            {
              planId,
              dayNumber,
              isCompleted,
              updatedAt: new Date().toISOString(),
            },
          ],
        });
      }
      return isCompleted;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plan-day-readings', planId] });
      queryClient.invalidateQueries({ queryKey: ['reading-plan-progress', planId] });
    },
  });
}

export function useCreateCustomPlan() {
  const repo = useReadingPlanRepository();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (plan: CreateCustomPlanInput) => {
      await repo.createCustomPlan(plan);
      if (useAuthStore.getState().isAuthenticated) {
        offlineQueue.enqueue('SYNC_PUSH', {
          customPlans: [
            {
              id: plan.id,
              title: plan.title,
              description: plan.description,
              totalDays: plan.totalDays,
              readings: plan.readings,
              updatedAt: new Date().toISOString(),
            },
          ],
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reading-plans'] });
    },
  });
}

export function useDeleteCustomPlan() {
  const repo = useReadingPlanRepository();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (planId: string) => {
      await repo.deleteCustomPlan(planId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reading-plans'] });
      queryClient.invalidateQueries({ queryKey: ['reading-plan-progress'] });
      queryClient.invalidateQueries({ queryKey: ['plan-day-readings'] });
    },
  });
}

