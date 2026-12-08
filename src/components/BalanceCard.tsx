import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { ArrowDownLeft, ArrowUpRight, Eye, EyeOff, Wifi, Plus, Layers3 } from 'lucide-react'
import { money } from '../lib/finance'
import type { DebitCardView } from '../lib/wallet-cards'
import './BalanceCard.css'

interface Props {
  total: number
  income: number
  expense: number
  owner: string
  cards?: DebitCardView[]
  onManage?: () => void
}
const PRIVACY_KEY = 'smart-expense-hide-balance-v1'
function readHidden() {
  try { return localStorage.getItem(PRIVACY_KEY) === 'true' } catch { return false }
}

export default function BalanceCard({ total, income, expense, owner, cards = [], onManage }: Props) {
  const [hidden, setHidden] = useState(readHidden)
  const [quiet, setQuiet] = useState(false)
  const [storageError, setStorageError] = useState('')
  const [selectedId, setSelectedId] = useState('overview')
  const selected = cards.find(card => card.id === selectedId)
  const activeId = selected?.id ?? 'overview'
  const palette = selected ? `debit-palette-${cards.indexOf(selected) % 3}` : 'overview-palette'
  const overview = { id: 'overview', name: 'ภาพรวมทุกบัญชี', lastFour: '', balance: total, income, expense }
  const options = [overview, ...cards]
  const behind = options.filter(card => card.id !== activeId).slice(0, 2)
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
  function choose(id: string) {
    reset()
    setSelectedId(id)
  }
  return <section className="balance-card-widget" aria-label="บัตรยอดคงเหลือ">
    <div className="card-deck-heading"><div><span className="card-deck-eyebrow">YOUR PERSONAL WALLET</span><h2><Layers3 size={17} /> บัตรและบัญชีของฉัน <small>{cards.length} บัญชีธนาคาร</small></h2></div>{onManage && <button type="button" className="card-manage-button" onClick={onManage}><Plus size={16} /><span>เพิ่ม / จัดการบัตร</span></button>}</div>
    <div className={`balance-card-deck ${behind.length ? 'has-stacked-cards' : ''}`}>
      {behind.length > 0 && <div className={`card-stack-peeks peek-count-${behind.length}`}>
        {behind.map((card, index) => <button key={card.id} type="button"
          className={`card-stack-peek peek-position-${index} ${card.id === 'overview' ? 'overview-palette' : `debit-palette-${cards.findIndex(c => c.id === card.id) % 3}`}`}
          aria-label={`เปิดบัตร ${card.name}`} onClick={() => choose(card.id)}>
          <span className="peek-identity"><span className="peek-dot" /><strong>{card.name}</strong></span>
          <span className="peek-caption">{card.id === 'overview' ? 'TOTAL' : 'DEBIT'}{card.lastFour && <span> · •• {card.lastFour}</span>}<ArrowUpRight size={15} /></span>
        </button>)}
      </div>}
    <div className={`balance-3d-scene overview-balance ${quiet ? 'motion-quiet' : ''}`} ref={scene}
      data-active="false" data-visible="true"
      onPointerMove={move} onPointerLeave={reset} onPointerCancel={reset}
      onPointerUp={e => { if (e.pointerType !== 'mouse') reset() }}>
      <div className="balance-card-float"><div className="balance-card-tilt"><div className="balance-card-rotator">
        <div className={`balance-card-face balance-card-front ${palette}`} data-account={activeId}>
          <div className="card-decoration" aria-hidden="true"><i /><i /></div>
          <div className="card-reflection" aria-hidden="true" />
          <div className="card-brand-row card-depth-low"><span className="card-wordmark">smart<span>expense</span><small>MADE FOR YOUR EVERYDAY</small></span><span className="card-type-pill">{selected ? 'DEBIT' : 'OVERVIEW'}<span className="card-status-dot" /></span></div>
          <div className="card-chip-row card-depth-mid"><span className="card-chip" aria-hidden="true"><i /><i /><i /></span><Wifi size={24} className="card-contactless" aria-hidden="true" /><span className="card-private-label">{selected ? 'MY EVERYDAY ACCOUNT' : 'YOUR MONEY. YOUR SPACE.'}</span></div>
          <div className="card-balance-block card-depth-high"><span className="card-balance-label">{selected ? selected.name : 'ยอดคงเหลือทั้งหมด'}</span><strong className="card-balance-value">{display(selected?.balance ?? total)}</strong><span className="card-balance-date">{selected ? 'ยอดบัญชีที่ผูกบัตรเดบิต · รายการถึงวันนี้' : 'รวมทุกบัญชี · รายการถึงวันนี้'}</span></div>
          <div className="card-month-totals card-depth-mid"><span><ArrowDownLeft size={16} aria-hidden="true" /><span>รายรับ</span><b>{hidden ? '••••' : `+${money(selected?.income ?? income)}`}</b></span><span><ArrowUpRight size={16} aria-hidden="true" /><span>รายจ่าย</span><b>{hidden ? '••••' : `−${money(selected?.expense ?? expense)}`}</b></span></div>
          <div className="card-footer-row card-depth-low"><span className="card-owner"><small>ACCOUNT HOLDER</small>{owner}</span><span className="card-account-mark">{selected ? <><small>บัญชี{selected.lastFour ? ` •• ${selected.lastFour}` : 'ธนาคาร'}</small><span>DEBIT / DAILY</span></> : <><small>PERSONAL FINANCE</small><span>SMART / EVERYDAY</span></>}</span></div>
        </div>
      </div></div></div>
    </div>
    </div>
    {cards.length > 0 && <div className="card-deck-selector" role="group" aria-label="เลือกบัตรที่แสดง">{options.map(card => <button key={card.id} type="button" aria-pressed={activeId === card.id} onClick={() => choose(card.id)}><span className={`selector-dot ${card.id === 'overview' ? 'overview-palette' : `debit-palette-${cards.findIndex(c => c.id === card.id) % 3}`}`} />{card.name}</button>)}</div>}
    {!cards.length && onManage && <button className="card-empty-add" type="button" onClick={onManage}><Plus size={18} /><span>เพิ่มบัญชีธนาคารเพื่อแสดงบัตรเดบิตด้านหลัง</span></button>}
    <div className="balance-card-tools">
      <button type="button" className="balance-privacy-button" aria-label={hidden ? 'แสดงยอดเงินบนบัตร' : 'ซ่อนยอดเงินบนบัตร'} aria-pressed={hidden} onClick={toggleHidden}>{hidden ? <EyeOff size={18} /> : <Eye size={18} />}<span>{hidden ? 'ยอดเงินถูกซ่อน' : 'ซ่อนยอดเงิน'}</span></button>
      <button type="button" className="card-motion-button" aria-pressed={quiet} onClick={() => { reset(); setQuiet(!quiet) }}>{quiet ? 'เปิดการเอียงอัตโนมัติ' : 'หยุดการเอียงอัตโนมัติ'}</button>
    </div>
    {storageError && <p className="card-storage-warning" role="status">{storageError}</p>}
  </section>
}
