import { describe, it, expect, beforeEach } from 'vitest';
import { OfflineRequestQueue, SqliteOfflineQueueStorage } from '../../src/shared/api/offlineQueue';
import { MockSqliteDb } from '../helpers/mockSqliteDb';

describe('OfflineRequestQueue', () => {
  let queue: OfflineRequestQueue;

  beforeEach(() => {
    queue = new OfflineRequestQueue();
  });

  it('enqueues items and reports accurate length', () => {
    expect(queue.length).toBe(0);

    const item = queue.enqueue('SYNC_PUSH', { version: 1 });
    expect(queue.length).toBe(1);
    expect(item.type).toBe('SYNC_PUSH');
    expect(item.retryCount).toBe(0);
  });

  it('successfully drains queue when handler resolves true', async () => {
    queue.enqueue('SYNC_PUSH', { id: 1 });
    queue.enqueue('NOTE_SYNC', { id: 2 });

    const processed: string[] = [];
    const result = await queue.drain(async (item) => {
      processed.push(item.id);
      return true;
    });

    expect(result.succeeded).toBe(2);
    expect(result.failed).toBe(0);
    expect(result.remaining).toBe(0);
    expect(queue.length).toBe(0);
    expect(processed.length).toBe(2);
  });

  it('retries items that fail until maxRetries is reached', async () => {
    queue.enqueue('SYNC_PUSH', { fail: true }, 2);

    // Attempt 1: fails, kept in queue with retryCount=1
    const result1 = await queue.drain(async () => false);
    expect(result1.succeeded).toBe(0);
    expect(result1.failed).toBe(0);
    expect(result1.remaining).toBe(1);
    expect(queue.length).toBe(1);

    // Attempt 2: fails, exceeds maxRetries (2), discarded
    const result2 = await queue.drain(async () => false);
    expect(result2.succeeded).toBe(0);
    expect(result2.failed).toBe(1);
    expect(result2.remaining).toBe(0);
    expect(queue.length).toBe(0);
  });

  it('can be cleared manually', () => {
    queue.enqueue('SYNC_PUSH', {});
    queue.enqueue('NOTE_SYNC', {});
    expect(queue.length).toBe(2);

    queue.clear();
    expect(queue.length).toBe(0);
  });

  it('persists queued items in SQLite storage and hydrates them across restarts', async () => {
    const db = new MockSqliteDb();
    const storage = new SqliteOfflineQueueStorage(db);

    const queueA = new OfflineRequestQueue();
    queueA.attachStorage(storage);
    queueA.enqueue('FAVORITE_SYNC', { bookId: 19, chapter: 23, verse: 1 });
    queueA.enqueue('NOTE_SYNC', { bookId: 43, chapter: 3, verse: 16, note: 'Graça' });
    await queueA.flushPersistence();

    // Simulate app restart with a fresh queue instance
    const queueB = new OfflineRequestQueue();
    queueB.attachStorage(storage);
    await queueB.hydrate();

    expect(queueB.length).toBe(2);
    expect(queueB.getQueue()[0].type).toBe('FAVORITE_SYNC');
    expect(queueB.getQueue()[1].type).toBe('NOTE_SYNC');

    await queueB.drain(async () => true);

    const queueC = new OfflineRequestQueue();
    queueC.attachStorage(storage);
    await queueC.hydrate();
    expect(queueC.length).toBe(0);
  });
});
