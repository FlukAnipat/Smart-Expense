import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { ArrowDownLeft, ArrowUpRight, Eye, EyeOff, Wifi, Plus, Layers3 } from 'lucide-react'
import { money } from '../lib/finance'
import type { DebitCardView } from '../lib/wallet-cards'
import './BalanceCard.css'

interface Props {
  total: number
  owner: string
  cards: DebitCardView[]
  selectedId: string
  onSelect: (id: string) => void
  onManage?: () => void
}
const PRIVACY_KEY = 'smart-expense-hide-balance-v1'
function readHidden() {
  try { return localStorage.getItem(PRIVACY_KEY) === 'true' } catch { return false }
}

function CardFace({ card, owner, hidden, palette, departing = false }: {
  card: DebitCardView; owner: string; hidden: boolean; palette: string; departing?: boolean
}) {
  return <div className={`balance-card-face ${departing ? 'card-departing-face' : 'balance-card-front'} ${palette}`} data-account={departing ? undefined : card.id}>
    <div className="card-decoration" aria-hidden="true"><i /><i /></div>
    <div className="card-reflection" aria-hidden="true" />
    <div className="card-brand-row card-depth-low"><span className="card-wordmark">smart<span>expense</span><small>MADE FOR YOUR EVERYDAY</small></span><span className="card-type-pill">DEBIT<span className="card-status-dot" /></span></div>
    <div className="card-chip-row card-depth-mid"><span className="card-chip" aria-hidden="true"><i /><i /><i /></span><Wifi size={24} className="card-contactless" aria-hidden="true" /><span className="card-private-label">MY EVERYDAY ACCOUNT</span></div>
    <div className="card-balance-block card-depth-high"><span className={departing ? 'departing-name' : 'card-balance-label'}>{card.name}</span><strong className={departing ? 'departing-balance' : 'card-balance-value'}>{hidden ? '••••••' : money(card.balance)}</strong><span className="card-balance-date">ยอดบัญชีที่ผูกบัตรเดบิต · รายการถึงวันนี้</span></div>
    <div className="card-month-totals card-depth-mid"><span><ArrowDownLeft size={16} aria-hidden="true" /><span>รายรับ</span><b>{hidden ? '••••' : `+${money(card.income)}`}</b></span><span><ArrowUpRight size={16} aria-hidden="true" /><span>รายจ่าย</span><b>{hidden ? '••••' : `−${money(card.expense)}`}</b></span></div>
    <div className="card-footer-row card-depth-low"><span className="card-owner"><small>ACCOUNT HOLDER</small>{owner}</span><span className={departing ? 'departing-account' : 'card-account-mark'}><small>บัญชี{card.lastFour ? ` •• ${card.lastFour}` : 'ธนาคาร'}</small><span>DEBIT / DAILY</span></span></div>
  </div>
}

