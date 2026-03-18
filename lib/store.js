import { create } from "zustand";

export const useUIStore = create((set) => ({
  uploadModalOpen: false,
  setUploadModalOpen: (open) => set({ uploadModalOpen: open }),
  galleryOpen: false,
  setGalleryOpen: (open) => set({ galleryOpen: open }),
  authModalOpen: false,
  setAuthModalOpen: (open) => set({ authModalOpen: open }),
}));

export const useSessionStore = create((set) => ({
  user: null,
  setUser: (user) => set({ user }),
  status: 'loading',
  setStatus: (status) => set({ status }),
}));

export const useCoachStore = create((set) => ({
  coachContext: null, // { reason: 'habit_support' | 'aesthetic_optimization', data: any }
  setCoachContext: (ctx) => set({ coachContext: ctx }),
  clearCoachContext: () => set({ coachContext: null }),
}));

/**
 * Maps a specific event to a coach interaction
 * @param {string} reason - 'habit_support' | 'aesthetic_optimization'
 * @param {object} data - relevant data for the context
 */
export const MapsToCoach = (reason, data = {}) => {
  const { setCoachContext } = useCoachStore.getState();
  setCoachContext({ reason, data, timestamp: Date.now() });
  
  // If we are not on the home page (where the bot usually lives in results view), 
  // we might want to redirect. But typically the bot is shown after a scan or relapse.
  if (typeof window !== 'undefined' && window.location.pathname !== '/') {
    // We could redirect here if needed, but we'll let the component handle it or use useRouter
  }
};
