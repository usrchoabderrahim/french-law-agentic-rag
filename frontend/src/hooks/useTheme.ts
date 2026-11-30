import { useEffect } from 'react'
import type { ThemeMode } from '../types/settings'

export function useTheme(theme: ThemeMode): void {
  useEffect(() => {
    const root = document.documentElement

    const mediaQuery = window.matchMedia(
      '(prefers-color-scheme: dark)'
    )

    const applyTheme = () => {
      const isDark =
        theme === 'dark' ||
        (theme === 'system' && mediaQuery.matches)

      root.classList.toggle('dark', isDark)

      root.setAttribute(
        'data-theme',
        isDark ? 'dark' : 'light'
      )

      root.style.colorScheme =
        isDark ? 'dark' : 'light'
    }

    applyTheme()

    if (theme === 'system') {
      mediaQuery.addEventListener('change', applyTheme)
    }

    return () => {
      mediaQuery.removeEventListener('change', applyTheme)
    }
  }, [theme])
}