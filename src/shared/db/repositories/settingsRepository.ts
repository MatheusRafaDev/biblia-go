import { ISqliteDb } from '../types';

export interface ISettingsRepository {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  getNumber(key: string, fallback?: number): Promise<number | null>;
  setNumber(key: string, value: number): Promise<void>;
  getObject<T>(key: string): Promise<T | null>;
  setObject<T>(key: string, value: T): Promise<void>;
  getAll(): Promise<Record<string, string>>;
  delete(key: string): Promise<void>;
}

export class SettingsRepository implements ISettingsRepository {
  constructor(private db: ISqliteDb) {}

  async get(key: string): Promise<string | null> {
    const row = await this.db.getFirstAsync<{ value: string }>(
      `SELECT value FROM app_settings WHERE key = ?;`,
      key
    );
    return row?.value ?? null;
  }

  async set(key: string, value: string): Promise<void> {
    await this.db.runAsync(
      `INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now');`,
      key,
      value
    );
  }

  async getNumber(key: string, fallback?: number): Promise<number | null> {
    const val = await this.get(key);
    if (val === null) return fallback ?? null;
    const num = Number(val);
    return Number.isNaN(num) ? (fallback ?? null) : num;
  }

  async setNumber(key: string, value: number): Promise<void> {
    await this.set(key, String(value));
  }

  async getObject<T>(key: string): Promise<T | null> {
    const val = await this.get(key);
    if (!val) return null;
    try {
      return JSON.parse(val) as T;
    } catch {
      return null;
    }
  }

  async setObject<T>(key: string, value: T): Promise<void> {
    await this.set(key, JSON.stringify(value));
  }

  async getAll(): Promise<Record<string, string>> {
    const rows = await this.db.getAllAsync<{ key: string; value: string }>(
      `SELECT key, value FROM app_settings;`
    );
    const result: Record<string, string> = {};
    for (const r of rows) {
      result[r.key] = r.value;
    }
    return result;
  }

  async delete(key: string): Promise<void> {
    await this.db.runAsync(`DELETE FROM app_settings WHERE key = ?;`, key);
  }
}
