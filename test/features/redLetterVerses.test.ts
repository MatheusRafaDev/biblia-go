import { describe, it, expect } from 'vitest';
import { isRedLetterVerse } from '@/src/features/reader/data/redLetterVerses';

describe('redLetterVerses (Palavras de Jesus nos Evangelhos)', () => {
  it('identifica falas diretas de Jesus nos 4 Evangelhos', () => {
    expect(isRedLetterVerse(40, 5, 3)).toBe(true);   // Mateus 5:3 (Bem-aventuranças)
    expect(isRedLetterVerse(40, 11, 28)).toBe(true); // Mateus 11:28 ("Vinde a mim")
    expect(isRedLetterVerse(41, 16, 15)).toBe(true); // Marcos 16:15
    expect(isRedLetterVerse(42, 15, 11)).toBe(true); // Lucas 15:11 (Filho Pródigo)
    expect(isRedLetterVerse(43, 3, 16)).toBe(true);  // João 3:16
    expect(isRedLetterVerse(43, 14, 6)).toBe(true);  // João 14:6 ("Eu sou o caminho")
    expect(isRedLetterVerse(43, 14, 27)).toBe(true); // João 14:27 ("Deixo-vos a paz")
  });

  it('retorna false para livros fora dos Evangelhos e versículos narrativos', () => {
    expect(isRedLetterVerse(1, 1, 1)).toBe(false);   // Gênesis 1:1
    expect(isRedLetterVerse(19, 23, 1)).toBe(false); // Salmos 23:1
    expect(isRedLetterVerse(43, 1, 1)).toBe(false);  // João 1:1 (prólogo narrativo)
    expect(isRedLetterVerse(45, 8, 28)).toBe(false); // Romanos 8:28
  });
});
