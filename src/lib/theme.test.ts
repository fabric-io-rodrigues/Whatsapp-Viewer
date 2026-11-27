import { describe, expect, it } from 'vitest';
import { nextThemePreference } from './theme';

describe('nextThemePreference', () => {
  it('alterna auto → claro → escuro → auto', () => {
    expect(nextThemePreference('auto')).toBe('light');
    expect(nextThemePreference('light')).toBe('dark');
    expect(nextThemePreference('dark')).toBe('auto');
  });
});
