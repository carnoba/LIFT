import { create } from "zustand";

export const useUIStore = create((set) => ({
  uploadModalOpen: false,
  setUploadModalOpen: (open) => set({ uploadModalOpen: open }),
  galleryOpen: false,
  setGalleryOpen: (open) => set({ galleryOpen: open }),
  galleryTab: "scans",
  setGalleryTab: (tab) => set({ galleryTab: tab }),
  authModalOpen: false,
  setAuthModalOpen: (open) => set({ authModalOpen: open }),
  settingsModalOpen: false,
  setSettingsModalOpen: (open) => set({ settingsModalOpen: open }),
  homeResetKey: 0,
  resetHome: () =>
    set((s) => ({
      galleryOpen: false,
      uploadModalOpen: false,
      authModalOpen: false,
      settingsModalOpen: false,
      homeResetKey: s.homeResetKey + 1,
    })),
}));

export const useSessionStore = create((set) => ({
  user: null,
  setUser: (user) => set({ user }),
  status: 'loading',
  setStatus: (status) => set({ status }),
}));


export const useSyncStore = create((set) => ({
  status: "local", // local | connecting | synced
  error: null,
  setSync: (status, error = null) => set({ status, error }),
}));

export const useToastStore = create((set, get) => ({
  toast: null,
  showToast: (message, onUndo = null, duration = 10000) => {
    const current = get().toast;
    if (current?.timer) clearTimeout(current.timer);
    const timer = setTimeout(() => set({ toast: null }), duration);
    set({ toast: { message, onUndo, timer } });
  },
  dismissToast: () => {
    const current = get().toast;
    if (current?.timer) clearTimeout(current.timer);
    set({ toast: null });
  },
}));
