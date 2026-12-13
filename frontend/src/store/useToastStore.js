import { create } from 'zustand';

export const useToastStore = create((set) => ({
  toasts: [],
  addToast: ({ type = 'info', title = '', message = '', duration = 4200 }) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({
      toasts: [...state.toasts.slice(-4), { id, type, title, message }]
    }));
    if (duration > 0) {
      setTimeout(() => {
        set((state) => ({
          toasts: state.toasts.filter((t) => t.id !== id)
        }));
      }, duration);
    }
    return id;
  },
  dismissToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id)
    }))
}));

export const toast = {
  success: (message, title = 'Success') =>
    useToastStore.getState().addToast({ type: 'success', title, message }),
  error: (message, title = 'Error') =>
    useToastStore.getState().addToast({ type: 'error', title, message, duration: 6000 }),
  warning: (message, title = 'Attention') =>
    useToastStore.getState().addToast({ type: 'warning', title, message }),
  info: (message, title = 'Notice') =>
    useToastStore.getState().addToast({ type: 'info', title, message })
};
