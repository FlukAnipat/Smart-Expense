export type ThemeMode = 'light' | 'dark' | 'system'
export type Accent = 'green' | 'blue' | 'violet' | 'rose'
export interface Appearance { mode: ThemeMode; accent: Accent }
export const APPEARANCE_KEY = 'smart-expense-appearance-v1'
export const DEFAULT_APPEARANCE: Appearance = { mode: 'system', accent: 'green' }
export const ACCENTS: { id: Accent; name: string; color: string }[] = [
  { id: 'green', name: 'เขียว', color: '#176b52' },
  { id: 'blue', name: 'น้ำเงิน', color: '#315dc4' },
  { id: 'violet', name: 'ม่วง', color: '#7044bd' },
  { id: 'rose', name: 'ชมพู', color: '#aa4269' },
]
export function parseAppearance(raw: string | null): Appearance {
  try {
    const value: unknown = JSON.parse(raw ?? 'null')
    if (!value || typeof value !== 'object') return { ...DEFAULT_APPEARANCE }
    const v = value as Partial<Appearance>
    return {
      mode: v.mode === 'light' || v.mode === 'dark' || v.mode === 'system' ? v.mode : 'system',
      accent: ACCENTS.some(a => a.id === v.accent) ? v.accent! : 'green',
    }
  } catch { return { ...DEFAULT_APPEARANCE } }
}
export const resolveTheme = (mode: ThemeMode, systemDark: boolean) =>
  mode === 'system' ? systemDark ? 'dark' : 'light' : mode
export function readAppearance(): Appearance {
  try { return parseAppearance(localStorage.getItem(APPEARANCE_KEY)) }
  catch { return { ...DEFAULT_APPEARANCE } }
}
