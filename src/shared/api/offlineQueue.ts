import type { ISqliteDb } from '../db/types';

export interface QueuedRequest {
  id: string;
  type: 'SYNC_PUSH' | 'NOTE_SYNC' | 'FAVORITE_SYNC';
  payload: unknown;
  enqueuedAt: number;
  retryCount: number;
  maxRetries?: number;
}

export interface DrainResult {
  succeeded: number;
  failed: number;
  remaining: number;
}

export interface IOfflineQueueStorage {
  loadAll(): Promise<QueuedRequest[]>;
  saveAll(items: readonly QueuedRequest[]): Promise<void>;
}

export class SqliteOfflineQueueStorage implements IOfflineQueueStorage {
  constructor(private db: ISqliteDb) {}

  async loadAll(): Promise<QueuedRequest[]> {
    try {
      const rows = await this.db.getAllAsync<{
        id: string;
        type: QueuedRequest['type'];
        payload: string;
        enqueued_at: number;
        retry_count: number;
        max_retries: number;
      }>(
        `SELECT id, type, payload, enqueued_at, retry_count, max_retries
         FROM offline_queue
         ORDER BY enqueued_at ASC;`
      );

      return rows.map((row) => {
        let parsedPayload: unknown = null;
        try {
          parsedPayload = JSON.parse(row.payload);
        } catch {
          parsedPayload = row.payload;
        }
        return {
          id: row.id,
          type: row.type,
          payload: parsedPayload,
          enqueuedAt: row.enqueued_at,
          retryCount: row.retry_count,
          maxRetries: row.max_retries,
        };
      });
    } catch {
      return [];
    }
  }

  async saveAll(items: readonly QueuedRequest[]): Promise<void> {
    try {
      await this.db.withTransactionAsync(async () => {
        await this.db.runAsync(`DELETE FROM offline_queue;`);
        for (const item of items) {
          await this.db.runAsync(
            `INSERT INTO offline_queue (id, type, payload, enqueued_at, retry_count, max_retries)
             VALUES (?, ?, ?, ?, ?, ?);`,
            item.id,
            item.type,
            JSON.stringify(item.payload ?? null),
            item.enqueuedAt,
            item.retryCount,
            item.maxRetries ?? 3
          );
        }
      });
    } catch {
      // Ignore persistence errors if table is unavailable
    }
  }
}

type QueueListener = (length: number) => void;

export class OfflineRequestQueue {
  private queue: QueuedRequest[] = [];
  private isProcessing = false;
  private storage: IOfflineQueueStorage | null = null;
  private listeners = new Set<QueueListener>();
  private persistChain: Promise<void> = Promise.resolve();

  public attachStorage(storage: IOfflineQueueStorage | null): void {
    this.storage = storage;
  }

  public async flushPersistence(): Promise<void> {
    await this.persistChain;
  }

  public async hydrate(): Promise<void> {
    if (!this.storage) return;
    await this.persistChain;
    const loaded = await this.storage.loadAll();
    this.queue = loaded;
    this.notifyListeners();
  }

  public subscribe(listener: QueueListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners(): void {
    const len = this.queue.length;
    for (const listener of this.listeners) {
      listener(len);
    }
  }

  private persist(): void {
    const storage = this.storage;
    if (!storage) return;
    const snapshot = this.queue.map((item) => ({ ...item }));
    this.persistChain = this.persistChain
      .then(() => storage.saveAll(snapshot))
      .catch(() => {
        // Ignore persistence errors to keep queue operational in memory
      });
  }

  public enqueue(
    type: QueuedRequest['type'],
    payload: unknown,
    maxRetries = 3
  ): QueuedRequest {
    const item: QueuedRequest = {
      id: `req_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      type,
      payload,
      enqueuedAt: Date.now(),
      retryCount: 0,
      maxRetries,
    };
    this.queue.push(item);
    this.persist();
    this.notifyListeners();
    return item;
  }

  public getQueue(): readonly QueuedRequest[] {
    return [...this.queue];
  }

  public get length(): number {
    return this.queue.length;
  }

  public clear(): void {
    this.queue = [];
    this.persist();
    this.notifyListeners();
  }

  public async drain(
    handler: (item: QueuedRequest) => Promise<boolean>
  ): Promise<DrainResult> {
    if (this.isProcessing) {
      return { succeeded: 0, failed: 0, remaining: this.queue.length };
    }

    this.isProcessing = true;
    let succeeded = 0;
    let failed = 0;
    const nextQueue: QueuedRequest[] = [];

    try {
      for (const item of this.queue) {
        try {
          const success = await handler(item);
          if (success) {
            succeeded++;
          } else {
            item.retryCount++;
            if (item.retryCount < (item.maxRetries ?? 3)) {
              nextQueue.push(item);
            } else {
              failed++; // Abandoned after reaching max retries
            }
          }
        } catch {
          item.retryCount++;
          if (item.retryCount < (item.maxRetries ?? 3)) {
            nextQueue.push(item);
          } else {
            failed++;
          }
        }
      }

      this.queue = nextQueue;
      if (this.storage) {
        this.persist();
        await this.persistChain;
      }
      this.notifyListeners();
    } finally {
      this.isProcessing = false;
    }

    return {
      succeeded,
      failed,
      remaining: this.queue.length,
    };
  }
}

export const offlineQueue = new OfflineRequestQueue();
