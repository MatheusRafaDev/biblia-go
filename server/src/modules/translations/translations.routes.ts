import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import crypto from 'node:crypto';
import { z } from 'zod';
import { DatabaseSync } from 'node:sqlite';
import { getDatabase } from '../../db/client.js';

const ALLOWED_TRANSLATIONS = new Set(['ACF11', 'ARA', 'ARC09', 'TB10', 'KJV']);

const CANONICAL_BOOK_NAMES: Record<number, string> = {
  1: 'Gênesis', 2: 'Êxodo', 3: 'Levítico', 4: 'Números', 5: 'Deuteronômio',
  6: 'Josué', 7: 'Juízes', 8: 'Rute', 9: '1 Samuel', 10: '2 Samuel',
  11: '1 Reis', 12: '2 Reis', 13: '1 Crônicas', 14: '2 Crônicas', 15: 'Esdras',
  16: 'Neemias', 17: 'Ester', 18: 'Jó', 19: 'Salmos', 20: 'Provérbios',
  21: 'Eclesiastes', 22: 'Cantares', 23: 'Isaías', 24: 'Jeremias', 25: 'Lamentações',
  26: 'Ezequiel', 27: 'Daniel', 28: 'Oseias', 29: 'Joel', 30: 'Amós',
  31: 'Obadias', 32: 'Jonas', 33: 'Miqueias', 34: 'Naum', 35: 'Habacuque',
  36: 'Sofonias', 37: 'Ageu', 38: 'Zacarias', 39: 'Malaquias', 40: 'Mateus',
  41: 'Marcos', 42: 'Lucas', 43: 'João', 44: 'Atos', 45: 'Romanos',
  46: '1 Coríntios', 47: '2 Coríntios', 48: 'Gálatas', 49: 'Efésios', 50: 'Filipenses',
  51: 'Colossenses', 52: '1 Tessalonicenses', 53: '2 Tessalonicenses', 54: '1 Timóteo', 55: '2 Timóteo',
  56: 'Tito', 57: 'Filemom', 58: 'Hebreus', 59: 'Tiago', 60: '1 Pedro',
  61: '2 Pedro', 62: '1 João', 63: '2 João', 64: '3 João', 65: 'Judas', 66: 'Apocalipse',
};

export interface MirrorVerseItem {
  book: number;
  chapter: number;
  verse: number;
  text: string;
}

const mirrorVerseSchema = z.object({
  book: z.number().int().min(1).max(66),
  chapter: z.number().int().positive(),
  verse: z.number().int().positive(),
  text: z.string(),
});

const mirrorDumpSchema = z.array(mirrorVerseSchema).min(1);

export function ingestVersesIntoServerFts(
  db: DatabaseSync,
  verses: MirrorVerseItem[]
): number {
  const upsertStmt = db.prepare(`
    INSERT INTO bible_verses (book_id, book_name, chapter, verse, text)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(book_id, chapter, verse) DO UPDATE SET
      book_name = excluded.book_name,
      text = excluded.text
  `);

  db.exec('BEGIN TRANSACTION;');
  try {
    let count = 0;
    for (const v of verses) {
      const cleanText = v.text.replace(/<[^>]*>/g, '').trim();
      if (!cleanText) continue;
      const bookName = CANONICAL_BOOK_NAMES[v.book] ?? `Livro ${v.book}`;
      upsertStmt.run(v.book, bookName, v.chapter, v.verse, cleanText);
      count += 1;
    }
    db.exec('COMMIT;');
    return count;
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function storeTranslationMirror(
  db: DatabaseSync,
  translationId: string,
  verses: MirrorVerseItem[],
  indexForFts = false
): { etag: string; verseCount: number } {
  const cleaned = verses.map((v) => ({
    book: v.book,
    chapter: v.chapter,
    verse: v.verse,
    text: v.text.replace(/<[^>]*>/g, '').trim(),
  }));
  const contentJson = JSON.stringify(cleaned);
  const etag = `"${crypto.createHash('sha256').update(contentJson).digest('hex').slice(0, 16)}"`;
  const updatedAt = new Date().toISOString();

  db.prepare(`
    INSERT INTO translations_cache (translation_id, etag, content_json, verse_count, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(translation_id) DO UPDATE SET
      etag = excluded.etag,
      content_json = excluded.content_json,
      verse_count = excluded.verse_count,
      updated_at = excluded.updated_at
  `).run(translationId, etag, contentJson, cleaned.length, updatedAt);

  if (indexForFts) {
    ingestVersesIntoServerFts(db, cleaned);
  }

  return { etag, verseCount: cleaned.length };
}

export async function translationsRoutes(app: FastifyInstance) {
  const db = getDatabase();

  // GET /api/translations/:id — Self-hosted mirror/cache with ETag & upstream bolls.life fallback
  app.get('/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = request.params as { id: string };
    const translationId = id.trim().toUpperCase();

    if (!ALLOWED_TRANSLATIONS.has(translationId)) {
      return reply.status(400).send({
        error: 'Tradução não suportada',
        supported: Array.from(ALLOWED_TRANSLATIONS),
      });
    }

    interface CacheRow {
      etag: string;
      content_json: string;
      verse_count: number;
      updated_at: string;
    }

    const cached = db
      .prepare('SELECT etag, content_json, verse_count, updated_at FROM translations_cache WHERE translation_id = ?')
      .get(translationId) as CacheRow | undefined;

    const ifNoneMatch = request.headers['if-none-match'];
    if (cached && ifNoneMatch && ifNoneMatch === cached.etag) {
      return reply.code(304).header('ETag', cached.etag).send();
    }

    if (cached) {
      return reply
        .header('ETag', cached.etag)
        .header('Cache-Control', 'public, max-age=86400')
        .header('Content-Type', 'application/json; charset=utf-8')
        .send(cached.content_json);
    }

    // Cache miss: fetch from upstream bolls.life and cache locally
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25_000);

    try {
      const upstream = await fetch(`https://bolls.life/static/translations/${translationId}.json`, {
        signal: controller.signal,
      });
      if (!upstream.ok) {
        return reply.status(502).send({
          error: 'Falha ao obter tradução da fonte externa',
          status: upstream.status,
        });
      }

      const raw = await upstream.json();
      const parsed = mirrorDumpSchema.safeParse(raw);
      if (!parsed.success) {
        return reply.status(502).send({ error: 'Formato inválido retornado pela fonte de tradução' });
      }

      const { etag } = storeTranslationMirror(db, translationId, parsed.data, translationId === 'ACF11');
      const fresh = db
        .prepare('SELECT content_json FROM translations_cache WHERE translation_id = ?')
        .get(translationId) as { content_json: string };

      return reply
        .header('ETag', etag)
        .header('Cache-Control', 'public, max-age=86400')
        .header('Content-Type', 'application/json; charset=utf-8')
        .send(fresh.content_json);
    } catch {
      return reply.status(504).send({
        error: 'Fonte externa indisponível no momento',
      });
    } finally {
      clearTimeout(timeout);
    }
  });
}
