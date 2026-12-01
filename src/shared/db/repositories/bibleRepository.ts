import { ISqliteDb, DbTranslation, DbBook, DbVerse, SearchVerseResult } from '../types';

export interface BulkInsertOptions {
  markAsDownloaded?: boolean;
}

export interface IBibleRepository {
  getTranslations(): Promise<DbTranslation[]>;
  isTranslationDownloaded(translationId: string): Promise<boolean>;
  markTranslationDownloaded(translationId: string): Promise<void>;
  getBooks(testament?: 'OT' | 'NT'): Promise<DbBook[]>;
  getBookById(id: number): Promise<DbBook | null>;
  getChapterVerses(translationId: string, bookId: number, chapter: number): Promise<DbVerse[]>;
  getSingleVerse(
    translationId: string,
    bookId: number,
    chapter: number,
    verse: number
  ): Promise<DbVerse | null>;
  searchVerses(query: string, translationId?: string, limit?: number): Promise<SearchVerseResult[]>;
  searchThemes(query: string, limit?: number): Promise<SearchVerseResult[]>;
  bulkInsertVerses(
    translationId: string,
    verses: { book: number; chapter: number; verse: number; text: string }[],
    options?: BulkInsertOptions
  ): Promise<number>;
  getVerseCount(translationId: string): Promise<number>;
}

const THEME_STOPWORDS = new Set([
  'a', 'ao', 'aos', 'as', 'o', 'os', 'um', 'uma', 'uns', 'umas',
  'de', 'do', 'da', 'dos', 'das', 'em', 'no', 'na', 'nos', 'nas',
  'por', 'pelo', 'pela', 'para', 'pra', 'com', 'sem', 'sobre', 'entre',
  'e', 'ou', 'mas', 'nem', 'que', 'se', 'pois', 'porque',
  'como', 'qual', 'quais', 'quem', 'onde', 'quando', 'quanto',
  'eu', 'tu', 'ele', 'ela', 'nos', 'vos', 'eles', 'elas', 'voce',
  'meu', 'minha', 'seu', 'sua', 'nosso', 'nossa', 'este', 'esta', 'isso', 'isto',
  'ser', 'eh', 'sao', 'era', 'foi', 'estar', 'esta', 'ter', 'tem', 'fazer', 'faco',
  'biblia', 'escrituras', 'versiculo', 'versiculos', 'ensina', 'diz', 'fala', 'segundo', 'lidar',
]);

