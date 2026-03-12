import { create } from "zustand";

export const useUIStore = create((set) => ({
  uploadModalOpen: false,
  setUploadModalOpen: (open) => set({ uploadModalOpen: open }),
}));

export const useSessionStore = create((set) => ({
  user: null,
  setUser: (user) => set({ user }),
  status: 'loading',
  setStatus: (status) => set({ status }),
}));
