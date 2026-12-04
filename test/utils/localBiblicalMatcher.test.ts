import { describe, it, expect } from 'vitest';
import {
  extractSignificantTerms,
  matchLocalThemes,
  splitHighlightSegments,
} from '@/src/shared/utils/localBiblicalMatcher';

describe('localBiblicalMatcher (100% offline)', () => {
  it('remove stopwords em português e mantém termos relevantes incluindo "fé"', () => {
    expect(extractSignificantTerms('O que é a fé segundo a Bíblia?')).toEqual(['fe']);
    expect(extractSignificantTerms('Como lidar com a ansiedade e o medo?')).toEqual([
      'lidar',
      'ansiedade',
      'medo',
    ]);
  });

  it('encontra temas bíblicos locais relevantes e rejeita perguntas fora do tema', () => {
    const anxietyMatches = matchLocalThemes('Estou com muita ansiedade e preocupação');
    expect(anxietyMatches.length).toBeGreaterThan(0);
    expect(anxietyMatches[0].entry.theme).toBe('ansiedade');

    const familyMatches = matchLocalThemes('O que diz sobre família e casa?');
    expect(familyMatches.some((m) => m.entry.theme === 'família')).toBe(true);

    const offTopic = matchLocalThemes('Como fazer um bolo de chocolate');
    expect(offTopic).toEqual([]);
  });

  it('destaca termos encontrados ignorando acentos e maiúsculas', () => {
    const segments = splitHighlightSegments(
      'No princípio criou Deus os céus e a terra.',
      'principio'
    );
    expect(segments.some((s) => s.highlighted && s.text === 'princípio')).toBe(true);
    expect(segments.map((s) => s.text).join('')).toBe(
      'No princípio criou Deus os céus e a terra.'
    );
  });
});
