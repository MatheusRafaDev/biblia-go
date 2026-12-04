import { ISqliteDb, DbDeletedPlan } from '../types';
import { DEFAULT_PLANS } from '@/src/features/plan/data/defaultPlans';

export interface DbReadingPlan {
  id: string;
  title: string;
  description: string;
  total_days: number;
}

export interface DbReadingDay {
  id: number;
  plan_id: string;
  day_number: number;
  passage_reference: string;
  completed_at: string | null;
  is_completed: number;
}

export interface PlanProgressSummary {
  planId: string;
  totalDays: number;
  completedDays: number;
  percent: number;
  streak: number;
}

export interface CreateCustomPlanInput {
  id: string;
  title: string;
  description: string;
  totalDays: number;
  readings: { day: number; passage: string }[];
}

export interface IReadingPlanRepository {
  ensurePlansSeeded(): Promise<void>;
  getPlans(): Promise<DbReadingPlan[]>;
  getDayReadings(planId: string): Promise<DbReadingDay[]>;
  getAllProgress(): Promise<DbReadingDay[]>;
  getPlanProgress(planId: string): Promise<PlanProgressSummary>;
  toggleDayCompleted(planId: string, dayNumber: number): Promise<boolean>;
  applyCloudProgress(
    planId: string,
    dayNumber: number,
    isCompleted: boolean,
    updatedAt?: string
  ): Promise<void>;
  createCustomPlan(plan: CreateCustomPlanInput): Promise<void>;
  deleteCustomPlan(planId: string): Promise<void>;
  applyCloudCustomPlanDeletion(planId: string): Promise<void>;
  getDeletedCustomPlans(): Promise<DbDeletedPlan[]>;
  clearDeletedCustomPlans(): Promise<void>;
}

/**
 * Computes the current consecutive streak of completed days from the highest completed day_number downward.
 */
export function calculateConsecutiveStreak(completedDayNumbers: number[]): number {
  if (completedDayNumbers.length === 0) return 0;

  const uniqueDescending = Array.from(new Set(completedDayNumbers)).sort((a, b) => b - a);
  let streak = 1;

  for (let i = 1; i < uniqueDescending.length; i++) {
    if (uniqueDescending[i] === uniqueDescending[i - 1] - 1) {
      streak++;
    } else {
      break;
    }
  }

  return streak;
}

export class ReadingPlanRepository implements IReadingPlanRepository {
  private seeded = false;
  private seedingPromise: Promise<void> | null = null;

  constructor(private db: ISqliteDb) {}

  async ensurePlansSeeded(): Promise<void> {
    if (this.seeded) return;
    if (this.seedingPromise) return this.seedingPromise;

    this.seedingPromise = (async () => {
      for (const plan of DEFAULT_PLANS) {
        // 1. Insert plan
        await this.db.runAsync(
          `INSERT OR IGNORE INTO reading_plans (id, title, description, total_days) VALUES (?, ?, ?, ?);`,
          plan.id,
          plan.title,
          plan.description,
          plan.totalDays
        );

        // Check if days already exist
        const existing = await this.db.getFirstAsync<{ count: number }>(
          `SELECT COUNT(*) as count FROM reading_progress WHERE plan_id = ?;`,
          plan.id
        );

        if (!existing || existing.count === 0) {
          await this.db.withTransactionAsync(async () => {
            for (const r of plan.readings) {
              await this.db.runAsync(
                `INSERT INTO reading_progress (plan_id, day_number, passage_reference, is_completed)
                 VALUES (?, ?, ?, 0);`,
                plan.id,
                r.day,
                r.passage
              );
            }
          });
        }
      }
      this.seeded = true;
    })().finally(() => {
      this.seedingPromise = null;
    });

    return this.seedingPromise;
  }

  async getPlans(): Promise<DbReadingPlan[]> {
    await this.ensurePlansSeeded();
    return this.db.getAllAsync<DbReadingPlan>(
      `SELECT id, title, description, total_days FROM reading_plans ORDER BY total_days ASC;`
    );
  }

  async getDayReadings(planId: string): Promise<DbReadingDay[]> {
    await this.ensurePlansSeeded();
    return this.db.getAllAsync<DbReadingDay>(
      `SELECT id, plan_id, day_number, passage_reference, completed_at, is_completed 
       FROM reading_progress 
       WHERE plan_id = ? 
       ORDER BY day_number ASC;`,
      planId
    );
  }

  async getAllProgress(): Promise<DbReadingDay[]> {
    await this.ensurePlansSeeded();
    return this.db.getAllAsync<DbReadingDay>(
      `SELECT id, plan_id, day_number, passage_reference, completed_at, is_completed 
       FROM reading_progress 
       ORDER BY plan_id ASC, day_number ASC;`
    );
  }

