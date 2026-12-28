import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from 'react';

export type ThemePreference = 'systeme' | 'clair' | 'sombre';
export type ResolvedTheme = 'clair' | 'sombre';

interface ThemeContextValue {
  theme: ThemePreference;
  resolvedTheme: ResolvedTheme;
  highContrast: boolean;
  setTheme: (theme: ThemePreference) => void;
  setHighContrast: (value: boolean) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function systemTheme(): ResolvedTheme {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'sombre' : 'clair';
}

function storedTheme(): ThemePreference {
  const saved = localStorage.getItem('mfp_theme');
  return saved === 'clair' || saved === 'sombre' || saved === 'systeme' ? saved : 'systeme';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [system, setSystem] = useState<ResolvedTheme>(systemTheme);
  const [theme, setThemeState] = useState<ThemePreference>(storedTheme);
  const [highContrast, setHighContrastState] = useState(
    () => localStorage.getItem('mfp_contrast') === 'true'
  );

  const resolvedTheme: ResolvedTheme = theme === 'systeme' ? system : theme;

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent) => {
      setSystem(event.matches ? 'sombre' : 'clair');
    };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    localStorage.setItem('mfp_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('mfp_contrast', String(highContrast));
  }, [highContrast]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = resolvedTheme;
    root.dataset.contrast = highContrast ? 'high' : 'normal';
    root.style.colorScheme = resolvedTheme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', resolvedTheme === 'sombre' ? '#111110' : '#f9f9f8');
  }, [resolvedTheme, highContrast]);

  const setTheme = useCallback((value: ThemePreference) => setThemeState(value), []);
  const setHighContrast = useCallback((value: boolean) => setHighContrastState(value), []);

  const value = useMemo(
    () => ({ theme, resolvedTheme, highContrast, setTheme, setHighContrast }),
    [theme, resolvedTheme, highContrast, setTheme, setHighContrast]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme doit être utilisé dans ThemeProvider');
  return context;
}