export default function BalanceCard({ total, owner, cards, selectedId, onSelect, onManage }: Props) {
  const [hidden, setHidden] = useState(readHidden)
  const [quiet, setQuiet] = useState(false)
  const [storageError, setStorageError] = useState('')
  const [switchDirection, setSwitchDirection] = useState<'next' | 'previous' | null>(null)
  const [departing, setDeparting] = useState<DebitCardView | null>(null)
  const [shuffling, setShuffling] = useState(false)
  const switching = useRef(false)
  const queuedSelection = useRef<string | null>(null)
  const gesture = useRef<{ x: number; y: number; scrollY: number; moved: boolean } | null>(null)
  const selected = cards.find(card => card.id === selectedId) ?? cards[0]
  const activeId = selected?.id
  const nextCard = cards[(Math.max(0, cards.findIndex(card => card.id === activeId)) + 1) % cards.length]
  const palette = `debit-palette-${Math.max(0, cards.indexOf(selected)) % 3}`
  const behind = cards.filter(card => card.id !== activeId).slice(0, 2)
  const scene = useRef<HTMLDivElement>(null)
  const frame = useRef(0)
  const pending = useRef({ x: 50, y: 50, rx: 0, ry: 0 })
  const reduced = useRef(false)
  const display = (n: number) => hidden ? '••••••' : money(n)

  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const changed = () => {
      reduced.current = media.matches
      if (media.matches) {
        reset(); setDeparting(null); setShuffling(false)
        switching.current = false; queuedSelection.current = null
      }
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
  }, [activeId])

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
    const start = gesture.current
    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) start.moved = true
    if (reduced.current || switching.current || e.pointerType === 'touch') return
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
    if (!cards.some(card => card.id === id)) return
    if (switching.current) { queuedSelection.current = id; return }
    if (id === activeId) return
    switching.current = !reduced.current
    setShuffling(switching.current)
    setDeparting(reduced.current ? null : selected ?? null)
    setSwitchDirection(cards.findIndex(card => card.id === id) > cards.findIndex(card => card.id === activeId) ? 'next' : 'previous')
    reset()
    onSelect(id)
  }
  function finishShuffle() {
    switching.current = false
    setShuffling(false); setDeparting(null)
    const queued = queuedSelection.current
    queuedSelection.current = null
    if (queued && queued !== activeId) choose(queued)
  }
  function cycle() {
    if (cards.length < 2) return
    const current = queuedSelection.current ?? activeId
    choose(cards[(Math.max(0, cards.findIndex(card => card.id === current)) + 1) % cards.length].id)
  }
  return <section className="balance-card-widget" aria-label="บัตรยอดคงเหลือ">
    <div className="wallet-total"><div><span>ยอดเงินรวมทุกบัตร</span><small>{cards.length} บัญชีธนาคาร · รายการถึงวันนี้</small></div><strong className="wallet-total-value">{display(total)}</strong></div>
    <div className="card-deck-heading"><div><span className="card-deck-eyebrow">YOUR PERSONAL WALLET</span><h2><Layers3 size={17} /> บัตรและบัญชีของฉัน <small>{cards.length} บัญชีธนาคาร</small></h2></div>{onManage && <button type="button" className="card-manage-button" onClick={onManage}><Plus size={16} /><span>เพิ่ม / จัดการบัตร</span></button>}</div>
    {selected && <div className={`balance-card-deck ${behind.length ? 'has-stacked-cards' : ''} ${switchDirection ? `shuffle-${switchDirection}` : ''}`}>
      {behind.length > 0 && <div className={`card-stack-peeks peek-count-${behind.length}`}>
        {behind.map((card, index) => <button key={card.id} type="button"
          className={`card-stack-peek peek-position-${index} debit-palette-${cards.findIndex(c => c.id === card.id) % 3}`}
          aria-label={`เปิดบัตร ${card.name}`} onClick={() => choose(card.id)}>
          <span className="peek-identity"><span className="peek-dot" /><strong>{card.name}</strong></span>
          <span className="peek-caption">DEBIT{card.lastFour && <span> · •• {card.lastFour}</span>}<ArrowUpRight size={15} /></span>
        </button>)}
      </div>}
    <div className={`balance-3d-scene overview-balance ${quiet ? 'motion-quiet' : ''}`} ref={scene}
      data-active="false" data-visible="true" data-shuffling={shuffling} aria-busy={shuffling}
      role={cards.length > 1 ? 'button' : undefined} tabIndex={cards.length > 1 ? 0 : undefined}
      aria-label={cards.length > 1 ? `บัตร ${selected.name} แตะเพื่อสลับไปบัตร ${nextCard.name}` : undefined}
      onPointerDown={e => { gesture.current = { x: e.clientX, y: e.clientY, scrollY: window.scrollY, moved: false } }}
      onPointerMove={move} onPointerLeave={reset} onPointerCancel={() => { gesture.current = null; reset() }}
      onPointerUp={e => { if (e.pointerType !== 'mouse') reset() }}
      onClick={e => {
        const start = gesture.current
        gesture.current = null
        if (e.detail !== 0 && (!start || start.moved || Math.abs(window.scrollY - start.scrollY) > 5)) return
        cycle()
      }}
      onKeyDown={e => { if ((e.key === 'Enter' || e.key === ' ') && cards.length > 1) { e.preventDefault(); if (!e.repeat) cycle() } }}>
      <div className="balance-card-float"><div className="balance-card-tilt">
      {departing && departing.id !== activeId && <div key={`departing-${activeId}`} className="card-shuffle-outgoing" aria-hidden="true" inert>
        <CardFace card={departing} owner={owner} hidden={hidden} departing palette={`debit-palette-${Math.max(0, cards.findIndex(card => card.id === departing.id)) % 3}`} />
      </div>}
      <div key={activeId} className={`balance-card-rotator ${switchDirection ? `card-switch card-switch-${switchDirection}` : ''}`}
        onAnimationEnd={event => { if (event.target === event.currentTarget) finishShuffle() }}>
        <CardFace card={selected} owner={owner} hidden={hidden} palette={palette} />
      </div></div></div>
    </div>
    </div>}
    {cards.length > 0 && <div className="card-deck-selector" role="group" aria-label="เลือกบัตรที่แสดง">{cards.map((card, index) => <button key={card.id} type="button" aria-pressed={activeId === card.id} onClick={() => choose(card.id)}><span className={`selector-dot debit-palette-${index % 3}`} />{card.name}</button>)}</div>}
    {!cards.length && onManage && <button className="card-empty-add" type="button" onClick={onManage}><Plus size={18} /><span>เพิ่มบัญชีธนาคารเพื่อแสดงบัตรเดบิตด้านหลัง</span></button>}
    <div className="balance-card-tools">
      <button type="button" className="balance-privacy-button" aria-label={hidden ? 'แสดงยอดเงินบนบัตร' : 'ซ่อนยอดเงินบนบัตร'} aria-pressed={hidden} onClick={toggleHidden}>{hidden ? <EyeOff size={18} /> : <Eye size={18} />}<span>{hidden ? 'ยอดเงินถูกซ่อน' : 'ซ่อนยอดเงิน'}</span></button>
      {selected && <button type="button" className="card-motion-button" aria-pressed={quiet} onClick={() => { reset(); setQuiet(!quiet) }}>{quiet ? 'เปิดการเอียงอัตโนมัติ' : 'หยุดการเอียงอัตโนมัติ'}</button>}
    </div>
    {storageError && <p className="card-storage-warning" role="status">{storageError}</p>}
  </section>
}
