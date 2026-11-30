import { describe, it, expect } from 'vitest';
import {
  getCrossReferences,
  hasCrossReferences,
  CROSS_REFERENCES_DATA,
} from '@/src/features/reader/data/crossReferences';

describe('Cross References Data & Service', () => {
  it('deve identificar versículos que possuem referências cruzadas', () => {
    // João 3:16 (book 43, ch 3, v 16)
    expect(hasCrossReferences(43, 3, 16)).toBe(true);

    // Salmo 23:1 (book 19, ch 23, v 1)
    expect(hasCrossReferences(19, 23, 1)).toBe(true);

    // Versículo sem referências
    expect(hasCrossReferences(999, 1, 1)).toBe(false);
  });

  it('deve retornar links bíblicos corretos para João 3:16', () => {
    const refs = getCrossReferences(43, 3, 16);
    expect(refs.length).toBeGreaterThanOrEqual(2);

    const romansRef = refs.find((r) => r.targetBookName === 'Romanos');
    expect(romansRef).toBeDefined();
    expect(romansRef?.targetChapter).toBe(5);
    expect(romansRef?.targetVerse).toBe(8);
    expect(romansRef?.theme).toBe('Prova do Amor Divino');
  });

  it('deve garantir que todos os dados possuem referências válidas', () => {
    expect(CROSS_REFERENCES_DATA.length).toBeGreaterThanOrEqual(15);

    for (const item of CROSS_REFERENCES_DATA) {
      expect(item.bookId).toBeGreaterThanOrEqual(1);
      expect(item.bookId).toBeLessThanOrEqual(66);
      expect(item.chapter).toBeGreaterThanOrEqual(1);
      expect(item.verse).toBeGreaterThanOrEqual(1);
      expect(item.references.length).toBeGreaterThan(0);

      for (const ref of item.references) {
        expect(ref.targetBookId).toBeGreaterThanOrEqual(1);
        expect(ref.targetBookId).toBeLessThanOrEqual(66);
        expect(ref.targetChapter).toBeGreaterThanOrEqual(1);
        expect(ref.targetVerse).toBeGreaterThanOrEqual(1);
        expect(ref.targetBookName).toBeTruthy();
      }
    }
  });
});
