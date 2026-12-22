import { describe, expect, it } from 'vitest';
import { formatUserGreeting, resolveDisplayName } from './user';

describe('user domain helpers', () => {
  it('prioritizes fullName over name and email', () => {
    expect(
      resolveDisplayName({
        fullName: '  Vinícius Silva  ',
        name: 'Vini',
        email: 'vini@example.com',
      }),
    ).toBe('Vinícius Silva');
  });

  it('falls back to name when fullName is empty or missing', () => {
    expect(
      resolveDisplayName({
        fullName: '   ',
        name: 'Maria Souza',
        email: 'maria@example.com',
      }),
    ).toBe('Maria Souza');
  });

  it('falls back to email when names are absent', () => {
    expect(
      resolveDisplayName({
        fullName: null,
        name: undefined,
        email: 'ana@example.com',
      }),
    ).toBe('ana@example.com');
  });

  it('falls back to generic label when no identifier is present', () => {
    expect(resolveDisplayName({})).toBe('usuário');
  });

  it('formats greeting consistently', () => {
    expect(formatUserGreeting({ fullName: 'Vinícius' })).toBe('Olá, Vinícius');
    expect(formatUserGreeting({ email: 'vini@example.com' })).toBe(
      'Olá, vini@example.com',
    );
  });
});
