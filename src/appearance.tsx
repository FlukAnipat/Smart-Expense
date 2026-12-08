import { createContext, useContext, useEffect, useLayoutEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { APPEARANCE_KEY, parseAppearance, readAppearance, resolveTheme } from './lib/appearance'
import type { Accent, Appearance, ThemeMode } from './lib/appearance'

interface AppearanceContextValue extends Appearance {
  resolved: 'light' | 'dark'
  storageError: string
  setMode: (mode: ThemeMode) => void
  setAccent: (accent: Accent) => void
  toggleTheme: () => void
}
const Context = createContext<AppearanceContextValue | null>(null)
export function useAppearance() {
  const context = useContext(Context)
  if (!context) throw new Error('AppearanceProvider unavailable')
  return context
}
export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [appearance, setAppearance] = useState(readAppearance)
  const [systemDark, setSystemDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  const [storageError, setStorageError] = useState('')
  const resolved = resolveTheme(appearance.mode, systemDark)
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)')
    const changed = () => setSystemDark(media.matches)
    media.addEventListener('change', changed)
    // A theme changed in another tab should update this tab without touching financial data.
    const stored = (event: StorageEvent) => {
      if (event.storageArea === localStorage && (event.key === APPEARANCE_KEY || event.key === null)) {
        setAppearance(parseAppearance(event.newValue)); setStorageError('')
      }
    }
    window.addEventListener('storage', stored)
    changed()
    return () => { media.removeEventListener('change', changed); window.removeEventListener('storage', stored) }
  }, [])
  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.theme = resolved
    root.dataset.accent = appearance.accent
    root.style.colorScheme = resolved
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolved === 'dark' ? '#171717' : '#f6f6f6')
    document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')?.setAttribute('content', resolved === 'dark' ? 'black-translucent' : 'default')
  }, [resolved, appearance.accent])
  function update(value: Partial<Appearance>) {
    const next = { ...appearance, ...value }
    setAppearance(next)
    try { localStorage.setItem(APPEARANCE_KEY, JSON.stringify(next)); setStorageError('') }
    catch { setStorageError('เบราว์เซอร์ไม่อนุญาตให้จำค่า ธีมจะใช้ได้เฉพาะครั้งนี้') }
  }
  return <Context.Provider value={{
    ...appearance, resolved, storageError,
    setMode: mode => update({ mode }), setAccent: accent => update({ accent }),
    toggleTheme: () => update({ mode: resolved === 'dark' ? 'light' : 'dark' }),
  }}>{children}</Context.Provider>
}
