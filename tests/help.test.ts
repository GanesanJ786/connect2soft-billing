import { describe, expect, it } from 'vitest';
import { LANGUAGES, STRINGS } from '../src/i18n';
import { HELP, helpText } from '../src/i18n/help';

describe('help', () => {
  const texts = HELP.flatMap((topic) => [topic.title, ...topic.steps]);
  it('covers prices, stock, bills, credit, customers, backup, licence and update', () => expect(HELP).toHaveLength(8));
  it('names only buttons that exist, the same ones in every language', () => {
    for (const text of texts) {
      const keys = text.map((s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).sort());
      for (const k of keys.flat()) expect(STRINGS, k).toHaveProperty(k);
      expect(keys[1], text[0]).toEqual(keys[0]);
      expect(keys[2], text[0]).toEqual(keys[0]);
    }
  });
  it('is written in each script with nothing left unfilled', () => {
    for (const { code } of LANGUAGES) for (const text of texts) expect(helpText(text, code)).not.toMatch(/[{}]|undefined/);
    for (const text of texts) {
      expect(text[1]).toMatch(/[\u0900-\u097F]/);
      expect(text[2]).toMatch(/[\u0B80-\u0BFF]/);
    }
  });
});