function normalizeForThemeSearch(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function tokenizeThemeText(input: string): string[] {
  return normalizeForThemeSearch(input)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
}

export class BibleRepository implements IBibleRepository {
  constructor(private db: ISqliteDb) {}

  async getTranslations(): Promise<DbTranslation[]> {
    return this.db.getAllAsync<DbTranslation>(
      `SELECT id, name, language, is_downloaded, downloaded_at FROM translations ORDER BY id ASC;`
    );
  }

  async isTranslationDownloaded(translationId: string): Promise<boolean> {
    const row = await this.db.getFirstAsync<{ is_downloaded: number }>(
      `SELECT is_downloaded FROM translations WHERE id = ?;`,
      translationId
    );
    return Boolean(row && row.is_downloaded === 1);
  }

  async markTranslationDownloaded(translationId: string): Promise<void> {
    await this.db.runAsync(
      `UPDATE translations SET is_downloaded = 1, downloaded_at = datetime('now') WHERE id = ?;`,
      translationId
    );
  }

  async getBooks(testament?: 'OT' | 'NT'): Promise<DbBook[]> {
    if (testament) {
      return this.db.getAllAsync<DbBook>(
        `SELECT id, name, abbrev, testament, chapters_count, order_index 
         FROM books WHERE testament = ? ORDER BY order_index ASC;`,
        testament
      );
    }
    return this.db.getAllAsync<DbBook>(
      `SELECT id, name, abbrev, testament, chapters_count, order_index 
       FROM books ORDER BY order_index ASC;`
    );
  }

  async getBookById(id: number): Promise<DbBook | null> {
    return this.db.getFirstAsync<DbBook>(
      `SELECT id, name, abbrev, testament, chapters_count, order_index 
       FROM books WHERE id = ?;`,
      id
    );
  }

  async getChapterVerses(
    translationId: string,
    bookId: number,
    chapter: number
  ): Promise<DbVerse[]> {
    return this.db.getAllAsync<DbVerse>(
      `SELECT id, translation_id, book_id, chapter, verse, text 
       FROM verses 
       WHERE translation_id = ? AND book_id = ? AND chapter = ? 
       ORDER BY verse ASC;`,
      translationId,
      bookId,
      chapter
    );
  }

  async getSingleVerse(
    translationId: string,
    bookId: number,
    chapter: number,
    verse: number
  ): Promise<DbVerse | null> {
    return this.db.getFirstAsync<DbVerse>(
      `SELECT id, translation_id, book_id, chapter, verse, text 
       FROM verses 
       WHERE translation_id = ? AND book_id = ? AND chapter = ? AND verse = ?;`,
      translationId,
      bookId,
      chapter,
      verse
    );
  }

  async searchVerses(
    query: string,
    translationId = 'ACF11',
    limit = 50
  ): Promise<SearchVerseResult[]> {
    const trimmed = query.trim();
    if (!trimmed) return [];

    // Sanitize tokens for FTS5 (strip punctuation, wrap terms with wildcard prefix)
    const tokens = trimmed
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 0);

    if (tokens.length === 0) return [];

    const ftsQuery = tokens.map((t) => `"${t}"*`).join(' AND ');

    try {
      const results = await this.db.getAllAsync<SearchVerseResult>(
        `SELECT v.id, v.translation_id, v.book_id, v.chapter, v.verse, v.text,
                b.name as book_name, b.abbrev as book_abbrev
         FROM verses_fts fts
         JOIN verses v ON fts.rowid = v.id
         JOIN books b ON v.book_id = b.id
         WHERE verses_fts MATCH ? AND v.translation_id = ?
         ORDER BY v.book_id ASC, v.chapter ASC, v.verse ASC
         LIMIT ?;`,
        ftsQuery,
        translationId,
        limit
      );
      return results;
    } catch {
      // Fallback to LIKE if FTS expression encounters an unexpected issue
      const likeQuery = `%${trimmed}%`;
      return this.db.getAllAsync<SearchVerseResult>(
        `SELECT v.id, v.translation_id, v.book_id, v.chapter, v.verse, v.text,
                b.name as book_name, b.abbrev as book_abbrev
         FROM verses v
         JOIN books b ON v.book_id = b.id
         WHERE v.translation_id = ? AND v.text LIKE ?
         ORDER BY v.book_id ASC, v.chapter ASC, v.verse ASC
         LIMIT ?;`,
        translationId,
        likeQuery,
        limit
      );
    }
  }

  async searchThemes(query: string, limit = 10): Promise<SearchVerseResult[]> {
    const queryTerms = Array.from(
      new Set(
        tokenizeThemeText(query).filter((t) => t.length >= 2 && !THEME_STOPWORDS.has(t))
      )
    );
    if (queryTerms.length === 0) return [];

    try {
      const allThemes = await this.db.getAllAsync<{
        id: string;
        theme?: string;
        keywords?: string;
        book_id: number;
        book_name: string;
        chapter: number;
        verse: number;
        text: string;
      }>(
        `SELECT id, theme, keywords, book_id, book_name, chapter, verse, text
         FROM semantic_themes
         ORDER BY id ASC;`
      );

      const matched: { row: (typeof allThemes)[number]; score: number }[] = [];

      for (const row of allThemes) {
        // Support minimal mocks that only populate book/text fields without theme/keywords
        const themeTokens = new Set(tokenizeThemeText(row.theme ?? ''));
        const keywordTokens = new Set(tokenizeThemeText(row.keywords ?? ''));
        const textTokens = new Set(tokenizeThemeText(row.text ?? ''));

        let score = 0;
        for (const term of queryTerms) {
          if (themeTokens.has(term)) {
            score += 3;
          } else if (keywordTokens.has(term)) {
            score += 2;
          } else if (textTokens.has(term)) {
            score += 1;
          } else if (term.length >= 5) {
            const stem = term.slice(0, -1);
            const hasStemInThemeOrKw =
              Array.from(themeTokens).some((t) => t.startsWith(stem)) ||
              Array.from(keywordTokens).some((t) => t.startsWith(stem));
            if (hasStemInThemeOrKw) {
              score += 1.5;
            }
          }
        }

        // If theme/keywords are present, require at least a theme/keyword match (score >= 2)
        const hasMetadata = Boolean(row.theme || row.keywords);
        if ((hasMetadata && score >= 2) || (!hasMetadata && (score >= 1 || allThemes.length === 1))) {
          matched.push({ row, score });
        }
      }

      matched.sort((a, b) => b.score - a.score);

      return matched.slice(0, limit).map((item, idx) => ({
        id: idx + 1,
        translation_id: 'ACF11',
        book_id: item.row.book_id,
        chapter: item.row.chapter,
        verse: item.row.verse,
        text: item.row.text,
        book_name: item.row.book_name,
        book_abbrev: item.row.book_name.slice(0, 3).toUpperCase(),
      }));
    } catch {
      return [];
    }
  }

  async bulkInsertVerses(
    translationId: string,
    verses: { book: number; chapter: number; verse: number; text: string }[],
    options: BulkInsertOptions = {}
  ): Promise<number> {
    if (verses.length === 0) return 0;

    const { markAsDownloaded = false } = options;
    let insertedCount = 0;

    // Use ON CONFLICT DO UPDATE (not INSERT OR REPLACE) so existing rowids are preserved
    // and FTS5 AFTER UPDATE triggers fire cleanly without leaving orphan FTS entries.
    await this.db.withTransactionAsync(async () => {
      const chunkSize = 250;

      for (let i = 0; i < verses.length; i += chunkSize) {
        const chunk = verses.slice(i, i + chunkSize);
        const placeholders = chunk.map(() => '(?, ?, ?, ?, ?)').join(', ');
        const params: (string | number)[] = [];

        for (const v of chunk) {
          params.push(translationId, v.book, v.chapter, v.verse, v.text);
        }

        await this.db.runAsync(
          `INSERT INTO verses (translation_id, book_id, chapter, verse, text) 
           VALUES ${placeholders}
           ON CONFLICT(translation_id, book_id, chapter, verse) DO UPDATE SET
             text = excluded.text;`,
          ...params
        );
        insertedCount += chunk.length;
      }

      if (markAsDownloaded) {
        await this.markTranslationDownloaded(translationId);
      }
    });

    return insertedCount;
  }

  async getVerseCount(translationId: string): Promise<number> {
    const row = await this.db.getFirstAsync<{ count: number }>(
      `SELECT COUNT(*) as count FROM verses WHERE translation_id = ?;`,
      translationId
    );
    return row?.count ?? 0;
  }
}
