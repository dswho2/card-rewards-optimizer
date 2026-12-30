import { create } from 'zustand';

interface Toast {
  id: number;
  message: string;
  tone: 'info' | 'error';
  action?: { label: string; run: () => void };
}

interface UiState {
  signInOpen: boolean;
  openSignIn: () => void;
  closeSignIn: () => void;
  toast: Toast | null;
  showToast: (toast: Omit<Toast, 'id' | 'tone'> & { tone?: Toast['tone'] }) => void;
  dismissToast: () => void;
}

let nextId = 1;

export const useUiStore = create<UiState>((set) => ({
  signInOpen: false,
  openSignIn: () => set({ signInOpen: true }),
  closeSignIn: () => set({ signInOpen: false }),
  toast: null,
  showToast: (toast) => set({ toast: { tone: 'info', ...toast, id: nextId++ } }),
  dismissToast: () => set({ toast: null }),
}));
