// Runs before styles and React to avoid a light flash when opening in dark mode.
// Keep key/defaults in sync with src/lib/appearance.ts. No financial data is accessed.
(() => {
  let mode = 'system'
  let accent = 'green'
  try {
    const value = JSON.parse(localStorage.getItem('smart-expense-appearance-v1') || 'null')
    if (value && ['light', 'dark', 'system'].includes(value.mode)) mode = value.mode
    if (value && ['green', 'blue', 'violet', 'rose'].includes(value.accent)) accent = value.accent
  } catch { /* Storage may be unavailable in private/restricted browsing. */ }
  const dark = mode === 'dark' || (mode === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document.documentElement.dataset.accent = accent
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0c1422' : '#f4f7f8')
})()
