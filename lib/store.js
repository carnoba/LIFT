import { create } from "zustand";

export const useUIStore = create((set) => ({
  uploadModalOpen: false,
  setUploadModalOpen: (open) => set({ uploadModalOpen: open }),
  galleryOpen: false,
  setGalleryOpen: (open) => set({ galleryOpen: open }),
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

