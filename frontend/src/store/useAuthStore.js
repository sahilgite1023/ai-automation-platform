import { create } from 'zustand';

const STORAGE_KEY = 'aetherflow_auth';

const loadInitialAuth = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { token: null, user: null };
    const parsed = JSON.parse(raw);
    return {
      token: parsed?.token || null,
      user: parsed?.user || null
    };
  } catch {
    return { token: null, user: null };
  }
};

const initial = loadInitialAuth();

export const useAuthStore = create((set) => ({
  token: initial.token,
  user: initial.user,
  setAuth: (token, user) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ token, user }));
    set({ token, user });
  },
  setUser: (user) => {
    set((state) => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ token: state.token, user }));
      return { user };
    });
  },
  logout: () => {
    localStorage.removeItem(STORAGE_KEY);
    set({ token: null, user: null });
  }
}));
