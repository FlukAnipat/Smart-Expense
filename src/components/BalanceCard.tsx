import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { ArrowDownLeft, ArrowUpRight, Eye, EyeOff, Wifi } from 'lucide-react'
import { money } from '../lib/finance'
import './BalanceCard.css'

interface Props {
  total: number
  income: number
  expense: number
  owner: string
}
const PRIVACY_KEY = 'smart-expense-hide-balance-v1'
function readHidden() {
  try { return localStorage.getItem(PRIVACY_KEY) === 'true' } catch { return false }
}

export default function BalanceCard({ total, income, expense, owner }: Props) {
  const [hidden, setHidden] = useState(readHidden)
  const [quiet, setQuiet] = useState(false)
  const [storageError, setStorageError] = useState('')
  const scene = useRef<HTMLDivElement>(null)
  const frame = useRef(0)
  const pending = useRef({ x: 50, y: 50, rx: 0, ry: 0 })
  const reduced = useRef(false)
  const display = (n: number) => hidden ? '••••••' : money(n)

  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const changed = () => {
      reduced.current = media.matches
      if (media.matches) reset()
    }
    const stored = (e: StorageEvent) => {
      if (e.key === PRIVACY_KEY || e.key === null) setHidden(readHidden())
    }
    changed(); media.addEventListener('change', changed); window.addEventListener('storage', stored)
    const observer = new IntersectionObserver(entries => {
      scene.current?.setAttribute('data-visible', String(entries[0]?.isIntersecting ?? false))
    })
    if (scene.current) observer.observe(scene.current)
    const visible = () => scene.current?.setAttribute('data-paused', String(document.hidden))
    document.addEventListener('visibilitychange', visible)
    return () => {
      cancelAnimationFrame(frame.current); observer.disconnect()
      media.removeEventListener('change', changed); window.removeEventListener('storage', stored)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [])

  function paint() {
    frame.current = 0
    const el = scene.current
    if (!el) return
    const v = pending.current
    el.style.setProperty('--pointer-x', `${v.x}%`)
    el.style.setProperty('--pointer-y', `${v.y}%`)
    el.style.setProperty('--rotate-x', `${v.rx}deg`)
    el.style.setProperty('--rotate-y', `${v.ry}deg`)
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (reduced.current) return
    const rect = e.currentTarget.getBoundingClientRect()
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
    pending.current = { x: x * 100, y: y * 100, rx: (0.5 - y) * 9, ry: (x - 0.5) * 12 }
    e.currentTarget.dataset.active = 'true'
    if (!frame.current) frame.current = requestAnimationFrame(paint)
  }
  function reset() {
    cancelAnimationFrame(frame.current); frame.current = 0
    pending.current = { x: 50, y: 50, rx: 0, ry: 0 }; paint()
    if (scene.current) scene.current.dataset.active = 'false'
  }
  function toggleHidden() {
    const next = !hidden
    setHidden(next); setStorageError('')
    try { localStorage.setItem(PRIVACY_KEY, String(next)) }
    catch { setStorageError('จำการซ่อนยอดไม่ได้ในเบราว์เซอร์นี้ จะใช้เฉพาะครั้งนี้') }
  }
  return <section className="balance-card-widget" aria-label="บัตรยอดคงเหลือ">
    <div className={`balance-3d-scene overview-balance ${quiet ? 'motion-quiet' : ''}`} ref={scene}
      data-active="false" data-visible="true"
      onPointerMove={move} onPointerLeave={reset} onPointerCancel={reset}
      onPointerUp={e => { if (e.pointerType !== 'mouse') reset() }}>
      <div className="balance-card-float"><div className="balance-card-tilt"><div className="balance-card-rotator">
        <div className="balance-card-face balance-card-front">
          <div className="card-decoration" aria-hidden="true"><i /><i /></div>
          <div className="card-reflection" aria-hidden="true" />
          <div className="card-brand-row card-depth-low"><span className="card-wordmark">smart<span>expense</span></span><span className="card-edition">PERSONAL / 01</span></div>
          <div className="card-chip-row card-depth-mid"><span className="card-chip" aria-hidden="true"><i /><i /><i /></span><Wifi size={24} className="card-contactless" aria-hidden="true" /><span className="card-private-label">YOUR MONEY. YOUR SPACE.</span></div>
          <div className="card-balance-block card-depth-high"><span className="card-balance-label">ยอดคงเหลือทั้งหมด</span><strong className="card-balance-value">{display(total)}</strong><span className="card-balance-date">รวมทุกบัญชี · รายการถึงวันนี้</span></div>
          <div className="card-month-totals card-depth-mid"><span><ArrowDownLeft size={16} aria-hidden="true" /><span>รายรับ</span><b>{hidden ? '••••' : `+${money(income)}`}</b></span><span><ArrowUpRight size={16} aria-hidden="true" /><span>รายจ่าย</span><b>{hidden ? '••••' : `−${money(expense)}`}</b></span></div>
          <div className="card-footer-row card-depth-low"><span className="card-owner">{owner}</span><span className="card-edition">SMART / EVERYDAY</span></div>
        </div>
      </div></div></div>
    </div>
    <div className="balance-card-tools">
      <button type="button" className="balance-privacy-button" aria-label={hidden ? 'แสดงยอดเงินบนบัตร' : 'ซ่อนยอดเงินบนบัตร'} aria-pressed={hidden} onClick={toggleHidden}>{hidden ? <EyeOff size={18} /> : <Eye size={18} />}<span>{hidden ? 'ยอดเงินถูกซ่อน' : 'ซ่อนยอดเงิน'}</span></button>
      <button type="button" className="card-motion-button" aria-pressed={quiet} onClick={() => { reset(); setQuiet(!quiet) }}>{quiet ? 'เปิดการเอียงอัตโนมัติ' : 'หยุดการเอียงอัตโนมัติ'}</button>
    </div>
    {storageError && <p className="card-storage-warning" role="status">{storageError}</p>}
  </section>
}
