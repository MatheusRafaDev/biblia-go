import { describe, it, expect } from 'vitest';
import {
  getDailyQuote,
  getRandomQuote,
  getQuoteById,
  formatDailyQuoteShare,
} from '@/src/features/daily/utils/getDailyQuote';
import { DAILY_QUOTES, DailyQuote } from '@/src/features/daily/data/dailyQuotes';

describe('dailyQuote utils & catalog', () => {
  it('contains a rich catalog of at least 30 quotes', () => {
    expect(DAILY_QUOTES.length).toBeGreaterThanOrEqual(30);
  });

  it('every quote has required metadata and reflection', () => {
    for (const q of DAILY_QUOTES) {
      expect(q.id).toMatch(/^dq-\d+$/);
      expect(q.quote.trim().length).toBeGreaterThan(15);
      expect(q.author.trim().length).toBeGreaterThan(2);
      expect(q.authorRole.trim().length).toBeGreaterThan(3);
      expect(q.theme.trim().length).toBeGreaterThan(2);
      expect(q.reflection.trim().length).toBeGreaterThan(20);

      if (q.relatedVerse) {
        expect(q.relatedVerse.bookId).toBeGreaterThanOrEqual(1);
        expect(q.relatedVerse.bookId).toBeLessThanOrEqual(66);
        expect(q.relatedVerse.chapter).toBeGreaterThanOrEqual(1);
        expect(q.relatedVerse.verse).toBeGreaterThanOrEqual(1);
        expect(q.relatedVerse.text.trim().length).toBeGreaterThan(5);
      }
    }
  });

  it('returns a deterministic daily quote for a given date', () => {
    const testDate = new Date(2026, 10, 30); // Nov 30, 2026
    const quote1 = getDailyQuote(testDate);
    const quote2 = getDailyQuote(testDate);

    expect(quote1).toBeDefined();
    expect(quote1.id).toBe(quote2.id);
    expect(DAILY_QUOTES).toContainEqual(quote1);
  });

  it('getRandomQuote returns a quote and respects excludeId when possible', () => {
    const current = DAILY_QUOTES[0];
    const randomQuote = getRandomQuote(current.id);

    expect(randomQuote).toBeDefined();
    expect(randomQuote.id).not.toBe(current.id);
  });

  it('getQuoteById finds existing quotes and handles missing IDs', () => {
    const first = DAILY_QUOTES[0];
    const found = getQuoteById(first.id);
    expect(found).toEqual(first);

    const missing = getQuoteById('non-existent-id');
    expect(missing).toBeUndefined();
  });

  it('formatDailyQuoteShare includes author, source, reflection, and verse connection', () => {
    const sample: DailyQuote = {
      id: 'test-1',
      quote: 'Fizeste-nos para Ti, Senhor, e o nosso coração está inquieto.',
      author: 'Santo Agostinho',
      authorRole: 'Bispo de Hipona',
      source: 'Confissões',
      theme: 'Descanso na Graça',
      reflection: 'O coração humano só encontra paz em Deus.',
      relatedVerse: {
        bookId: 19,
        bookName: 'Salmos',
        chapter: 62,
        verse: 1,
        text: 'A minha alma espera somente em Deus.',
      },
    };

    const formatted = formatDailyQuoteShare(sample);

    expect(formatted).toContain('Frase do Dia — Bíblia Go');
    expect(formatted).toContain('Santo Agostinho');
    expect(formatted).toContain('Confissões');
    expect(formatted).toContain('Descanso na Graça');
    expect(formatted).toContain('O coração humano só encontra paz em Deus.');
    expect(formatted).toContain('Salmos 62:1');
    expect(formatted).toContain('#BibliaGo');
  });
});
