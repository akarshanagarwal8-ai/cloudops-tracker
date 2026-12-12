import { useEffect, useMemo, useState } from 'react'
import { ThemeContext } from '@/app/themeContext.js'

const STORAGE_KEY = 'cloudops-theme'
const THEME_PREFERENCES = ['system', 'light', 'dark']

function readPreference() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    return THEME_PREFERENCES.includes(stored) ? stored : 'system'
  } catch {
    return 'system'
  }
}

function getSystemTheme() {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function ThemeProvider({ children }) {
  const [preference, setPreference] = useState(readPreference)
  const [systemTheme, setSystemTheme] = useState(getSystemTheme)
  const resolvedTheme = preference === 'system' ? systemTheme : preference

  useEffect(() => {
    const mediaQuery = window.matchMedia?.('(prefers-color-scheme: dark)')
    if (!mediaQuery) return undefined

    const updateSystemTheme = (event) => setSystemTheme(event.matches ? 'dark' : 'light')
    mediaQuery.addEventListener?.('change', updateSystemTheme)
    return () => mediaQuery.removeEventListener?.('change', updateSystemTheme)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme
    document.documentElement.style.colorScheme = resolvedTheme
    try {
      window.localStorage.setItem(STORAGE_KEY, preference)
    } catch {
      // Keep the chosen theme for this session when storage is unavailable.
    }
  }, [preference, resolvedTheme])

  const cycleTheme = () => {
    setPreference((current) => {
      const currentIndex = THEME_PREFERENCES.indexOf(current)
      return THEME_PREFERENCES[(currentIndex + 1) % THEME_PREFERENCES.length]
    })
  }

  const value = useMemo(() => ({ preference, resolvedTheme, cycleTheme }), [
    preference,
    resolvedTheme,
  ])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
