import { StrictMode, Component } from 'react'
import type { ReactNode, ErrorInfo } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import '@fontsource-variable/noto-sans-thai'
import { StoreProvider } from './store'
import { AppearanceProvider } from './appearance'
import App from './App'
import './styles.css'
import './appearance.css'
import './app-ui.css'
import './responsive.css'
import { NotificationProvider } from './components/notifications/Notifications'
import './components/notifications/notifications.css'

class ErrorBoundary extends Component<{ children: ReactNode }, { error: boolean }> {
  state = { error: false }
  static getDerivedStateFromError() { return { error: true } }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error('Application error', error, info.componentStack) }
  render() {
    if (this.state.error) return <main className="fatal"><h1>ไม่สามารถเปิดหน้าจอได้</h1><p>ลองโหลดหน้าใหม่ ข้อมูลที่บันทึกแล้วจะไม่ถูกลบ</p><button onClick={() => location.reload()}>โหลดใหม่</button></main>
    return this.props.children
  }
}
let update: (reload?: boolean) => Promise<void>
update = registerSW({
  onNeedRefresh() {
    // No forced reload while editing a financial entry.
    window.dispatchEvent(new Event('pwa-update'))
  },
})
window.addEventListener('pwa-apply', () => void update(true))
createRoot(document.getElementById('root')!).render(
  <StrictMode><ErrorBoundary><AppearanceProvider><NotificationProvider><StoreProvider><App /></StoreProvider></NotificationProvider></AppearanceProvider></ErrorBoundary></StrictMode>,
)
