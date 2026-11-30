import { describe, it, expect } from 'vitest';
import { INITIAL_SEED_VERSES } from '@/src/shared/constants/initialSeed';

describe('Chapter Auto Fetch & Seed Availability', () => {
  it('contains complete Genesis 1, Genesis 2, and Genesis 3 in INITIAL_SEED_VERSES', () => {
    const gen1 = INITIAL_SEED_VERSES.filter((v) => v.book === 1 && v.chapter === 1);
    const gen2 = INITIAL_SEED_VERSES.filter((v) => v.book === 1 && v.chapter === 2);
    const gen3 = INITIAL_SEED_VERSES.filter((v) => v.book === 1 && v.chapter === 3);

    expect(gen1.length).toBe(31);
    expect(gen2.length).toBe(25);
    expect(gen3.length).toBe(24);

    // Verify Genesis 2 content
    expect(gen2[0].verse).toBe(1);
    expect(gen2[0].text).toContain('Assim os céus, a terra');
    expect(gen2[1].verse).toBe(2);
    expect(gen2[1].text).toContain('descansou no sétimo dia');
    expect(gen2[24].verse).toBe(25);
    expect(gen2[24].text).toContain('ambos estavam nus');

    // Verify Genesis 3 content
    expect(gen3[0].verse).toBe(1);
    expect(gen3[0].text).toContain('serpente era mais astuta');
    expect(gen3[14].verse).toBe(15);
    expect(gen3[14].text).toContain('porei inimizade entre ti e a mulher');
  });

  it('verifies seed verses have valid book, chapter, verse, and non-empty text', () => {
    for (const v of INITIAL_SEED_VERSES) {
      expect(v.book).toBeGreaterThanOrEqual(1);
      expect(v.book).toBeLessThanOrEqual(66);
      expect(v.chapter).toBeGreaterThanOrEqual(1);
      expect(v.verse).toBeGreaterThanOrEqual(1);
      expect(v.text.trim().length).toBeGreaterThan(0);
    }
  });
});
