import { DatabaseSync } from 'node:sqlite';

export interface ServerMigration {
  version: number;
  name: string;
  up: (db: DatabaseSync) => void;
}

const SEED_THEMES = [
  {
    id: 'sem_1',
    theme: 'ansiedade',
    keywords: 'ansiedade preocupacao inquietacao medo aflicao futuro cuidado paz descanso oracao peticao',
    bookId: 50,
    bookName: 'Filipenses',
    chapter: 4,
    verse: 6,
    text: 'Não estejais inquietos por coisa alguma; antes as vossas petições sejam em tudo conhecidas diante de Deus pela oração e súplica, com ação de graças.',
  },
  {
    id: 'sem_2',
    theme: 'ansiedade',
    keywords: 'cansaco fardo descanso alivio paz fardos pesados oprimido jugo suave',
    bookId: 40,
    bookName: 'Mateus',
    chapter: 11,
    verse: 28,
    text: 'Vinde a mim, todos os que estais cansados e oprimidos, e eu vos aliviarei.',
  },
  {
    id: 'sem_3',
    theme: 'esperança',
    keywords: 'esperanca futuro desanimo renovo asas aguias forca esperar socorro',
    bookId: 23,
    bookName: 'Isaías',
    chapter: 40,
    verse: 31,
    text: 'Mas os que esperam no Senhor renovarão as forças, subirão com asas como águias; correrão, e não se cansarão; caminharão, e não se fatigarão.',
  },
  {
    id: 'sem_4',
    theme: 'fé',
    keywords: 'fe certeza conviccao crer fidelidade invisivel fundamento promessa',
    bookId: 58,
    bookName: 'Hebreus',
    chapter: 11,
    verse: 1,
    text: 'Ora, a fé é o firme fundamento das coisas que se esperam, e a prova das coisas que se não veem.',
  },
  {
    id: 'sem_5',
    theme: 'perdão',
    keywords: 'perdao magoa ofensa reconciliacao misericordia perdoar graca benignidade',
    bookId: 49,
    bookName: 'Efésios',
    chapter: 4,
    verse: 32,
    text: 'Antes sede uns para com os outros benignos, misericordiosos, perdoando-vos uns aos outros, como também Deus vos perdoou em Cristo.',
  },
  {
    id: 'sem_6',
    theme: 'amor',
    keywords: 'amor agape compaixao paciencia bondade sacrificio supremo caridade',
    bookId: 46,
    bookName: '1 Coríntios',
    chapter: 13,
    verse: 4,
    text: 'O amor é sofredor, é benigno; o amor não é invejoso; o amor não trata com leviandade, não se ensoberbece.',
  },
  {
    id: 'sem_7',
    theme: 'provisão',
    keywords: 'provisao providencia pastor falta sustento cuidado vale sombra mesa uncao',
    bookId: 19,
    bookName: 'Salmos',
    chapter: 23,
    verse: 1,
    text: 'O Senhor é o meu pastor, nada me faltará.',
  },
  {
    id: 'sem_8',
    theme: 'propósito',
    keywords: 'proposito vontade planos plano futuro esperanca soberania designio',
    bookId: 24,
    bookName: 'Jeremias',
    chapter: 29,
    verse: 11,
    text: 'Porque eu bem sei os pensamentos que tenho a vosso respeito, diz o Senhor; pensamentos de paz, e não de mal, para vos dar o fim que esperais.',
  },
  {
    id: 'sem_9',
    theme: 'paz',
    keywords: 'paz serenidade tranquilidade coracao medo consolo calma',
    bookId: 43,
    bookName: 'João',
    chapter: 14,
    verse: 27,
    text: 'Deixo-vos a paz, a minha paz vos dou; não vo-la dou como o mundo a dá. Não se turbe o vosso coração, nem se atemorize.',
  },
  {
    id: 'sem_10',
    theme: 'sabedoria',
    keywords: 'sabedoria entendimento discernimento conselho caminho direcao veredas confiar',
    bookId: 20,
    bookName: 'Provérbios',
    chapter: 3,
    verse: 5,
    text: 'Confia no Senhor de todo o teu coração, e não te estribes no teu próprio entendimento.',
  },
  {
    id: 'sem_11',
    theme: 'gratidão',
    keywords: 'gratidao agradecer gracas louvor alegria bencaos',
    bookId: 52,
    bookName: '1 Tessalonicenses',
    chapter: 5,
    verse: 18,
    text: 'Em tudo dai graças, porque esta é a vontade de Deus em Cristo Jesus para convosco.',
  },
  {
    id: 'sem_12',
    theme: 'consolo',
    keywords: 'consolo tristeza choro lagrimas luto alivio refugio abrigo fortaleza socorro angustia',
    bookId: 19,
    bookName: 'Salmos',
    chapter: 46,
    verse: 1,
    text: 'Deus é o nosso refúgio e fortaleza, socorro bem presente na angústia.',
  },
];

