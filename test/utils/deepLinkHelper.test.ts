import { describe, it, expect } from 'vitest';
import {
  parsePassageDeepLink,
  buildPassageDeepLink,
} from '@/src/shared/utils/deepLinkHelper';

describe('deepLinkHelper', () => {
  it('interpreta abreviações, nomes com acento e IDs numéricos de livros', () => {
    expect(parsePassageDeepLink('Jo', '3', '16')).toEqual({
      bookId: 43,
      chapter: 3,
      verse: 16,
    });
    expect(parsePassageDeepLink('Jó', '1', '1')).toEqual({
      bookId: 18,
      chapter: 1,
      verse: 1,
    });
    expect(parsePassageDeepLink('Salmos', '23')).toEqual({
      bookId: 19,
      chapter: 23,
    });
    expect(parsePassageDeepLink('45', '8', '28')).toEqual({
      bookId: 45,
      chapter: 8,
      verse: 28,
    });
  });

  it('rejeita livros inexistentes ou capítulos fora do intervalo', () => {
    expect(parsePassageDeepLink('LivroInexistente', '1')).toBeNull();
    expect(parsePassageDeepLink('Jo', '999')).toBeNull();
    expect(parsePassageDeepLink('Gn', '0')).toBeNull();
  });

  it('gera deep links bibliago:// válidos', () => {
    expect(buildPassageDeepLink(43, 3, 16)).toBe('bibliago://bible/Jo/3/16');
    expect(buildPassageDeepLink(19, 23)).toBe('bibliago://bible/Sl/23');
  });
});
