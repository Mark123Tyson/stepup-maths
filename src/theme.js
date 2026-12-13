import { useEffect, useState } from 'react';

// Appearance: light (default) or dark, switched with the button in the top bar. Saved per device.
const KEY = 'stepup-theme';

export function getTheme() {
  try { return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light'; } catch { return 'light'; }
}
export function applyTheme(choice = getTheme()) { document.documentElement.dataset.theme = choice; }

export function useTheme() {
  const [theme, setThemeState] = useState(getTheme);
  useEffect(() => {
    const sync = () => setThemeState(getTheme());
    window.addEventListener('stepup-theme', sync);
    return () => window.removeEventListener('stepup-theme', sync);
  }, []);
  const setTheme = (t) => {
    try { localStorage.setItem(KEY, t); } catch { /* ignore */ }
    applyTheme(t); // switch colours immediately
    setThemeState(t);
    window.dispatchEvent(new Event('stepup-theme'));
  };
  return [theme, setTheme];
}