// Core biblical verses indexed with SQLite FTS5 on the server for full-text search & RAG context
const SERVER_FTS_VERSES = [
  { bookId: 1, bookName: 'Gênesis', chapter: 1, verse: 1, text: 'No princípio criou Deus os céus e a terra.' },
  { bookId: 1, bookName: 'Gênesis', chapter: 1, verse: 27, text: 'E criou Deus o homem à sua imagem; à imagem de Deus o criou; homem e mulher os criou.' },
  { bookId: 6, bookName: 'Josué', chapter: 1, verse: 9, text: 'Não to mandei eu? Esforça-te, e tem bom ânimo; não temas, nem te espantes; porque o Senhor teu Deus é contigo, por onde quer que andares.' },
  { bookId: 19, bookName: 'Salmos', chapter: 23, verse: 1, text: 'O Senhor é o meu pastor, nada me faltará.' },
  { bookId: 19, bookName: 'Salmos', chapter: 23, verse: 4, text: 'Ainda que eu andasse pelo vale da sombra da morte, não temeria mal algum, porque tu estás comigo; a tua vara e o teu cajado me consolam.' },
  { bookId: 19, bookName: 'Salmos', chapter: 46, verse: 1, text: 'Deus é o nosso refúgio e fortaleza, socorro bem presente na angústia.' },
  { bookId: 19, bookName: 'Salmos', chapter: 91, verse: 1, text: 'Aquele que habita no esconderijo do Altíssimo, à sombra do Onipotente descansará.' },
  { bookId: 19, bookName: 'Salmos', chapter: 119, verse: 105, text: 'Lâmpada para os meus pés é tua palavra, e luz para o meu caminho.' },
  { bookId: 19, bookName: 'Salmos', chapter: 121, verse: 1, text: 'Levantarei os meus olhos para os montes, de onde vem o meu socorro.' },
  { bookId: 20, bookName: 'Provérbios', chapter: 3, verse: 5, text: 'Confia no Senhor de todo o teu coração, e não te estribes no teu próprio entendimento.' },
  { bookId: 20, bookName: 'Provérbios', chapter: 3, verse: 6, text: 'Reconhece-o em todos os teus caminhos, e ele endireitará as tuas veredas.' },
  { bookId: 23, bookName: 'Isaías', chapter: 40, verse: 31, text: 'Mas os que esperam no Senhor renovarão as forças, subirão com asas como águias; correrão, e não se cansarão; caminharão, e não se fatigarão.' },
  { bookId: 23, bookName: 'Isaías', chapter: 41, verse: 10, text: 'Não temas, porque eu sou contigo; não te assombres, porque eu sou teu Deus; eu te fortaleço, e te ajudo, e te sustento com a destra da minha justiça.' },
  { bookId: 24, bookName: 'Jeremias', chapter: 29, verse: 11, text: 'Porque eu bem sei os pensamentos que tenho a vosso respeito, diz o Senhor; pensamentos de paz, e não de mal, para vos dar o fim que esperais.' },
  { bookId: 40, bookName: 'Mateus', chapter: 5, verse: 9, text: 'Bem-aventurados os pacificadores, porque eles serão chamados filhos de Deus.' },
  { bookId: 40, bookName: 'Mateus', chapter: 6, verse: 33, text: 'Mas, buscai primeiro o reino de Deus, e a sua justiça, e todas estas coisas vos serão acrescentadas.' },
  { bookId: 40, bookName: 'Mateus', chapter: 11, verse: 28, text: 'Vinde a mim, todos os que estais cansados e oprimidos, e eu vos aliviarei.' },
  { bookId: 43, bookName: 'João', chapter: 3, verse: 16, text: 'Porque Deus amou o mundo de tal maneira que deu o seu Filho unigênito, para que todo aquele que nele crê não pereça, mas tenha a vida eterna.' },
  { bookId: 43, bookName: 'João', chapter: 14, verse: 6, text: 'Disse-lhe Jesus: Eu sou o caminho, e a verdade e a vida; ninguém vem ao Pai, senão por mim.' },
  { bookId: 43, bookName: 'João', chapter: 14, verse: 27, text: 'Deixo-vos a paz, a minha paz vos dou; não vo-la dou como o mundo a dá. Não se turbe o vosso coração, nem se atemorize.' },
  { bookId: 45, bookName: 'Romanos', chapter: 8, verse: 28, text: 'E sabemos que todas as coisas contribuem juntamente para o bem daqueles que amam a Deus, daqueles que são chamados segundo o seu propósito.' },
  { bookId: 45, bookName: 'Romanos', chapter: 12, verse: 2, text: 'E não sede conformados com este mundo, mas sede transformados pela renovação do vosso entendimento.' },
  { bookId: 46, bookName: '1 Coríntios', chapter: 13, verse: 4, text: 'O amor é sofredor, é benigno; o amor não é invejoso; o amor não trata com leviandade, não se ensoberbece.' },
  { bookId: 49, bookName: 'Efésios', chapter: 2, verse: 8, text: 'Porque pela graça sois salvos, por meio da fé; e isto não vem de vós, é dom de Deus.' },
  { bookId: 49, bookName: 'Efésios', chapter: 4, verse: 32, text: 'Antes sede uns para com os outros benignos, misericordiosos, perdoando-vos uns aos outros, como também Deus vos perdoou em Cristo.' },
  { bookId: 50, bookName: 'Filipenses', chapter: 4, verse: 6, text: 'Não estejais inquietos por coisa alguma; antes as vossas petições sejam em tudo conhecidas diante de Deus pela oração e súplica, com ação de graças.' },
  { bookId: 50, bookName: 'Filipenses', chapter: 4, verse: 13, text: 'Posso todas as coisas em Cristo que me fortalece.' },
  { bookId: 52, bookName: '1 Tessalonicenses', chapter: 5, verse: 18, text: 'Em tudo dai graças, porque esta é a vontade de Deus em Cristo Jesus para convosco.' },
  { bookId: 58, bookName: 'Hebreus', chapter: 11, verse: 1, text: 'Ora, a fé é o firme fundamento das coisas que se esperam, e a prova das coisas que se não veem.' },
  { bookId: 59, bookName: 'Tiago', chapter: 1, verse: 5, text: 'E, se algum de vós tem falta de sabedoria, peça-a a Deus, que a todos dá liberalmente, e o não lança em rosto, e ser-lhe-á dada.' },
  { bookId: 62, bookName: '1 João', chapter: 4, verse: 8, text: 'Aquele que não ama não conhece a Deus; porque Deus é amor.' },
];

