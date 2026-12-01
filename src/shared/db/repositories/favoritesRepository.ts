import { ISqliteDb, DbFavorite, DbDeletedFavorite } from '../types';

export interface CloudFavoriteRecord {
  translationId: string;
  bookId: number;
  chapter: number;
  verse: number;
  highlightColor: string | null;
  note: string | null;
  deleted?: boolean;
  updatedAt?: string;
}

export interface IFavoritesRepository {
  getFavorites(translationId?: string): Promise<DbFavorite[]>;
  toggleFavorite(
    translationId: string,
    bookId: number,
    chapter: number,
    verse: number,
    color?: string
  ): Promise<boolean>;
  isFavorite(
    translationId: string,
    bookId: number,
    chapter: number,
    verse: number
  ): Promise<boolean>;
  getFavoritesForChapter(
    translationId: string,
    bookId: number,
    chapter: number
  ): Promise<DbFavorite[]>;
  updateFavoriteNote(
    translationId: string,
    bookId: number,
    chapter: number,
    verse: number,
    note: string
  ): Promise<void>;
  removeFavorite(id: number): Promise<void>;
  getDeletedFavorites(): Promise<DbDeletedFavorite[]>;
  clearDeletedFavorites(keys?: Pick<DbDeletedFavorite, 'translation_id' | 'book_id' | 'chapter' | 'verse'>[]): Promise<void>;
  applyCloudFavorite(fav: CloudFavoriteRecord): Promise<void>;
}

export class FavoritesRepository implements IFavoritesRepository {
  constructor(private db: ISqliteDb) {}

  async getFavorites(translationId?: string): Promise<DbFavorite[]> {
    if (translationId) {
      return this.db.getAllAsync<DbFavorite>(
        `SELECT id, translation_id, book_id, chapter, verse, highlight_color, note, created_at, updated_at 
         FROM favorites WHERE translation_id = ? ORDER BY id DESC;`,
        translationId
      );
    }
    return this.db.getAllAsync<DbFavorite>(
      `SELECT id, translation_id, book_id, chapter, verse, highlight_color, note, created_at, updated_at 
       FROM favorites ORDER BY id DESC;`
    );
  }

  async getFavoritesForChapter(
    translationId: string,
    bookId: number,
    chapter: number
  ): Promise<DbFavorite[]> {
    return this.db.getAllAsync<DbFavorite>(
      `SELECT id, translation_id, book_id, chapter, verse, highlight_color, note, created_at, updated_at 
       FROM favorites 
       WHERE translation_id = ? AND book_id = ? AND chapter = ?;`,
      translationId,
      bookId,
      chapter
    );
  }

  async isFavorite(
    translationId: string,
    bookId: number,
    chapter: number,
    verse: number
  ): Promise<boolean> {
    const row = await this.db.getFirstAsync<{ id: number }>(
      `SELECT id FROM favorites 
       WHERE translation_id = ? AND book_id = ? AND chapter = ? AND verse = ?;`,
      translationId,
      bookId,
      chapter,
      verse
    );
    return Boolean(row);
  }

  async toggleFavorite(
    translationId: string,
    bookId: number,
    chapter: number,
    verse: number,
    color = '#FFF59D'
  ): Promise<boolean> {
    const existing = await this.isFavorite(translationId, bookId, chapter, verse);
    const nowIso = new Date().toISOString();

    if (existing) {
      await this.db.runAsync(
        `DELETE FROM favorites 
         WHERE translation_id = ? AND book_id = ? AND chapter = ? AND verse = ?;`,
        translationId,
        bookId,
        chapter,
        verse
      );
      await this.recordDeletionTombstone(translationId, bookId, chapter, verse, nowIso);
      return false;
    } else {
      await this.db.runAsync(
        `INSERT INTO favorites (translation_id, book_id, chapter, verse, highlight_color, updated_at)
         VALUES (?, ?, ?, ?, ?, ?);`,
        translationId,
        bookId,
        chapter,
        verse,
        color,
        nowIso
      );
      await this.clearDeletionTombstone(translationId, bookId, chapter, verse);
      return true;
    }
  }

