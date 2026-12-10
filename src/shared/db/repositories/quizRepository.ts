import { ISqliteDb } from '../types';

export interface DbQuizResult {
  id: number;
  category: string;
  score: number;
  total_questions: number;
  correct_answers?: number | null;
  played_at: string;
}

export interface QuizStats {
  totalGames: number;
  highestScore: number;
  averagePercent: number;
}

export interface IQuizRepository {
  saveResult(
    category: string,
    score: number,
    totalQuestions: number,
    correctAnswers?: number
  ): Promise<number>;
  getHistory(): Promise<DbQuizResult[]>;
  getAllResults(): Promise<DbQuizResult[]>;
  applyCloudQuizResult(
    category: string,
    score: number,
    totalQuestions: number,
    playedAt: string
  ): Promise<void>;
  getStats(): Promise<QuizStats>;
  clearHistory(): Promise<void>;
}

export class QuizRepository implements IQuizRepository {
  constructor(private db: ISqliteDb) {}

  async saveResult(
    category: string,
    score: number,
    totalQuestions: number,
    correctAnswers?: number
  ): Promise<number> {
    const res = await this.db.runAsync(
      `INSERT INTO quiz_progress (category, score, total_questions, correct_answers) VALUES (?, ?, ?, ?);`,
      category,
      score,
      totalQuestions,
      correctAnswers ?? null
    );
    return res.lastInsertRowId;
  }

  async getHistory(): Promise<DbQuizResult[]> {
    return this.db.getAllAsync<DbQuizResult>(
      `SELECT id, category, score, total_questions, correct_answers, played_at
       FROM quiz_progress 
       ORDER BY id DESC 
       LIMIT 20;`
    );
  }

  async getAllResults(): Promise<DbQuizResult[]> {
    return this.db.getAllAsync<DbQuizResult>(
      `SELECT id, category, score, total_questions, correct_answers, played_at
       FROM quiz_progress 
       ORDER BY id ASC;`
    );
  }

  async applyCloudQuizResult(
    category: string,
    score: number,
    totalQuestions: number,
    playedAt: string
  ): Promise<void> {
    const existing = await this.db.getFirstAsync<{ id: number }>(
      `SELECT id FROM quiz_progress
       WHERE category = ? AND score = ? AND total_questions = ? AND played_at = ?;`,
      category,
      score,
      totalQuestions,
      playedAt
    );

    if (!existing) {
      await this.db.runAsync(
        `INSERT INTO quiz_progress (category, score, total_questions, played_at)
         VALUES (?, ?, ?, ?);`,
        category,
        score,
        totalQuestions,
        playedAt
      );
    }
  }

  async getStats(): Promise<QuizStats> {
    const totalRow = await this.db.getFirstAsync<{ count: number }>(
      `SELECT COUNT(*) as count FROM quiz_progress;`
    );
    const totalGames = totalRow?.count ?? 0;

    if (totalGames === 0) {
      return { totalGames: 0, highestScore: 0, averagePercent: 0 };
    }

    const highRow = await this.db.getFirstAsync<{ maxScore: number }>(
      `SELECT MAX(score) as maxScore FROM quiz_progress;`
    );
    const highestScore = highRow?.maxScore ?? 0;

    const allGames = await this.getAllResults();
    const sumPercent = allGames.reduce((acc, g) => {
      if (g.total_questions <= 0) return acc;
      if (g.correct_answers != null) {
        return acc + Math.min(100, Math.max(0, (g.correct_answers / g.total_questions) * 100));
      }
      const inferredCorrect = Math.min(g.score, g.total_questions);
      return acc + Math.max(0, (inferredCorrect / g.total_questions) * 100);
    }, 0);
    const averagePercent = allGames.length > 0 ? Math.round(sumPercent / allGames.length) : 0;

    return {
      totalGames,
      highestScore,
      averagePercent,
    };
  }

  async clearHistory(): Promise<void> {
    await this.db.runAsync(`DELETE FROM quiz_progress;`);
  }
}
