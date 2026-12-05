import { describe, expect, it } from 'vitest';
import { getOptionLetter } from './questionOptions';

describe('getOptionLetter', () => {
  it('continues option labels alphabetically after Z', () => {
    expect(getOptionLetter(0)).toBe('A');
    expect(getOptionLetter(25)).toBe('Z');
    expect(getOptionLetter(26)).toBe('AA');
  });
});
