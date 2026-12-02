import { describe, it, expect } from 'vitest';
import {
  compactVerseNumbers,
  formatSelectedVerseRange,
  formatSelectedVersesForShare,
} from '@/src/features/reader/utils/multiVerseSelect';

describe('multiVerseSelect', () => {
  it('compacta sequências contíguas e não contíguas de versículos', () => {
    expect(compactVerseNumbers([3, 1, 2])).toBe('1-3');
    expect(compactVerseNumbers([1, 3, 4, 5, 8])).toBe('1, 3-5, 8');
    expect(formatSelectedVerseRange('Salmos', 23, [1, 2, 3, 4])).toBe('Salmos 23:1-4');
  });

  it('formata passagem selecionada com tradução e deep link bibliago://', () => {
    const output = formatSelectedVersesForShare({
      bookId: 19,
      bookName: 'Salmos',
      chapter: 23,
      translationId: 'ACF11',
      verses: [
        { verse: 1, text: 'O Senhor é o meu pastor, nada me faltará.' },
        { verse: 2, text: 'Deitar-me faz em verdes pastos.' },
        { verse: 3, text: 'Refrigera a minha alma.' },
      ],
      selectedNumbers: [2, 1],
    });

    expect(output).toContain('Salmos 23:1-2 (ACF11)');
    expect(output).toContain('1. O Senhor é o meu pastor');
    expect(output).toContain('2. Deitar-me faz em verdes pastos.');
    expect(output).toContain('bibliago://bible/Sl/23/1');
  });
});
