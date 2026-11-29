import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ThemeMode } from '@/types/common'

interface AppState {
  themeMode: ThemeMode
  sidebarCollapsed: boolean
  setThemeMode: (mode: ThemeMode) => void
  toggleTheme: (resolved: 'light' | 'dark') => void
  setSidebarCollapsed: (collapsed: boolean) => void
  toggleSidebar: () => void
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      themeMode: 'light',
      sidebarCollapsed: false,
      setThemeMode: (themeMode) => set({ themeMode }),
      toggleTheme: (resolved) => set({ themeMode: resolved === 'dark' ? 'light' : 'dark' }),
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
      toggleSidebar: () => set({ sidebarCollapsed: !get().sidebarCollapsed }),
    }),
    {
      name: 'neonbridge.ui',
      partialize: (state) => ({
        themeMode: state.themeMode,
        sidebarCollapsed: state.sidebarCollapsed,
      }),
    },
  ),
)
