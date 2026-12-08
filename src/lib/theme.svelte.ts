// src/lib/theme.svelte.ts
export type Theme = 'indigosky' | 'nightsky' | 'blackblue' | 'mentaiko';

const THEMES: Record<Theme, string> = {
  indigosky: 'Indigo Sky',
  nightsky: 'Night Sky',
  blackblue: 'Black & Blue',
  mentaiko: 'Mentaiko'
};

export const themeState = $state({
  current: 'indigosky' as Theme,
});

export const themeList = Object.entries(THEMES).map(([id, name]) => ({ id: id as Theme, name }));

export function setTheme(newTheme: Theme) {
  themeState.current = newTheme;
  document.documentElement.setAttribute('data-theme', newTheme);
  localStorage.setItem('app-theme', newTheme);
}

export function initTheme() {
  const saved = localStorage.getItem('app-theme') as Theme;
  if (saved && THEMES[saved]) {
    setTheme(saved);
  } else {
    setTheme('indigosky'); // Default
  }
}