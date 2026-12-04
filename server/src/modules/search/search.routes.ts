import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { getDatabase } from '../../db/client.js';
import {
  extractSignificantTerms,
  matchSemanticThemes,
  SemanticThemeRow,
} from '../../utils/biblicalMatcher.js';

const searchParamsSchema = z.object({
  q: z.string().trim().min(1, 'Termo de busca obrigatório'),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

interface FtsVerseRow {
  book_id: number;
  book_name: string;
  chapter: number;
  verse: number;
  text: string;
}

export function searchServerFtsVerses(query: string, limit = 10): FtsVerseRow[] {
  const terms = extractSignificantTerms(query);
  if (terms.length === 0) return [];

  const db = getDatabase();
  const ftsExpression = terms.map((t) => `"${t}"*`).join(' AND ');

  try {
    return db
      .prepare(
        `SELECT v.book_id, v.book_name, v.chapter, v.verse, v.text
         FROM bible_verses_fts fts
         JOIN bible_verses v ON fts.rowid = v.id
         WHERE bible_verses_fts MATCH ?
         ORDER BY bm25(bible_verses_fts)
         LIMIT ?`
      )
      .all(ftsExpression, limit) as unknown as FtsVerseRow[];
  } catch {
    return [];
  }
}

export async function searchRoutes(app: FastifyInstance) {
  const db = getDatabase();

  // GET /api/search/semantic (Curated themes + FTS5 full-text fallback)
  app.get('/semantic', async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = searchParamsSchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Parâmetros de busca inválidos',
        details: parsed.error.format(),
      });
    }

    const { q, limit } = parsed.data;
    const allThemes = db
      .prepare('SELECT id, theme, keywords, book_id, book_name, chapter, verse, text FROM semantic_themes')
      .all() as unknown as SemanticThemeRow[];

    const scored = matchSemanticThemes(q, allThemes, 0.45).map((match) => ({
      bookId: match.row.book_id,
      bookName: match.row.book_name,
      chapter: match.row.chapter,
      verse: match.row.verse,
      text: match.row.text,
      similarityScore: match.score,
      themeTags: [match.row.theme, ...match.row.keywords.split(' ').slice(0, 3)],
    }));

    if (scored.length > 0) {
      return reply.send(scored.slice(0, limit));
    }

    // Fallback to server-side SQLite FTS5 over indexed biblical verses
    const ftsHits = searchServerFtsVerses(q, limit);
    const ftsResults = ftsHits.map((row, idx) => ({
      bookId: row.book_id,
      bookName: row.book_name,
      chapter: row.chapter,
      verse: row.verse,
      text: row.text,
      similarityScore: Math.round(Math.max(0.6, 0.82 - idx * 0.04) * 100) / 100,
      themeTags: ['fts5', row.book_name.toLowerCase()],
    }));

    return reply.send(ftsResults);
  });

  // GET /api/search/fts (Direct SQLite FTS5 full-text search)
  app.get('/fts', async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = searchParamsSchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Parâmetros de busca inválidos',
        details: parsed.error.format(),
      });
    }

    const { q, limit } = parsed.data;
    const hits = searchServerFtsVerses(q, limit).map((row) => ({
      bookId: row.book_id,
      bookName: row.book_name,
      chapter: row.chapter,
      verse: row.verse,
      text: row.text,
    }));

    return reply.send(hits);
  });
}
