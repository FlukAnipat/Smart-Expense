import { useEffect, useRef, useState, useId } from 'react'
import type { ReactNode } from 'react'
import { X, AlertCircle, LoaderCircle, Trash2, Pencil, ArrowDownLeft, ArrowUpRight, Inbox } from 'lucide-react'
import { createPortal } from 'react-dom'
import { useStore } from '../store'
import type { Transaction } from '../types'
import { dateLabel, money } from '../lib/finance'

export function Modal({ title, children, onClose, wide = false }: {
  title: string; children: ReactNode; onClose: () => void; wide?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    ref.current?.focus()
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') close.current()
      if (e.key !== 'Tab') return
      const focusable = ref.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex="0"]')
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
  return createPortal(<div className="modal-overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
    <div className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} ref={ref}>
      <div className="modal-heading"><h2 id={titleId}>{title}</h2><button className="icon-button" aria-label="ปิดหน้าต่าง" onClick={onClose}><X size={20} /></button></div>
      {children}
    </div>
  </div>, document.body)
}
export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'error' | 'success' }) {
  return <div className={`notice ${tone}`} role={tone === 'error' ? 'alert' : 'status'}><AlertCircle size={18} /><div>{children}</div></div>
}
export function Submit({ children, busy }: { children: ReactNode; busy: boolean }) {
  return <button type="submit" className="button primary" disabled={busy}>{busy && <LoaderCircle className="spin" size={17} />}{busy ? 'กำลังบันทึก…' : children}</button>
}
export function Empty({ title = 'ยังไม่มีรายการ', detail = 'เริ่มบันทึกรายการแรก แล้วดูภาพรวมการเงินของคุณได้ที่นี่', action }: {
  title?: string; detail?: string; action?: ReactNode
}) {
  return <div className="empty"><div className="empty-icon"><Inbox size={28} /></div><h3>{title}</h3><p>{detail}</p>{action}</div>
}
export function ConfirmDelete({ title, onConfirm, onClose }: { title: string; onConfirm: () => Promise<void>; onClose: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return <Modal title="ยืนยันการลบ" onClose={() => { if (!busy) onClose() }}>
    <p className="muted">ต้องการลบ “{title}” หรือไม่? การลบไม่สามารถย้อนกลับได้</p>
    {error && <Notice tone="error">{error}</Notice>}
    <div className="form-actions"><button className="button secondary" disabled={busy} onClick={onClose}>ยกเลิก</button>
      <button className="button danger" disabled={busy} onClick={async () => {
        setBusy(true); setError('')
        try { await onConfirm(); onClose() } catch (e) { setError((e as Error).message); setBusy(false) }
      }}>{busy ? 'กำลังลบ…' : 'ลบข้อมูล'}</button></div>
  </Modal>
}
export function TransactionList({ rows, onEdit, compact = false }: { rows: Transaction[]; onEdit: (t: Transaction) => void; compact?: boolean }) {
  const { data, remove } = useStore()
  const [deleting, setDeleting] = useState<Transaction | null>(null)
  if (!rows.length) return <Empty />
  return <>
    <div className="transaction-list">{rows.map(t => {
      const category = data.categories.find(c => c.id === t.category_id)
      const account = data.accounts.find(a => a.id === t.account_id)
      return <div className="transaction-row" key={t.id}>
        <div className={`transaction-symbol ${t.type}`} style={{ backgroundColor: `${category?.color ?? '#888888'}20`, color: category?.color }}>
          {t.type === 'income' ? <ArrowDownLeft size={20} /> : <ArrowUpRight size={20} />}
        </div>
        <button className="transaction-description" onClick={() => onEdit(t)} aria-label={`แก้ไข ${t.note || category?.name}`}>
          <strong>{t.note || category?.name || 'รายการ'}</strong>
          <span>{category?.name} <span className="dot-separator">·</span> {account?.name}</span>
        </button>
        <div className="transaction-date">{dateLabel(t.date)}{t.source !== 'manual' && <small>{({ csv: 'CSV', text: 'ข้อความ', recurring: 'รายการประจำ' })[t.source]}</small>}</div>
        <strong className={`transaction-amount ${t.type}`}>{t.type === 'income' ? '+' : '−'}{money(t.amount)}</strong>
        {!compact && <div className="row-actions">
          <button className="icon-button" aria-label={`แก้ไข ${t.note}`} onClick={() => onEdit(t)}><Pencil size={16} /></button>
          <button className="icon-button delete" aria-label={`ลบ ${t.note}`} onClick={() => setDeleting(t)}><Trash2 size={16} /></button>
        </div>}
      </div>
    })}</div>
    {deleting && <ConfirmDelete title={deleting.note || 'รายการนี้'} onClose={() => setDeleting(null)} onConfirm={() => remove('transactions', deleting.id)} />}
  </>
}
