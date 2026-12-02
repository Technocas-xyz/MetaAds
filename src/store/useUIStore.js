import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { DEFAULT_DATE_PRESET } from '../lib/datePresets'

const useUIStore = create(
  persist(
    (set) => ({
      sidebarOpen: false,       // mobile slide-over
      sidebarCollapsed: false,  // desktop icon-only mode
      toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
      toggleCollapse: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      closeSidebar: () => set({ sidebarOpen: false }),
      navGroupsClosed: {},      // sidebar section id -> true when folded
      toggleNavGroup: (id) =>
        set((s) => ({ navGroupsClosed: { ...s.navGroupsClosed, [id]: !s.navGroupsClosed[id] } })),
      datePreset: DEFAULT_DATE_PRESET,  // global date range picked in the top bar
      setDatePreset: (datePreset) => set({ datePreset }),
      theme: 'light',           // 'light' | 'dark' | 'system'
      setTheme: (theme) => set({ theme }),
    }),
    {
      name: 'ui',
      partialize: (s) => ({
        sidebarCollapsed: s.sidebarCollapsed,
        navGroupsClosed: s.navGroupsClosed,
        datePreset: s.datePreset,
        theme: s.theme,
      }),
    }
  )
)

export default useUIStore
