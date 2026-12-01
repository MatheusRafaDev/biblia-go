import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { getDatabase } from '../../db/client.js';
import { matchSemanticThemes, SemanticThemeRow } from '../../utils/biblicalMatcher.js';

const chatRequestSchema = z.object({
  question: z.string().trim().min(2, 'Pergunta muito curta').max(500, 'Pergunta muito longa'),
  contextPassage: z.string().trim().max(1000).optional(),
});

const AVAILABLE_THEMES_HINT =
  'ansiedade, paz, esperança, fé, perdão, amor, provisão, propósito, sabedoria, gratidão ou consolo';

export async function aiRoutes(app: FastifyInstance) {
  const db = getDatabase();

  // POST /api/ai/chat (Thematic Biblical Lookup)
  app.post('/chat', async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = chatRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Requisição inválida',
        details: parsed.error.format(),
      });
    }

    const { question, contextPassage } = parsed.data;
    const allThemes = db
      .prepare('SELECT id, theme, keywords, book_id, book_name, chapter, verse, text FROM semantic_themes')
      .all() as unknown as SemanticThemeRow[];

    const combinedQuery = contextPassage ? `${question} ${contextPassage}` : question;
    const matches = matchSemanticThemes(combinedQuery, allThemes, 0.5);

    if (matches.length === 0) {
      return reply.send({
        answer:
          `Não encontrei passagens diretamente relacionadas a "${question}" na base temática atual. ` +
          `Este assistente realiza busca por temas bíblicos curados (${AVAILABLE_THEMES_HINT}). ` +
          `Tente reformular sua dúvida com um desses temas ou use a aba de busca textual para pesquisar palavras específicas nas Escrituras.`,
        citations: [],
        confidence: 0,
      });
    }

    const topMatches = matches.slice(0, 2);
    const primary = topMatches[0];
    const themeLabels = Array.from(new Set(topMatches.map((m) => m.row.theme))).join(', ');

    const secondaryClause =
      topMatches.length > 1
        ? ` Veja também ${topMatches[1].row.book_name} ${topMatches[1].row.chapter}:${topMatches[1].row.verse}: "${topMatches[1].row.text}".`
        : '';

    const answer =
      `Encontrei passagens relacionadas ao tema "${themeLabels}" para sua consulta ("${question}"). ` +
      `Em ${primary.row.book_name} ${primary.row.chapter}:${primary.row.verse}, lemos: "${primary.row.text}".` +
      `${secondaryClause} ` +
      `Toque em qualquer citação abaixo para ler o capítulo no seu contexto completo.`;

    const citations = topMatches.map((m) => ({
      bookId: m.row.book_id,
      bookName: m.row.book_name,
      chapter: m.row.chapter,
      verse: m.row.verse,
      text: m.row.text,
    }));

    return reply.send({
      answer,
      citations,
      confidence: primary.score,
    });
  });
}
