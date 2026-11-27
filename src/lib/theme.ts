export type ThemePreference = 'auto' | 'light' | 'dark';

const STORAGE_KEY = 'wv:theme';

export function readThemePreference(): ThemePreference {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    if (value === 'light' || value === 'dark') return value;
  } catch {
    // localStorage indisponível (modo privado, bloqueado etc.)
  }
  return 'auto';
}

export function applyThemePreference(pref: ThemePreference): void {
  const root = document.documentElement;
  if (pref === 'auto') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', pref);
}

export function saveThemePreference(pref: ThemePreference): void {
  applyThemePreference(pref);
  try {
    if (pref === 'auto') localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, pref);
  } catch {
    // ignora: a preferência vale só para esta sessão
  }
}

export function nextThemePreference(pref: ThemePreference): ThemePreference {
  return pref === 'auto' ? 'light' : pref === 'light' ? 'dark' : 'auto';
}