  async getPlanProgress(planId: string): Promise<PlanProgressSummary> {
    await this.ensurePlansSeeded();
    const plan = await this.db.getFirstAsync<DbReadingPlan>(
      `SELECT id, title, description, total_days FROM reading_plans WHERE id = ?;`,
      planId
    );

    const totalDays = plan?.total_days ?? 90;

    const completedRow = await this.db.getFirstAsync<{ count: number }>(
      `SELECT COUNT(*) as count FROM reading_progress WHERE plan_id = ? AND is_completed = 1;`,
      planId
    );
    const completedDays = completedRow?.count ?? 0;
    const percent = Math.round((completedDays / totalDays) * 100);

    // Calculate consecutive streak from completed days
    const completedDaysList = await this.db.getAllAsync<{ day_number: number; completed_at: string }>(
      `SELECT day_number, completed_at FROM reading_progress 
       WHERE plan_id = ? AND is_completed = 1 
       ORDER BY day_number DESC;`,
      planId
    );

    const streak = calculateConsecutiveStreak(completedDaysList.map((d) => d.day_number));

    return {
      planId,
      totalDays,
      completedDays,
      percent,
      streak,
    };
  }

  async toggleDayCompleted(planId: string, dayNumber: number): Promise<boolean> {
    await this.ensurePlansSeeded();
    const row = await this.db.getFirstAsync<{ is_completed: number }>(
      `SELECT is_completed FROM reading_progress WHERE plan_id = ? AND day_number = ?;`,
      planId,
      dayNumber
    );

    const nextState = row?.is_completed === 1 ? 0 : 1;
    const completedAt = nextState === 1 ? new Date().toISOString() : null;

    await this.db.runAsync(
      `UPDATE reading_progress 
       SET is_completed = ?, completed_at = ? 
       WHERE plan_id = ? AND day_number = ?;`,
      nextState,
      completedAt,
      planId,
      dayNumber
    );

    return nextState === 1;
  }

  async applyCloudProgress(
    planId: string,
    dayNumber: number,
    isCompleted: boolean,
    updatedAt?: string
  ): Promise<void> {
    await this.ensurePlansSeeded();
    const completedAt = isCompleted ? (updatedAt ?? new Date().toISOString()) : null;
    await this.db.runAsync(
      `UPDATE reading_progress
       SET is_completed = ?, completed_at = ?
       WHERE plan_id = ? AND day_number = ?;`,
      isCompleted ? 1 : 0,
      completedAt,
      planId,
      dayNumber
    );
  }

  async createCustomPlan(plan: CreateCustomPlanInput): Promise<void> {
    await this.ensurePlansSeeded();
    await this.db.runAsync(
      `INSERT OR REPLACE INTO reading_plans (id, title, description, total_days) VALUES (?, ?, ?, ?);`,
      plan.id,
      plan.title,
      plan.description,
      plan.totalDays
    );

    await this.db.withTransactionAsync(async () => {
      await this.db.runAsync(`DELETE FROM reading_progress WHERE plan_id = ?;`, plan.id);
      for (const r of plan.readings) {
        await this.db.runAsync(
          `INSERT INTO reading_progress (plan_id, day_number, passage_reference, is_completed)
           VALUES (?, ?, ?, 0);`,
          plan.id,
          r.day,
          r.passage
        );
      }
    });

    try {
      await this.db.runAsync(`DELETE FROM sync_deleted_plans WHERE plan_id = ?;`, plan.id);
    } catch {
      // Ignore if table unavailable
    }
  }

  async deleteCustomPlan(planId: string): Promise<void> {
    await this.ensurePlansSeeded();
    const deletedAt = new Date().toISOString();
    await this.db.withTransactionAsync(async () => {
      await this.db.runAsync(`DELETE FROM reading_progress WHERE plan_id = ?;`, planId);
      await this.db.runAsync(`DELETE FROM reading_plans WHERE id = ?;`, planId);
      try {
        await this.db.runAsync(
          `INSERT INTO sync_deleted_plans (plan_id, deleted_at) VALUES (?, ?)
           ON CONFLICT(plan_id) DO UPDATE SET deleted_at = excluded.deleted_at;`,
          planId,
          deletedAt
        );
      } catch {
        // Ignore if table unavailable in minimal test mocks
      }
    });
  }

  async applyCloudCustomPlanDeletion(planId: string): Promise<void> {
    await this.ensurePlansSeeded();
    await this.db.withTransactionAsync(async () => {
      await this.db.runAsync(`DELETE FROM reading_progress WHERE plan_id = ?;`, planId);
      await this.db.runAsync(`DELETE FROM reading_plans WHERE id = ?;`, planId);
      try {
        await this.db.runAsync(`DELETE FROM sync_deleted_plans WHERE plan_id = ?;`, planId);
      } catch {
        // Ignore if table unavailable
      }
    });
  }

  async getDeletedCustomPlans(): Promise<DbDeletedPlan[]> {
    try {
      return await this.db.getAllAsync<DbDeletedPlan>(
        `SELECT plan_id, deleted_at FROM sync_deleted_plans;`
      );
    } catch {
      return [];
    }
  }

  async clearDeletedCustomPlans(): Promise<void> {
    try {
      await this.db.runAsync(`DELETE FROM sync_deleted_plans;`);
    } catch {
      // Ignore if table unavailable
    }
  }
}
