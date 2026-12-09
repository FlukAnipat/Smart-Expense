import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { CalendarDays, ChevronDown, Delete, Repeat2, Wallet } from 'lucide-react'
import { useStore } from '../store'
import type { Draft, Kind, Transaction } from '../types'
import { dateLabel, today, validAmount, validateDraft } from '../lib/finance'
import { entryDefaults, keypadValue, rememberEntry } from '../lib/quick-entry'
import { Modal, Notice } from './ui'
import CategoryIcon, { iconGroup } from './CategoryIcon'

export default function TransactionForm({ transaction, initial, onClose }: {
  transaction?: Transaction; initial?: Partial<Draft>; onClose: () => void
}) {
  const { data, demo, session, save, addTransactions, busy } = useStore()
  const userId = demo ? 'local-demo' : session!.user.id
  const defaults = useRef(entryDefaults(userId, data.accounts, data.categories, data.transactions, initial?.type ?? transaction?.type)).current
  const [type, setType] = useState(initial?.type ?? transaction?.type ?? defaults.type)
  const [amount, setAmount] = useState(String(initial?.amount ?? transaction?.amount ?? ''))
  const [category, setCategory] = useState(initial?.category_id ?? transaction?.category_id ?? defaults.category_id)
  const [account, setAccount] = useState(initial?.account_id ?? transaction?.account_id ?? defaults.account_id)
  const [date, setDate] = useState(initial?.date ?? transaction?.date ?? today())
  const [note, setNote] = useState(initial?.note ?? transaction?.note ?? '')
  const [details, setDetails] = useState(Boolean(transaction || initial?.note))
  const [allCategories, setAllCategories] = useState(false)
  const [nativeTyping, setNativeTyping] = useState(false)
  const [keyboardOpen, setKeyboardOpen] = useState(false)
  const [error, setError] = useState('')
  const [reviewed, setReviewed] = useState(true)
  const submitLock = useRef(false)
  const amountInput = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const usesKeyboard = (element: EventTarget | null) => element instanceof HTMLElement && element.matches('input:not([type="checkbox"]):not([type="radio"]), textarea, select')
  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    let frame = 0
    const resize = () => {
      setKeyboardOpen(window.innerHeight - viewport.height > 140)
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const focused = document.activeElement
        if (focused instanceof HTMLElement && formRef.current?.contains(focused) && usesKeyboard(focused)) {
          focused.scrollIntoView({ block: 'nearest', inline: 'nearest' })
        }
      })
    }
    viewport.addEventListener('resize', resize)
    resize()
    return () => { viewport.removeEventListener('resize', resize); cancelAnimationFrame(frame) }
  }, [])
  const hideKeypad = nativeTyping || keyboardOpen
  const categories = data.categories.filter(c => c.type === type)
  const selectedCategory = categories.find(c => c.id === category)
  const recent = [...data.transactions].sort((a, b) => b.created_at.localeCompare(a.created_at))[0]
  const visibleCategories = allCategories ? categories : [selectedCategory, ...categories.filter(c => c.id !== category)].filter(Boolean).slice(0, 4) as typeof categories
  function changeType(next: Kind) {
    setType(next)
    setCategory(entryDefaults(userId, data.accounts, data.categories, data.transactions, next).category_id)
    setAllCategories(false)
  }
  function repeatLatest() {
    if (!recent) return
    setType(recent.type); setAmount(String(recent.amount)); setCategory(recent.category_id)
    setAccount(recent.account_id); setNote(recent.note); setDate(today()); setError('')
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (submitLock.current) return
    submitLock.current = true; setError('')
    try {
      const draft: Draft = {
        type, amount: validAmount(amount), category_id: category, account_id: account, date, note: note.trim(),
        source: transaction?.source ?? initial?.source ?? 'manual',
        import_key: transaction?.import_key ?? initial?.import_key ?? null,
      }
      validateDraft(draft, data.categories, data.accounts)
      if (transaction) await save('transactions', { ...draft, ...(transaction.needs_review ? {needs_review:!reviewed} : {}) }, transaction.id)
      else await addTransactions([draft], draft.source === 'text' ? 'text' : undefined)
      rememberEntry(userId, type, category, account)
      onClose()
    } catch (e) { setError((e as Error).message) }
    finally { submitLock.current = false }
  }
  return <Modal title={transaction ? 'แก้ไขรายการ' : 'เพิ่มรายการ'} variant="entry" onClose={() => { if (!busy) onClose() }}>
    <form ref={formRef} onSubmit={submit} className="quick-entry-form"
      onFocusCapture={e => setNativeTyping(usesKeyboard(e.target))}
      onBlurCapture={e => setNativeTyping(usesKeyboard(e.relatedTarget))}>
      <div className="entry-scroll"><fieldset disabled={busy} className="entry-main">
        <div className="segmented transaction-tabs" aria-label="ประเภทรายการ">
          <button type="button" aria-pressed={type === 'expense'} className={type === 'expense' ? 'active' : ''} onClick={() => changeType('expense')}>รายจ่าย</button>
          <button type="button" aria-pressed={type === 'income'} className={type === 'income' ? 'active' : ''} onClick={() => changeType('income')}>รายรับ</button>
        </div>
        <label className="entry-amount"><span>จำนวนเงิน</span><div><span>฿</span><input ref={amountInput} aria-label="จำนวนเงิน" inputMode="decimal" autoComplete="off" enterKeyHint="done" type="text" placeholder="0.00" required value={amount} onChange={e => setAmount(e.target.value)} /></div></label>
        <div className="amount-presets" aria-label="จำนวนเงินยอดนิยม">{[50, 100, 500].map(n => <button type="button" key={n} onClick={() => { setAmount(String(n)); amountInput.current?.blur() }}>฿{n}</button>)}<button type="button" className="repeat-latest" disabled={!recent || Boolean(transaction)} onClick={repeatLatest}><Repeat2 size={16} /> ซ้ำรายการล่าสุด</button></div>
        <fieldset className="category-chips"><legend>หมวดหมู่</legend><div>{visibleCategories.map(c => <button key={c.id} type="button" className={category === c.id ? 'selected' : ''} aria-pressed={category === c.id} onClick={() => setCategory(c.id)}><span className={`category-icon-group ${iconGroup(c.name, c.icon)}`}><CategoryIcon name={c.name} icon={c.icon} /></span><small>{c.name}</small></button>)}{categories.length > 4 && <button type="button" className="more-categories" aria-expanded={allCategories} onClick={() => setAllCategories(!allCategories)}><span><ChevronDown size={20} /></span><small>{allCategories ? 'ย่อ' : 'เพิ่มเติม'}</small></button>}</div></fieldset>
        <div className="entry-settings">
          <label className="entry-account"><span><Wallet size={16} /> บัญชี</span><select required value={account} onChange={e => setAccount(e.target.value)}><option value="">เลือกบัญชี</option>{data.accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
          <button className="entry-detail-toggle" type="button" aria-expanded={details} onClick={() => setDetails(!details)}><span><CalendarDays size={16} /> {date === today() ? 'วันนี้' : dateLabel(date)}</span><span>{note ? 'มีบันทึก' : 'โน้ต / วันที่'} <ChevronDown size={16} /></span></button>
          {details && <div className="entry-details"><label>วันที่<input type="date" required min="2000-01-01" max="2100-12-31" value={date} onChange={e => setDate(e.target.value)} /></label><label>รายละเอียด / หมายเหตุ<input maxLength={500} value={note} onChange={e => setNote(e.target.value)} placeholder="เช่น กาแฟตอนเช้า (ไม่บังคับ)" /></label></div>}
        </div>
        {error && <Notice tone="error">{error}</Notice>}
        {transaction?.needs_review && <label className="review-check"><input type="checkbox" checked={reviewed} onChange={e=>setReviewed(e.target.checked)} /> จัดหมวดและตรวจรายการนี้เรียบร้อยแล้ว</label>}
        {!data.accounts.length && <Notice tone="error">เพิ่มบัญชีในหน้า “บัญชีเงิน” ก่อนบันทึก</Notice>}
      </fieldset></div>
      <div className={`entry-bottom ${hideKeypad ? 'native-typing' : ''}`}>
        {!hideKeypad && <div className="number-pad" role="group" aria-label="แป้นตัวเลข">{['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'backspace'].map(key => <button type="button" key={key} disabled={busy} aria-label={key === 'backspace' ? 'ลบตัวเลข' : key === '.' ? 'จุดทศนิยม' : `เลข ${key}`} onClick={() => setAmount(value => keypadValue(value, key))}>{key === 'backspace' ? <Delete size={24} /> : key}</button>)}</div>}
        <div className="entry-save-row" onPointerDown={e => { if (hideKeypad) e.preventDefault() }}><button type="button" className="entry-cancel" disabled={busy} onClick={onClose}>ยกเลิก</button><button type="submit" className="button primary entry-save" disabled={busy || !amount || Number(amount) <= 0 || !category || !account}>{busy ? 'กำลังบันทึก…' : 'บันทึกรายการ'}</button></div>
      </div>
    </form>
  </Modal>
}
