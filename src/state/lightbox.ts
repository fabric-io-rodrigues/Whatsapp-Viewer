import { create } from 'zustand';

interface LightboxState {
  /** Mídia aberta em tela cheia (null = fechado). */
  current: { chatId: string; fileName: string } | null;
  open: (chatId: string, fileName: string) => void;
  close: () => void;
}

export const useLightbox = create<LightboxState>((set) => ({
  current: null,
  open: (chatId, fileName) => set({ current: { chatId, fileName } }),
  close: () => set({ current: null }),
}));
