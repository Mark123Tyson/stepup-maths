import { useEffect, useState } from 'react';

// Appearance: light (default), mixed, dark, or auto (follows the device). Saved per device.
export const THEMES = [
  { id: 'light', label: 'Light', note: 'Bright and clear', swatch: ['#ffffff', '#f2f5fa'] },
  { id: 'mixed', label: 'Mixed', note: 'Navy menu, light pages', swatch: ['#0a1428', '#f2f5fa'] },
  { id: 'dark', label: 'Dark', note: 'Easy on the eyes at night', swatch: ['#0a1428', '#050b18'] },
  { id: 'auto', label: 'Auto', note: 'Follows your device', swatch: ['#ffffff', '#050b18'] },
];
const KEY = 'stepup-theme';
const dark = () => window.matchMedia?.('(prefers-color-scheme: dark)').matches;

export function getTheme() { try { return localStorage.getItem(KEY) || 'light'; } catch { return 'light'; } }
export function applyTheme(choice = getTheme()) {
  document.documentElement.dataset.theme = choice === 'auto' ? (dark() ? 'dark' : 'light') : choice;
}

export function useTheme() {
  const [theme, setThemeState] = useState(getTheme);
  useEffect(() => {
    applyTheme(theme);
    if (theme !== 'auto') return undefined;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => applyTheme('auto');
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, [theme]);
  useEffect(() => {
    const sync = () => setThemeState(getTheme());
    window.addEventListener('stepup-theme', sync);
    return () => window.removeEventListener('stepup-theme', sync);
  }, []);
  const setTheme = (t) => {
    try { localStorage.setItem(KEY, t); } catch { /* ignore */ }
    applyTheme(t); // switch colours immediately, not after the next render
    setThemeState(t);
    window.dispatchEvent(new Event('stepup-theme'));
  };
  // The look actually showing now: auto resolves to light or dark
  const shown = theme === 'auto' ? (dark() ? 'dark' : 'light') : theme;
  return [theme, setTheme, shown];
}
