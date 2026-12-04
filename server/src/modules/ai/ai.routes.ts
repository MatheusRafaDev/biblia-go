import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { getDatabase } from '../../db/client.js';
import { env } from '../../config/env.js';
import { matchSemanticThemes, SemanticThemeRow } from '../../utils/biblicalMatcher.js';
import { generateGeminiRagAnswer, RetrievedVerseContext } from '../../utils/geminiRag.js';
import { searchServerFtsVerses } from '../search/search.routes.js';

const chatRequestSchema = z.object({
  question: z.string().trim().min(2, 'Pergunta muito curta').max(500, 'Pergunta muito longa'),
  contextPassage: z.string().trim().max(1000).optional(),
});

const AVAILABLE_THEMES_HINT =
  'ansiedade, paz, esperança, fé, perdão, amor, provisão, propósito, sabedoria, gratidão ou consolo';

export async function aiRoutes(app: FastifyInstance) {
  const db = getDatabase();

  // POST /api/ai/chat (Gemini RAG when GEMINI_API_KEY is configured, honest thematic/FTS5 fallback otherwise)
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
    const themeMatches = matchSemanticThemes(combinedQuery, allThemes, 0.5);

    // Build deduplicated retrieved verses from curated themes + FTS5 fallback
    const citations: RetrievedVerseContext[] = [];
    const seenKeys = new Set<string>();
    const addCitation = (v: RetrievedVerseContext) => {
      const key = `${v.bookId}:${v.chapter}:${v.verse}`;
      if (seenKeys.has(key)) return;
      seenKeys.add(key);
      citations.push(v);
    };

    for (const m of themeMatches.slice(0, 2)) {
      addCitation({
        bookId: m.row.book_id,
        bookName: m.row.book_name,
        chapter: m.row.chapter,
        verse: m.row.verse,
        text: m.row.text,
      });
    }

    if (citations.length === 0) {
      const ftsHits = searchServerFtsVerses(combinedQuery, 2);
      for (const hit of ftsHits) {
        addCitation({
          bookId: hit.book_id,
          bookName: hit.book_name,
          chapter: hit.chapter,
          verse: hit.verse,
          text: hit.text,
        });
      }
    }

    if (citations.length === 0) {
      app.metrics?.recordAiCall('no_match');
      return reply.send({
        answer:
          `Não encontrei passagens diretamente relacionadas a "${question}" na base bíblica atual. ` +
          `Este assistente realiza busca por temas bíblicos curados (${AVAILABLE_THEMES_HINT}) e busca textual nas Escrituras. ` +
          `Tente reformular sua dúvida com um desses temas ou use a aba de busca textual.`,
        citations: [],
        confidence: 0,
        mode: 'thematic',
      });
    }

    const baseConfidence = themeMatches.length > 0 ? themeMatches[0].score : 0.72;

    // Real RAG via Gemini API when GEMINI_API_KEY is configured
    const activeGeminiKey = process.env.GEMINI_API_KEY?.trim() || env.GEMINI_API_KEY;
    if (activeGeminiKey) {
      const ragResult = await generateGeminiRagAnswer(question, citations, {
        apiKey: activeGeminiKey,
        model: process.env.GEMINI_MODEL?.trim() || env.GEMINI_MODEL,
      });

      if (ragResult) {
        app.metrics?.recordAiCall('rag');
        return reply.send({
          answer: ragResult.answer,
          citations,
          confidence: baseConfidence,
          mode: 'rag',
        });
      }
    }

    app.metrics?.recordAiCall('thematic');

    // Honest deterministic fallback (no fake AI claim)
    const primary = citations[0];
    const themeLabels =
      themeMatches.length > 0
        ? Array.from(new Set(themeMatches.slice(0, 2).map((m) => m.row.theme))).join(', ')
        : primary.bookName;

    const secondaryClause =
      citations.length > 1
        ? ` Veja também ${citations[1].bookName} ${citations[1].chapter}:${citations[1].verse}: "${citations[1].text}".`
        : '';

    const answer =
      `Encontrei passagens relacionadas a "${themeLabels}" para sua consulta ("${question}"). ` +
      `Em ${primary.bookName} ${primary.chapter}:${primary.verse}, lemos: "${primary.text}".` +
      `${secondaryClause} ` +
      `Toque em qualquer citação abaixo para ler o capítulo no seu contexto completo.`;

    return reply.send({
      answer,
      citations,
      confidence: baseConfidence,
      mode: 'thematic',
    });
  });
}
