import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { getDatabase } from '../../db/client.js';
import { matchSemanticThemes, SemanticThemeRow } from '../../utils/biblicalMatcher.js';

const searchParamsSchema = z.object({
  q: z.string().trim().min(1, 'Termo de busca obrigatório'),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export async function searchRoutes(app: FastifyInstance) {
  const db = getDatabase();

  // GET /api/search/semantic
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

    return reply.send(scored.slice(0, limit));
  });
}
