import { Moon, Sun, SunMoon } from 'lucide-react';
import { useState } from 'react';
import {
  nextThemePreference,
  readThemePreference,
  saveThemePreference,
  type ThemePreference,
} from '@/lib/theme';

const LABELS: Record<ThemePreference, string> = {
  auto: 'Tema: automático',
  light: 'Tema: claro',
  dark: 'Tema: escuro',
};

const ICONS = { auto: SunMoon, light: Sun, dark: Moon } as const;

export function ThemeToggle() {
  const [pref, setPref] = useState<ThemePreference>(readThemePreference);
  const Icon = ICONS[pref];

  return (
    <button
      type="button"
      onClick={() => {
        const next = nextThemePreference(pref);
        saveThemePreference(next);
        setPref(next);
      }}
      className="grid size-10 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"
      title={LABELS[pref]}
      aria-label={`${LABELS[pref]}. Clique para alternar.`}
    >
      <Icon className="size-5" aria-hidden />
    </button>
  );
}