export const serverMigrations: ServerMigration[] = [
  {
    version: 1,
    name: 'initial_core_schema',
    up: (db) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          email TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          created_at TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS user_favorites (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          translation_id TEXT NOT NULL,
          book_id INTEGER NOT NULL,
          chapter INTEGER NOT NULL,
          verse INTEGER NOT NULL,
          highlight_color TEXT,
          note TEXT,
          deleted INTEGER NOT NULL DEFAULT 0,
          updated_at TEXT DEFAULT (datetime('now')),
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          UNIQUE(user_id, translation_id, book_id, chapter, verse)
        );

        CREATE TABLE IF NOT EXISTS user_reading_progress (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          plan_id TEXT NOT NULL,
          day_number INTEGER NOT NULL,
          is_completed INTEGER NOT NULL DEFAULT 0,
          updated_at TEXT DEFAULT (datetime('now')),
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          UNIQUE(user_id, plan_id, day_number)
        );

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

        CREATE INDEX IF NOT EXISTS idx_fav_user_id ON user_favorites(user_id);
        CREATE INDEX IF NOT EXISTS idx_fav_updated ON user_favorites(updated_at);
        CREATE INDEX IF NOT EXISTS idx_progress_user_id ON user_reading_progress(user_id);
        CREATE INDEX IF NOT EXISTS idx_semantic_theme ON semantic_themes(theme);
      `);
    },
  },
  {
    version: 2,
    name: 'tombstones_and_aligned_themes',
    up: (db) => {
      const favColumns = db.prepare('PRAGMA table_info(user_favorites)').all() as Array<{ name: string }>;
      if (!favColumns.some((col) => col.name === 'deleted')) {
        db.exec('ALTER TABLE user_favorites ADD COLUMN deleted INTEGER NOT NULL DEFAULT 0;');
      }

      const insertTheme = db.prepare(`
        INSERT OR IGNORE INTO semantic_themes (id, theme, keywords, book_id, book_name, chapter, verse, text)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const t of SEED_THEMES) {
        insertTheme.run(t.id, t.theme, t.keywords, t.bookId, t.bookName, t.chapter, t.verse, t.text);
      }
    },
  },
  {
    version: 3,
    name: 'custom_plans_quiz_sync_and_server_fts5',
    up: (db) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS user_custom_plans (
          id TEXT NOT NULL,
          user_id TEXT NOT NULL,
          title TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          total_days INTEGER NOT NULL,
          readings_json TEXT NOT NULL DEFAULT '[]',
          updated_at TEXT DEFAULT (datetime('now')),
          PRIMARY KEY (user_id, id),
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS user_quiz_progress (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          category TEXT NOT NULL,
          score INTEGER NOT NULL,
          total_questions INTEGER NOT NULL,
          played_at TEXT NOT NULL,
          updated_at TEXT DEFAULT (datetime('now')),
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          UNIQUE(user_id, category, score, total_questions, played_at)
        );

        CREATE INDEX IF NOT EXISTS idx_custom_plans_user ON user_custom_plans(user_id);
        CREATE INDEX IF NOT EXISTS idx_quiz_progress_user ON user_quiz_progress(user_id);

        CREATE TABLE IF NOT EXISTS bible_verses (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          book_id INTEGER NOT NULL,
          book_name TEXT NOT NULL,
          chapter INTEGER NOT NULL,
          verse INTEGER NOT NULL,
          text TEXT NOT NULL,
          UNIQUE(book_id, chapter, verse)
        );

        CREATE VIRTUAL TABLE IF NOT EXISTS bible_verses_fts USING fts5(
          book_name,
          text,
          content='bible_verses',
          content_rowid='id',
          tokenize='unicode61 remove_diacritics 2'
        );

        CREATE TRIGGER IF NOT EXISTS bible_verses_ai AFTER INSERT ON bible_verses BEGIN
          INSERT INTO bible_verses_fts(rowid, book_name, text) VALUES (new.id, new.book_name, new.text);
        END;

        CREATE TRIGGER IF NOT EXISTS bible_verses_ad AFTER DELETE ON bible_verses BEGIN
          INSERT INTO bible_verses_fts(bible_verses_fts, rowid, book_name, text)
          VALUES ('delete', old.id, old.book_name, old.text);
        END;

        CREATE TRIGGER IF NOT EXISTS bible_verses_au AFTER UPDATE ON bible_verses BEGIN
          INSERT INTO bible_verses_fts(bible_verses_fts, rowid, book_name, text)
          VALUES ('delete', old.id, old.book_name, old.text);
          INSERT INTO bible_verses_fts(rowid, book_name, text) VALUES (new.id, new.book_name, new.text);
        END;
      `);

      const upsertVerse = db.prepare(`
        INSERT INTO bible_verses (book_id, book_name, chapter, verse, text)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(book_id, chapter, verse) DO UPDATE SET
          book_name = excluded.book_name,
          text = excluded.text
      `);

      for (const v of SERVER_FTS_VERSES) {
        upsertVerse.run(v.bookId, v.bookName, v.chapter, v.verse, v.text);
      }
    },
  },
  {
    version: 4,
    name: 'token_revocation_reset_preferences_tags_and_translations_cache',
    up: (db) => {
      const userCols = db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
      if (!userCols.some((c) => c.name === 'token_version')) {
        db.exec('ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 1;');
      }

      const favCols = db.prepare('PRAGMA table_info(user_favorites)').all() as Array<{ name: string }>;
      if (!favCols.some((c) => c.name === 'tags')) {
        db.exec('ALTER TABLE user_favorites ADD COLUMN tags TEXT;');
      }

      const planCols = db.prepare('PRAGMA table_info(user_custom_plans)').all() as Array<{ name: string }>;
      if (!planCols.some((c) => c.name === 'deleted')) {
        db.exec('ALTER TABLE user_custom_plans ADD COLUMN deleted INTEGER NOT NULL DEFAULT 0;');
      }

      db.exec(`
        CREATE TABLE IF NOT EXISTS password_reset_tokens (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          token_hash TEXT NOT NULL UNIQUE,
          expires_at TEXT NOT NULL,
          used_at TEXT,
          created_at TEXT DEFAULT (datetime('now')),
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_reset_tokens_user ON password_reset_tokens(user_id);

        CREATE TABLE IF NOT EXISTS user_preferences (
          user_id TEXT PRIMARY KEY,
          theme_mode TEXT,
          translation_id TEXT,
          font_size INTEGER,
          line_height_multiplier REAL,
          last_book_id INTEGER,
          last_chapter INTEGER,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS translations_cache (
          translation_id TEXT PRIMARY KEY,
          etag TEXT NOT NULL,
          content_json TEXT NOT NULL,
          verse_count INTEGER NOT NULL,
          updated_at TEXT NOT NULL
        );
      `);
    },
  },
];

export function runServerMigrations(db: DatabaseSync): number {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_version (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const row = db.prepare('SELECT MAX(version) as version FROM schema_version').get() as
    | { version: number | null }
    | undefined;
  let currentVersion = row?.version ?? 0;

  for (const migration of serverMigrations) {
    if (migration.version > currentVersion) {
      db.exec('BEGIN TRANSACTION;');
      try {
        migration.up(db);
        db.prepare(
          `INSERT INTO schema_version (version, name, applied_at) VALUES (?, ?, datetime('now'))`
        ).run(migration.version, migration.name);
        db.exec('COMMIT;');
        currentVersion = migration.version;
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }
    }
  }

  return currentVersion;
}

export function getServerSchemaVersion(db: DatabaseSync): number {
  const row = db.prepare('SELECT MAX(version) as version FROM schema_version').get() as
    | { version: number | null }
    | undefined;
  return row?.version ?? 0;
}
