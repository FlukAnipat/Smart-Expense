import { useEffect, useRef, useState, useId } from 'react'
import type { ReactNode } from 'react'
import { X, LoaderCircle, Trash2, Pencil, Inbox, MoreHorizontal, ArrowDownLeft, ArrowUpRight, TriangleAlert, LogOut, RefreshCw } from 'lucide-react'
import { createPortal } from 'react-dom'
import { useStore } from '../store'
import type { Transaction } from '../types'
import { dateLabel, money } from '../lib/finance'
import CategoryIcon, { iconGroup } from './CategoryIcon'
import SwipeTransaction from './SwipeTransaction'
import { alertIcons } from './notifications/Notifications'
import type { AlertTone } from './notifications/Notifications'

export function Modal({ title, children, onClose, wide = false, variant, headingIcon, descriptionId }: {
  title: string; children: ReactNode; onClose: () => void; wide?: boolean; variant?: 'entry' | 'confirmation'; headingIcon?: ReactNode; descriptionId?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const viewport = window.visualViewport
    const overlay = ref.current?.parentElement
    if (!viewport || !overlay) return
    const resize = () => {
      overlay.style.setProperty('--dialog-viewport-height', `${viewport.height}px`)
      overlay.style.setProperty('--dialog-offset-top', `${viewport.offsetTop}px`)
    }
    resize()
    viewport.addEventListener('resize', resize)
    viewport.addEventListener('scroll', resize)
    return () => {
      viewport.removeEventListener('resize', resize)
      viewport.removeEventListener('scroll', resize)
    }
  }, [])
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    ref.current?.focus()
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') close.current()
      if (e.key !== 'Tab') return
      const focusable = [...(ref.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex="0"]') ?? [])].filter(el => el.getClientRects().length > 0)
      if (!focusable?.length) { e.preventDefault(); return }
      const first = focusable[0], last = focusable[focusable.length - 1]
      if (e.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) {
        e.preventDefault(); last.focus()
      } else if (!e.shiftKey && (document.activeElement === last || document.activeElement === ref.current)) {
        e.preventDefault(); first.focus()
      }
    }
    document.addEventListener('keydown', key)
    return () => { document.body.style.overflow = overflow; document.removeEventListener('keydown', key); previous?.focus() }
  }, [])
  return createPortal(<div className={`modal-overlay ${variant === 'entry' ? 'entry-overlay' : ''}`} onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
    <div className={`modal ${wide ? 'modal-wide' : ''} ${variant === 'entry' ? 'entry-sheet' : ''} ${variant === 'confirmation' ? 'confirmation-dialog' : ''}`} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId} tabIndex={-1} ref={ref}>
      <div className="modal-heading">{headingIcon}<h2 id={titleId}>{title}</h2><button type="button" className="icon-button" aria-label="ปิดหน้าต่าง" onClick={onClose}><X size={20} /></button></div>
      {children}
    </div>
  </div>, document.body)
}
export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: AlertTone }) {
  const Icon = alertIcons[tone]
  return <div className={`notice ${tone}`} role={tone === 'error' ? 'alert' : 'status'} aria-atomic="true"><Icon className="notice-icon" size={18} aria-hidden="true" /><div className="notice-content">{children}</div></div>
}
export function Submit({ children, busy, busyLabel = 'กำลังบันทึก…' }: { children: ReactNode; busy: boolean; busyLabel?: string }) {
  return <button type="submit" className="button primary" disabled={busy} aria-busy={busy}>{busy && <LoaderCircle className="spin" size={17} />}{busy ? busyLabel : children}</button>
}
export function Empty({ title = 'ยังไม่มีรายการ', detail = 'เริ่มบันทึกรายการแรก แล้วดูภาพรวมการเงินของคุณได้ที่นี่', action }: {
  title?: string; detail?: string; action?: ReactNode
}) {
  return <div className="empty"><div className="empty-icon"><Inbox size={28} /></div><h3>{title}</h3><p>{detail}</p>{action}</div>
}
export function ConfirmDelete({ title, onConfirm, onClose, actionLabel = 'ลบข้อมูล', dialogTitle = 'ยืนยันการลบ', description }: {
  title: string; onConfirm: () => Promise<void>; onClose: () => void; actionLabel?: string; dialogTitle?: string; description?: string
}) {
  return <ConfirmAction title={dialogTitle} actionLabel={actionLabel} destructive onConfirm={onConfirm} onClose={onClose}
    description={description ?? <>ต้องการลบ “{title}” หรือไม่?<small>การลบนี้ไม่สามารถย้อนกลับได้</small></>} />
}
export function ConfirmAction({ title, description, actionLabel, onConfirm, onClose, destructive = false, intent = 'warning' }: {
  title: string; description: ReactNode; actionLabel: string; onConfirm: () => Promise<void>; onClose: () => void; destructive?: boolean; intent?: 'warning' | 'logout' | 'update'
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const lock = useRef(false)
  const descriptionId = useId()
  const Icon = destructive ? Trash2 : intent === 'logout' ? LogOut : intent === 'update' ? RefreshCw : TriangleAlert
  return <Modal title={title} variant="confirmation" descriptionId={descriptionId} onClose={() => { if (!lock.current) onClose() }}
    headingIcon={<span className={`confirmation-symbol confirmation-${destructive ? 'danger' : intent}`}><Icon size={22} aria-hidden="true" /></span>}>
    <p className="confirmation-description" id={descriptionId}>{description}</p>
    {error && <Notice tone="error">{error}</Notice>}
    <div className="form-actions confirmation-actions"><button type="button" className="button secondary" disabled={busy} onClick={onClose}>ยกเลิก</button>
      <button type="button" className={`button ${destructive ? 'danger' : 'primary'}`} disabled={busy} onClick={async () => {
        if (lock.current) return
        lock.current = true
        setBusy(true); setError('')
        try { await onConfirm(); onClose() } catch (e) { setError((e as Error).message); setBusy(false) }
        finally { lock.current = false }
      }}>{busy ? 'กำลังดำเนินการ…' : actionLabel}</button></div>
  </Modal>
}
export function TransactionList({ rows, onEdit, compact = false, onAdd }: { rows: Transaction[]; onEdit: (t: Transaction) => void; compact?: boolean; onAdd?: () => void }) {
  const { data, deleteTransaction, busy } = useStore()
  const [revealed, setRevealed] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<Transaction | null>(null)
  function erase(t: Transaction) {
    setRevealed(null)
    setDeleting(t)
  }
  if (!rows.length) return <Empty title="เพิ่มรายการแรกของคุณ" detail="เริ่มจากกาแฟหนึ่งแก้ว หรือรายรับวันนี้ก็ได้" action={onAdd && <button className="button primary" onClick={onAdd}>เพิ่มรายการ</button>} />
  return <>
    {deleting && <ConfirmAction title="ยืนยันการลบรายการ" actionLabel="ลบรายการ" destructive
      description={<>ต้องการลบ “{deleting.note || data.categories.find(c => c.id === deleting.category_id)?.name || 'รายการรับ–จ่าย'}” จำนวน {money(deleting.amount)} บาท หรือไม่?<small>ยอดบัญชีและรายงานจะเปลี่ยนตามรายการที่ลบ หลังลบยังสามารถกดย้อนกลับได้</small></>}
      onClose={() => setDeleting(null)} onConfirm={() => deleteTransaction(deleting)} />}
    <div className="transaction-list">{rows.map(t => {
      const category = data.categories.find(c => c.id === t.category_id)
      return <SwipeTransaction key={t.id} label={t.note || category?.name || 'รายการ'} disabled={busy} open={revealed === t.id} onOpen={value => setRevealed(value ? t.id : null)} onDelete={() => void erase(t)}><div className="transaction-row">
        <div className={`transaction-symbol category-icon-group ${t.type === 'income' ? 'income' : iconGroup(category?.name ?? '', category?.icon)}`}>
          <CategoryIcon name={category?.name || ''} icon={category?.icon} />
        </div>
        <button className="transaction-description" onClick={() => onEdit(t)} aria-label={`แก้ไข ${t.note || category?.name}`}>
          <strong>{t.note || category?.name || 'รายการ'}</strong>
          <span>{category?.name} <span className="dot-separator">·</span> {dateLabel(t.date)}</span>
        </button>
        <div className="transaction-date">{dateLabel(t.date)}{t.source !== 'manual' && <small>{({ csv: 'CSV', text: 'ข้อความ', recurring: 'รายการประจำ' })[t.source]}</small>}</div>
        <strong className={`transaction-amount ${t.type}`}>{t.type === 'income' ? <ArrowDownLeft size={14} strokeWidth={1.75} aria-label="รายรับ" /> : <ArrowUpRight size={14} strokeWidth={1.75} aria-label="รายจ่าย" />}<span>{t.type === 'income' ? '+' : '−'}{money(t.amount)}</span></strong>
        {!compact && <div className="row-actions">
          <button className="icon-button" aria-label={`แก้ไข ${t.note}`} onClick={() => onEdit(t)}><Pencil size={16} /></button>
          <button className="icon-button delete direct-delete" disabled={busy} aria-label={`ลบ ${t.note}`} onClick={() => void erase(t)}><Trash2 size={16} /></button>
        </div>}
        <button className="icon-button transaction-more" aria-label={`ตัวเลือก ${t.note || category?.name}`} aria-expanded={revealed === t.id} onClick={() => setRevealed(revealed === t.id ? null : t.id)}><MoreHorizontal size={18} /></button>
      </div></SwipeTransaction>
    })}</div>
  </>
}
