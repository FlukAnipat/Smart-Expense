import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { CheckCircle2, CircleAlert, Info, TriangleAlert, X } from 'lucide-react'

export type AlertTone = 'success' | 'error' | 'info' | 'warning'
export const alertIcons = { success: CheckCircle2, error: CircleAlert, info: Info, warning: TriangleAlert }
interface Notification {
  id: number
  title: string
  description?: string
  tone: AlertTone
  duration: number
}
interface NotificationInput {
  title: string
  description?: string
  tone?: AlertTone
  duration?: number
}
interface Alerts {
  notify: (input: NotificationInput) => void
  clear: () => void
  reportDownload: (prepare: () => void) => void
}
const Context = createContext<Alerts | null>(null)
export function useNotifications() {
  const context = useContext(Context)
  if (!context) throw new Error('Notification provider missing')
  return context
}

function Toast({ item, dismiss }: { item: Notification; dismiss: (id: number) => void }) {
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    if (paused || item.duration === 0) return
    const timer = setTimeout(() => dismiss(item.id), item.duration)
    return () => clearTimeout(timer)
  }, [paused, item, dismiss])
  const Icon = alertIcons[item.tone]
  return <div className={`app-alert app-alert-${item.tone}`} role={item.tone === 'error' ? 'alert' : 'status'} aria-atomic="true"
    onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)}
    onFocusCapture={() => setPaused(true)} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false) }}>
    <span className="app-alert-icon"><Icon size={20} aria-hidden="true" /></span>
    <div className="app-alert-content"><strong>{item.title}</strong>{item.description && <p>{item.description}</p>}</div>
    <button type="button" className="app-alert-dismiss" aria-label={`ปิดแจ้งเตือน ${item.title}`} onClick={() => dismiss(item.id)}><X size={17} /></button>
  </div>
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Notification[]>([])
  const id = useRef(0)
  const dismiss = useCallback((key: number) => setItems(current => current.filter(item => item.id !== key)), [])
  const clear = useCallback(() => setItems([]), [])
  const notify = useCallback((input: NotificationInput) => {
    const tone = input.tone ?? 'success'
    const next = { ...input, tone, id: ++id.current, duration: input.duration ?? (tone === 'error' || tone === 'warning' ? 0 : 6000) }
    setItems(current => [...current.filter(item => item.title !== next.title || item.tone !== next.tone), next].slice(-3))
  }, [])
  const reportDownload = useCallback((prepare: () => void) => {
    try {
      prepare()
      notify({ title: 'เตรียมไฟล์แล้ว', description: 'ตรวจไฟล์ในรายการดาวน์โหลดของเบราว์เซอร์', tone: 'info' })
    } catch {
      notify({ title: 'เตรียมไฟล์ไม่สำเร็จ', description: 'ลองส่งออกใหม่อีกครั้ง', tone: 'error' })
    }
  }, [notify])
  return <Context.Provider value={{ notify, clear, reportDownload }}>
    {children}
    {createPortal(<section className="app-alert-stack" aria-label="การแจ้งเตือน" tabIndex={-1}>
      {items.map(item => <Toast key={item.id} item={item} dismiss={dismiss} />)}
    </section>, document.body)}
  </Context.Provider>
}
