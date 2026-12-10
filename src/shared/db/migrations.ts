import { CANONICAL_BOOKS } from '../constants/books';
import { ISqliteDb } from './types';

export interface Migration {
  version: number;
  name: string;
  up: (db: ISqliteDb) => Promise<void>;
}

export const KNOWN_TRANSLATIONS = [
  { id: 'ACF11', name: 'Almeida Corrigida Fiel (2011)', language: 'pt-BR' },
  { id: 'ARA', name: 'Almeida Revista e Atualizada (1993)', language: 'pt-BR' },
  { id: 'ARC09', name: 'Almeida Revista e Corrigida (2009)', language: 'pt-BR' },
  { id: 'TB10', name: 'Tradução Brasileira (2010)', language: 'pt-BR' },
  { id: 'KJV', name: 'King James Version', language: 'en' },
];

export const migrations: Migration[] = [
  {
    version: 1,
    name: 'initial_schema_and_fts5',
    up: async (db: ISqliteDb) => {
      // 1. Translations table
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS translations (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          language TEXT NOT NULL,
          is_downloaded INTEGER NOT NULL DEFAULT 0,
          downloaded_at TEXT
        );
      `);

      // 2. Books table
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS books (
          id INTEGER PRIMARY KEY,
          name TEXT NOT NULL,
          abbrev TEXT NOT NULL,
          testament TEXT NOT NULL,
          chapters_count INTEGER NOT NULL,
          order_index INTEGER NOT NULL
        );
      `);

      // 3. Verses table
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS verses (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          translation_id TEXT NOT NULL,
          book_id INTEGER NOT NULL,
          chapter INTEGER NOT NULL,
          verse INTEGER NOT NULL,
          text TEXT NOT NULL,
          UNIQUE(translation_id, book_id, chapter, verse),
          FOREIGN KEY (translation_id) REFERENCES translations(id),
          FOREIGN KEY (book_id) REFERENCES books(id)
        );
      `);

      // Index for instant chapter query
      await db.execAsync(`
        CREATE INDEX IF NOT EXISTS idx_verses_lookup 
        ON verses(translation_id, book_id, chapter);
      `);

      // 4. FTS5 Virtual Table for full-text search (with fallback for environments without FTS5 like web wa-sqlite)
      try {
        await db.execAsync(`
          CREATE VIRTUAL TABLE IF NOT EXISTS verses_fts USING fts5(
            text,
            content='verses',
            content_rowid='id'
          );

          CREATE TRIGGER IF NOT EXISTS verses_ai AFTER INSERT ON verses BEGIN
            INSERT INTO verses_fts(rowid, text) VALUES (new.id, new.text);
          END;

          CREATE TRIGGER IF NOT EXISTS verses_ad AFTER DELETE ON verses BEGIN
            INSERT INTO verses_fts(verses_fts, rowid, text) VALUES('delete', old.id, old.text);
          END;

          CREATE TRIGGER IF NOT EXISTS verses_au AFTER UPDATE ON verses BEGIN
            INSERT INTO verses_fts(verses_fts, rowid, text) VALUES('delete', old.id, old.text);
            INSERT INTO verses_fts(rowid, text) VALUES (new.id, new.text);
          END;
        `);
      } catch (ftsError) {
        console.warn(
          '[migrations] FTS5 not supported in this SQLite environment (e.g. web wa-sqlite without FTS extension). Falling back to index/LIKE search.',
          ftsError
        );
      }

      // Supplementary search index for non-FTS environments
      await db.execAsync(`
        CREATE INDEX IF NOT EXISTS idx_verses_text_fallback 
        ON verses(translation_id, text);
      `);

      // 5. Favorites and highlights table
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS favorites (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          translation_id TEXT NOT NULL,
          book_id INTEGER NOT NULL,
          chapter INTEGER NOT NULL,
          verse INTEGER NOT NULL,
          highlight_color TEXT,
          note TEXT,
          created_at TEXT DEFAULT (datetime('now')),
          UNIQUE(translation_id, book_id, chapter, verse)
        );
      `);

      // 6. Reading Plans and Progress (MVP 3)
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS reading_plans (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          description TEXT,
          total_days INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS reading_progress (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          plan_id TEXT NOT NULL,
          day_number INTEGER NOT NULL,
          passage_reference TEXT NOT NULL,
          completed_at TEXT,
          is_completed INTEGER NOT NULL DEFAULT 0,
          FOREIGN KEY (plan_id) REFERENCES reading_plans(id)
        );

        CREATE INDEX IF NOT EXISTS idx_reading_progress_plan
        ON reading_progress(plan_id, day_number);

        CREATE INDEX IF NOT EXISTS idx_favorites_lookup
        ON favorites(translation_id, book_id, chapter);
      `);

      // 7. Quiz Progress (MVP 4)
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS quiz_progress (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          category TEXT NOT NULL,
          score INTEGER NOT NULL,
          total_questions INTEGER NOT NULL,
          played_at TEXT DEFAULT (datetime('now'))
        );
      `);

      // 8. Seed translations
      for (const t of KNOWN_TRANSLATIONS) {
        await db.runAsync(
          `INSERT OR IGNORE INTO translations (id, name, language, is_downloaded) VALUES (?, ?, ?, 0);`,
          t.id,
          t.name,
          t.language
        );
      }

      // 9. Seed canonical books
      for (const b of CANONICAL_BOOKS) {
        await db.runAsync(
          `INSERT OR REPLACE INTO books (id, name, abbrev, testament, chapters_count, order_index)
           VALUES (?, ?, ?, ?, ?, ?);`,
          b.id,
          b.name,
          b.abbrev,
          b.testament,
          b.chaptersCount,
          b.orderIndex
        );
      }
    },
  },
  {
    version: 2,
    name: 'app_settings_table',
    up: async (db: ISqliteDb) => {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS app_settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at TEXT DEFAULT (datetime('now'))
        );
      `);
    },
  },
  {
    version: 3,
    name: 'local_semantic_themes',
    up: async (db: ISqliteDb) => {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS semantic_themes (
          id TEXT PRIMARY KEY,
          theme TEXT NOT NULL,
          keywords TEXT NOT NULL,
          book_id INTEGER NOT NULL,
          book_name TEXT NOT NULL,
          chapter INTEGER NOT NULL,
          verse INTEGER NOT NULL,
          text TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_semantic_theme_name ON semantic_themes(theme);
        CREATE INDEX IF NOT EXISTS idx_semantic_keywords ON semantic_themes(keywords);
      `);

      const localThemes = [
        {
          id: 'sem_1',
          theme: 'ansiedade',
          keywords: 'ansiedade preocupação inquietação medo aflição futuro cuidado paz descanso oração petição',
          bookId: 50,
          bookName: 'Filipenses',
          chapter: 4,
          verse: 6,
          text: 'Não estejais inquietos por coisa alguma; antes as vossas petições sejam em tudo conhecidas diante de Deus pela oração e súplica, com ação de graças.',
        },
        {
          id: 'sem_2',
          theme: 'ansiedade',
          keywords: 'cansaço fardo descanso alívio paz fardos pesados jugo suave',
          bookId: 40,
          bookName: 'Mateus',
          chapter: 11,
          verse: 28,
          text: 'Vinde a mim, todos os que estais cansados e oprimidos, e eu vos aliviarei.',
        },
        {
          id: 'sem_3',
          theme: 'esperança',
          keywords: 'esperança renovo futuro desânimo asas águias força esperar socorro',
          bookId: 23,
          bookName: 'Isaías',
          chapter: 40,
          verse: 31,
          text: 'Mas os que esperam no Senhor renovarão as forças, subirão com asas como águias; correrão, e não se cansarão; caminharão, e não se fatigarão.',
        },
        {
          id: 'sem_4',
          theme: 'fé',
          keywords: 'fé certeza convicção crer fidelidade invisível fundamento promessa',
          bookId: 58,
          bookName: 'Hebreus',
          chapter: 11,
          verse: 1,
          text: 'Ora, a fé é o firme fundamento das coisas que se esperam, e a prova das coisas que se não veem.',
        },
        {
          id: 'sem_5',
          theme: 'perdão',
          keywords: 'perdão mágoa ofensa reconciliação misericórdia perdoar graça benignidade',
          bookId: 49,
          bookName: 'Efésios',
          chapter: 4,
          verse: 32,
          text: 'Antes sede uns para com os outros benignos, misericordiosos, perdoando-vos uns aos outros, como também Deus vos perdoou em Cristo.',
        },
        {
          id: 'sem_6',
          theme: 'amor',
          keywords: 'amor ágape compaixão paciência bondade sacrifício supremo benevolência caridade',
          bookId: 46,
          bookName: '1 Coríntios',
          chapter: 13,
          verse: 4,
          text: 'O amor é sofredor, é benigno; o amor não é invejoso; o amor não trata com leviandade, não se ensoberbece.',
        },
        {
          id: 'sem_7',
          theme: 'provisão',
          keywords: 'provisão pastor falta sustento cuidado vale sombra mesa cálice águas tranqüilas',
          bookId: 19,
          bookName: 'Salmos',
          chapter: 23,
          verse: 1,
          text: 'O Senhor é o meu pastor, nada me faltará.',
        },
        {
          id: 'sem_8',
          theme: 'propósito',
          keywords: 'propósito vontade planos futuro esperança soberania desígnio',
          bookId: 24,
          bookName: 'Jeremias',
          chapter: 29,
          verse: 11,
          text: 'Porque eu bem sei os pensamentos que tenho a vosso respeito, diz o Senhor; pensamentos de paz, e não de mal, para vos dar o fim que esperais.',
        },
        {
          id: 'sem_9',
          theme: 'paz',
          keywords: 'paz serenidade tranquilidade coração medo consolo',
          bookId: 43,
          bookName: 'João',
          chapter: 14,
          verse: 27,
          text: 'Deixo-vos a paz, a minha paz vos dou; não vo-la dou como o mundo a dá. Não se turbe o vosso coração, nem se atemorize.',
        },
        {
          id: 'sem_10',
          theme: 'sabedoria',
          keywords: 'sabedoria entendimento discernimento conselho caminho direção veredas',
          bookId: 20,
          bookName: 'Provérbios',
          chapter: 3,
          verse: 5,
          text: 'Confia no Senhor de todo o teu coração, e não te estribes no teu próprio entendimento.',
        },
        {
          id: 'sem_11',
          theme: 'gratidão',
          keywords: 'gratidão render graças louvor ações de graça coração alegre bênçãos',
          bookId: 52,
          bookName: '1 Tessalonicenses',
          chapter: 5,
          verse: 18,
          text: 'Em tudo dai graças, porque esta é a vontade de Deus em Cristo Jesus para convosco.',
        },
        {
          id: 'sem_12',
          theme: 'consolo',
          keywords: 'consolo tristeza choro lágrimas luto alívio refúgio abrigo fortaleza socorro',
          bookId: 19,
          bookName: 'Salmos',
          chapter: 46,
          verse: 1,
          text: 'Deus é o nosso refúgio e fortaleza, socorro bem presente na angústia.',
        },
      ];

      for (const t of localThemes) {
        await db.runAsync(
          `INSERT OR IGNORE INTO semantic_themes (id, theme, keywords, book_id, book_name, chapter, verse, text)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
          t.id,
          t.theme,
          t.keywords,
          t.bookId,
          t.bookName,
          t.chapter,
          t.verse,
          t.text
        );
      }
    },
  },
  {
    version: 4,
    name: 'sync_tombstones_and_offline_queue',
    up: async (db: ISqliteDb) => {
      try {
        await db.execAsync(`ALTER TABLE favorites ADD COLUMN updated_at TEXT;`);
      } catch {
        // Column may already exist on freshly created or previously migrated databases
      }

      await db.execAsync(`
        UPDATE favorites
        SET updated_at = COALESCE(created_at, datetime('now'))
        WHERE updated_at IS NULL;

        CREATE TABLE IF NOT EXISTS sync_deleted_favorites (
          translation_id TEXT NOT NULL,
          book_id INTEGER NOT NULL,
          chapter INTEGER NOT NULL,
          verse INTEGER NOT NULL,
          deleted_at TEXT NOT NULL,
          PRIMARY KEY (translation_id, book_id, chapter, verse)
        );

        CREATE TABLE IF NOT EXISTS offline_queue (
          id TEXT PRIMARY KEY,
          type TEXT NOT NULL,
          payload TEXT NOT NULL,
          enqueued_at INTEGER NOT NULL,
          retry_count INTEGER NOT NULL DEFAULT 0,
          max_retries INTEGER NOT NULL DEFAULT 3
        );
      `);
    },
  },
  {
    version: 5,
    name: 'favorite_tags_plan_tombstones_and_reading_history',
    up: async (db: ISqliteDb) => {
      try {
        await db.execAsync(`ALTER TABLE favorites ADD COLUMN tags TEXT;`);
      } catch {
        // Column may already exist
      }

      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS sync_deleted_plans (
          plan_id TEXT PRIMARY KEY,
          deleted_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS reading_history (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          book_id INTEGER NOT NULL,
          chapter INTEGER NOT NULL,
          read_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_reading_history_date ON reading_history(read_at);
      `);
    },
  },
  {
    version: 6,
    name: 'quiz_progress_correct_answers',
    up: async (db: ISqliteDb) => {
      try {
        await db.execAsync(`ALTER TABLE quiz_progress ADD COLUMN correct_answers INTEGER;`);
      } catch {
        // Column may already exist on freshly created or previously migrated databases
      }
    },
  },
];

export async function runMigrations(db: ISqliteDb): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS schema_version (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);

  const currentVersionResult = await db.getFirstAsync<{ version: number }>(
    `SELECT MAX(version) as version FROM schema_version;`
  );
  const currentVersion = currentVersionResult?.version ?? 0;

  for (const migration of migrations) {
    if (migration.version > currentVersion) {
      await migration.up(db);
      await db.runAsync(
        `INSERT INTO schema_version (version, applied_at) VALUES (?, datetime('now'));`,
        migration.version
      );
    }
  }
}
