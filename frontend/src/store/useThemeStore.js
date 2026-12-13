import { create } from 'zustand';

const THEME_KEY = 'aetherflow_theme';
const PREFS_KEY = 'aetherflow_agent_prefs';
const SIDEBAR_KEY = 'aetherflow_sidebar_collapsed';

const applyThemeClass = (theme) => {
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
};

const savedTheme = localStorage.getItem(THEME_KEY) || 'dark';
applyThemeClass(savedTheme);

const loadPrefs = () => {
  try {
    return (
      JSON.parse(localStorage.getItem(PREFS_KEY) || 'null') || {
        defaultMaxIterations: 5,
        defaultMaxToolCalls: 10,
        defaultTimeoutMs: 30000,
        defaultModel: 'gemini-3.5-flash-lite'
      }
    );
  } catch {
    return {
      defaultMaxIterations: 5,
      defaultMaxToolCalls: 10,
      defaultTimeoutMs: 30000,
      defaultModel: 'gemini-3.5-flash-lite'
    };
  }
};

export const useThemeStore = create((set) => ({
  theme: savedTheme,
  sidebarCollapsed: localStorage.getItem(SIDEBAR_KEY) === 'true',
  agentPrefs: loadPrefs(),
  setTheme: (theme) => {
    localStorage.setItem(THEME_KEY, theme);
    applyThemeClass(theme);
    set({ theme });
  },
  toggleTheme: () =>
    set((state) => {
      const next = state.theme === 'dark' ? 'light' : 'dark';
      localStorage.setItem(THEME_KEY, next);
      applyThemeClass(next);
      return { theme: next };
    }),
  toggleSidebar: () =>
    set((state) => {
      const next = !state.sidebarCollapsed;
      localStorage.setItem(SIDEBAR_KEY, String(next));
      return { sidebarCollapsed: next };
    }),
  setAgentPrefs: (prefs) => {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    set({ agentPrefs: prefs });
  }
}));
