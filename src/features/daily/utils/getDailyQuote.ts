import { DAILY_QUOTES, DailyQuote } from '../data/dailyQuotes';
import { getDayOfYear } from './getDailyVerse';

export function getDailyQuote(targetDate?: Date): DailyQuote {
  const date = targetDate ?? new Date();
  const dayIndex = getDayOfYear(date);
  const index = Math.abs(dayIndex) % DAILY_QUOTES.length;
  return DAILY_QUOTES[index];
}

export function getRandomQuote(excludeId?: string): DailyQuote {
  const available = excludeId
    ? DAILY_QUOTES.filter((q) => q.id !== excludeId)
    : DAILY_QUOTES;

  if (available.length === 0) return DAILY_QUOTES[0];
  const randomIndex = Math.floor(Math.random() * available.length);
  return available[randomIndex];
}

export function getQuoteById(id: string): DailyQuote | undefined {
  return DAILY_QUOTES.find((q) => q.id === id);
}

export function formatDailyQuoteShare(quote: DailyQuote): string {
  const lines: string[] = [
    `✨ Frase do Dia — Bíblia Go 🖋️`,
    `"${quote.quote}"`,
    `— ${quote.author}${quote.source ? ` (${quote.source})` : ''}`,
    ``,
    `🏷️ Tema: ${quote.theme}`,
    `💡 Reflexão: ${quote.reflection}`,
  ];

  if (quote.relatedVerse) {
    lines.push(
      ``,
      `📖 Conexão Bíblica (${quote.relatedVerse.bookName} ${quote.relatedVerse.chapter}:${quote.relatedVerse.verse}):`,
      `"${quote.relatedVerse.text}"`
    );
  }

  lines.push(``, `#BibliaGo #FraseDoDia #SabedoriaCrista #Devocional`);
  return lines.join('\n');
}
