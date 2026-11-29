import { useEffect, useState } from 'react'
import { useAppStore } from '@/stores/useAppStore'
import type { ResolvedTheme } from '@/types/common'

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined') return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/**
 * Resolves the configured theme mode into a concrete theme, keeps
 * `<html data-theme>` in sync and exposes a helper for manual toggling.
 */
export function useTheme() {
  const themeMode = useAppStore((state) => state.themeMode)
  const setThemeMode = useAppStore((state) => state.setThemeMode)
  const toggleThemePreference = useAppStore((state) => state.toggleTheme)
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(getSystemTheme)

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const listener = (event: MediaQueryListEvent) => setSystemTheme(event.matches ? 'dark' : 'light')
    media.addEventListener('change', listener)
    return () => media.removeEventListener('change', listener)
  }, [])

  const resolvedTheme: ResolvedTheme = themeMode === 'system' ? systemTheme : themeMode

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme
  }, [resolvedTheme])

  const toggleTheme = () => toggleThemePreference(resolvedTheme)

  return { themeMode, resolvedTheme, setThemeMode, toggleTheme }
}