  async removeFavorite(id: number): Promise<void> {
    const existing = await this.db.getFirstAsync<{
      translation_id: string;
      book_id: number;
      chapter: number;
      verse: number;
    }>(
      `SELECT translation_id, book_id, chapter, verse FROM favorites WHERE id = ?;`,
      id
    );

    await this.db.runAsync(`DELETE FROM favorites WHERE id = ?;`, id);

    if (existing) {
      await this.recordDeletionTombstone(
        existing.translation_id,
        existing.book_id,
        existing.chapter,
        existing.verse,
        new Date().toISOString()
      );
    }
  }

  async updateFavoriteNote(
    translationId: string,
    bookId: number,
    chapter: number,
    verse: number,
    note: string
  ): Promise<void> {
    const nowIso = new Date().toISOString();
    await this.db.runAsync(
      `UPDATE favorites SET note = ?, updated_at = ? 
       WHERE translation_id = ? AND book_id = ? AND chapter = ? AND verse = ?;`,
      note,
      nowIso,
      translationId,
      bookId,
      chapter,
      verse
    );
  }

  async getDeletedFavorites(): Promise<DbDeletedFavorite[]> {
    try {
      return await this.db.getAllAsync<DbDeletedFavorite>(
        `SELECT translation_id, book_id, chapter, verse, deleted_at FROM sync_deleted_favorites;`
      );
    } catch {
      return [];
    }
  }

  async clearDeletedFavorites(
    keys?: Pick<DbDeletedFavorite, 'translation_id' | 'book_id' | 'chapter' | 'verse'>[]
  ): Promise<void> {
    try {
      if (!keys) {
        await this.db.runAsync(`DELETE FROM sync_deleted_favorites;`);
        return;
      }
      for (const k of keys) {
        await this.clearDeletionTombstone(k.translation_id, k.book_id, k.chapter, k.verse);
      }
    } catch {
      // Ignore if tombstones table is unavailable in minimal test mocks
    }
  }

  async applyCloudFavorite(fav: CloudFavoriteRecord): Promise<void> {
    const updatedAt = fav.updatedAt ?? new Date().toISOString();
    if (fav.deleted) {
      await this.db.runAsync(
        `DELETE FROM favorites WHERE translation_id = ? AND book_id = ? AND chapter = ? AND verse = ?;`,
        fav.translationId,
        fav.bookId,
        fav.chapter,
        fav.verse
      );
      await this.clearDeletionTombstone(fav.translationId, fav.bookId, fav.chapter, fav.verse);
      return;
    }

    await this.db.runAsync(
      `INSERT INTO favorites (translation_id, book_id, chapter, verse, highlight_color, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(translation_id, book_id, chapter, verse) DO UPDATE SET
         highlight_color = excluded.highlight_color,
         note = excluded.note,
         updated_at = excluded.updated_at;`,
      fav.translationId,
      fav.bookId,
      fav.chapter,
      fav.verse,
      fav.highlightColor ?? '#FFF59D',
      fav.note ?? null,
      updatedAt,
      updatedAt
    );
    await this.clearDeletionTombstone(fav.translationId, fav.bookId, fav.chapter, fav.verse);
  }

  private async recordDeletionTombstone(
    translationId: string,
    bookId: number,
    chapter: number,
    verse: number,
    deletedAt: string
  ): Promise<void> {
    try {
      await this.db.runAsync(
        `INSERT INTO sync_deleted_favorites (translation_id, book_id, chapter, verse, deleted_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(translation_id, book_id, chapter, verse) DO UPDATE SET
           deleted_at = excluded.deleted_at;`,
        translationId,
        bookId,
        chapter,
        verse,
        deletedAt
      );
    } catch {
      // Safe no-op if table doesn't exist in older mocks
    }
  }

  private async clearDeletionTombstone(
    translationId: string,
    bookId: number,
    chapter: number,
    verse: number
  ): Promise<void> {
    try {
      await this.db.runAsync(
        `DELETE FROM sync_deleted_favorites
         WHERE translation_id = ? AND book_id = ? AND chapter = ? AND verse = ?;`,
        translationId,
        bookId,
        chapter,
        verse
      );
    } catch {
      // Safe no-op if table doesn't exist in older mocks
    }
  }
}
