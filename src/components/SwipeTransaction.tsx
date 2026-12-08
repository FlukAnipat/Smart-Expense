import { useRef, useState } from 'react'
import type { PointerEvent, ReactNode } from 'react'
import { Trash2 } from 'lucide-react'

export default function SwipeTransaction({ children, label, onDelete, disabled, open, onOpen }: {
  children: ReactNode; label: string; onDelete: () => void; disabled: boolean; open: boolean; onOpen: (value: boolean) => void
}) {
  const gesture = useRef<{ x: number; y: number; dx: number; horizontal: boolean; vertical: boolean } | null>(null)
  const suppress = useRef(false)
  const [drag, setDrag] = useState<number | null>(null)
  function move(e: PointerEvent<HTMLDivElement>) {
    const start = gesture.current
    if (!start || disabled || start.vertical) return
    const dx = e.clientX - start.x, dy = e.clientY - start.y
    if (!start.horizontal && Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) { start.vertical = true; return }
    if (Math.abs(dx) > 10) {
      start.horizontal = true
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId)
      start.dx = dx
      setDrag(Math.max(-e.currentTarget.clientWidth, Math.min(0, dx + (open ? -80 : 0))))
    }
  }
  function end(e: PointerEvent<HTMLDivElement>) {
    const start = gesture.current
    gesture.current = null; setDrag(null)
    if (!start?.horizontal) return
    suppress.current = true
    if (start.dx < -Math.max(120, e.currentTarget.clientWidth * .45)) { onOpen(false); onDelete() }
    else onOpen(start.dx + (open ? -80 : 0) < -40)
  }
  return <div className={`swipe-transaction ${open || (drag ?? 0) < 0 ? 'swipe-open' : ''}`} onPointerDown={e => {
    suppress.current = false
    if (disabled || (e.target as HTMLElement).closest('button:not(.transaction-description), input, select')) return
    gesture.current = { x: e.clientX, y: e.clientY, dx: 0, horizontal: false, vertical: false }
  }} onPointerMove={move} onPointerUp={end} onPointerCancel={() => { gesture.current = null; setDrag(null) }}
    onClickCapture={e => {
      if (suppress.current && (e.target as HTMLElement).closest('.transaction-description')) { e.preventDefault(); e.stopPropagation() }
      suppress.current = false
    }}>
    <button className="swipe-delete" aria-label={`ลบ ${label}`} disabled={disabled} tabIndex={open ? 0 : -1} onClick={() => { onOpen(false); onDelete() }}><Trash2 size={20} /><span>ลบ</span></button>
    <div className={`swipe-content ${drag !== null ? 'dragging' : ''}`} style={{ transform: `translateX(${drag ?? (open ? -80 : 0)}px)` }}>{children}</div>
  </div>
}
