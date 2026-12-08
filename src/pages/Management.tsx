import { useState } from 'react'
import type { FormEvent } from 'react'
import { Plus, Pencil, Trash2, Wallet, Repeat2, Play, Pause } from 'lucide-react'
import { useStore } from '../store'
import type { Account, Budget, Category, Kind } from '../types'
import { balance, money, monthLabel, today, validAmount, validDate } from '../lib/finance'
import { ConfirmDelete, Empty, Modal, Notice, Submit } from '../components/ui'
import { BudgetProgress } from './Overview'
import MonthPicker from '../components/MonthPicker'

type DeleteTarget = { table: 'accounts' | 'categories' | 'budgets' | 'recurring_transactions'; id: string; name: string }
const COLORS = ['#176b52', '#edaa69', '#729fdb', '#ba92cc', '#e18791', '#60b2a1', '#a4abb7']
function ColorSelect({ value, onChange }: { value: string; onChange: (s: string) => void }) {
  return <fieldset className="color-picker"><legend>สี</legend>{COLORS.map(c => <button key={c} type="button" aria-label={`สี ${c}`} aria-pressed={value === c} className={value === c ? 'selected' : ''} style={{ background: c }} onClick={() => onChange(c)} />)}</fieldset>
}
export function Wallets() {
  const { data, save, remove, busy } = useStore()
  const [editing, setEditing] = useState<Account | 'new' | null>(null)
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('0')
  const [color, setColor] = useState(COLORS[0])
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null)
  const open = (a?: Account) => { setEditing(a ?? 'new'); setName(a?.name ?? ''); setAmount(String(a?.initial_balance ?? 0)); setColor(a?.color ?? COLORS[0]); setError('') }
  async function submit(e: FormEvent) {
    e.preventDefault(); setError('')
    try {
      if (!name.trim()) throw new Error('กรุณาระบุชื่อบัญชี')
      await save('accounts', { name: name.trim(), initial_balance: validAmount(amount, true), color }, editing && editing !== 'new' ? editing.id : undefined)
      setEditing(null)
    } catch (e) { setError((e as Error).message) }
  }
  return <>
    <div className="page-heading"><div><span className="eyebrow">A HOME FOR YOUR MONEY</span><h1>บัญชีเงินของฉัน</h1><p>แยกบัญชีเงินสดและธนาคาร เพื่อเห็นยอดคงเหลือชัดเจน</p></div><button className="button primary" onClick={() => open()}><Plus size={18} /> เพิ่มบัญชี</button></div>
    <Notice>ยอดคงเหลือคำนวณจากยอดตั้งต้น + รายรับ − รายจ่าย ถึงวันนี้ ไม่ได้ดึงยอดจากธนาคารอัตโนมัติ ขณะนี้ยังไม่รองรับรายการโอนระหว่างบัญชี</Notice>
    <div className="wallet-grid">{data.accounts.map(a => <section className="wallet-card" key={a.id} style={{ borderTopColor: a.color }}>
      <div className="wallet-top"><span className="wallet-symbol" style={{ background: `${a.color}18`, color: a.color }}><Wallet size={24} /></span><div className="row-actions"><button className="icon-button" aria-label={`แก้ไขบัญชี ${a.name}`} onClick={() => open(a)}><Pencil size={17} /></button><button className="icon-button delete" aria-label={`ลบบัญชี ${a.name}`} onClick={() => setDeleting({ table: 'accounts', id: a.id, name: a.name })}><Trash2 size={17} /></button></div></div>
      <h2>{a.name}</h2><span className="muted">ยอดคงเหลือ ณ วันนี้</span><strong className="wallet-balance">{money(balance(a, data.transactions.filter(t => t.date <= today())))}</strong><footer>ยอดตั้งต้น {money(a.initial_balance)} <span>{data.transactions.filter(t => t.account_id === a.id).length} รายการ</span></footer>
    </section>)}</div>
    {!data.accounts.length && <Empty title="ยังไม่มีบัญชีเงิน" action={<button className="button primary" onClick={() => open()}>เพิ่มบัญชีแรก</button>} />}
    {editing && <Modal title={editing === 'new' ? 'เพิ่มบัญชีเงิน' : 'แก้ไขบัญชีเงิน'} onClose={() => { if (!busy) setEditing(null) }}><form onSubmit={submit}>
      <label>ชื่อบัญชี<input required maxLength={80} value={name} onChange={e => setName(e.target.value)} placeholder="เช่น เงินสด, บัญชีเงินเดือน" /></label>
      <label>ยอดเงินตั้งต้น (บาท)<input required inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></label><p className="fine-print">ใส่ยอดก่อนเริ่มบันทึกในระบบ เปลี่ยนค่านี้จะมีผลต่อยอดคงเหลือทั้งหมด รองรับยอดติดลบ</p>
      <ColorSelect value={color} onChange={setColor} />{error && <Notice tone="error">{error}</Notice>}<div className="form-actions"><Submit busy={busy}>บันทึกบัญชี</Submit></div>
    </form></Modal>}
    {deleting && <ConfirmDelete title={deleting.name} onClose={() => setDeleting(null)} onConfirm={() => remove(deleting.table, deleting.id)} />}
  </>
}
export function Categories() {
  const { data, save, remove, busy } = useStore()
  const [editing, setEditing] = useState<Category | 'new' | null>(null)
  const [name, setName] = useState('')
  const [type, setType] = useState<Kind>('expense')
  const [color, setColor] = useState(COLORS[0])
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState<Category | null>(null)
  const open = (c?: Category) => { setEditing(c ?? 'new'); setName(c?.name ?? ''); setType(c?.type ?? 'expense'); setColor(c?.color ?? COLORS[0]); setError('') }
  return <>
    <div className="page-heading"><div><span className="eyebrow">ORGANIZE YOUR EVERYDAY</span><h1>หมวดหมู่</h1><p>จัดกลุ่มรายการในแบบที่เหมาะกับคุณ</p></div><button className="button primary" onClick={() => open()}><Plus size={18} /> เพิ่มหมวดหมู่</button></div>
    <div className="two-columns">{(['expense', 'income'] as const).map(kind => <section className="panel" key={kind}><div className="panel-heading"><h2>หมวดหมู่{kind === 'expense' ? 'รายจ่าย' : 'รายรับ'}</h2><span className="tiny-badge">{data.categories.filter(c => c.type === kind).length} หมวดหมู่</span></div>
      {data.categories.filter(c => c.type === kind).map(c => <div className="category-row" key={c.id}><span className="category-dot" style={{ background: `${c.color}22` }}><span className="color-dot" style={{ background: c.color }} /></span><strong>{c.name}</strong><button className="icon-button" aria-label={`แก้ไขหมวดหมู่ ${c.name}`} onClick={() => open(c)}><Pencil size={16} /></button><button className="icon-button delete" aria-label={`ลบหมวดหมู่ ${c.name}`} onClick={() => setDeleting(c)}><Trash2 size={16} /></button></div>)}
    </section>)}</div>
    {editing && <Modal title={editing === 'new' ? 'เพิ่มหมวดหมู่' : 'แก้ไขหมวดหมู่'} onClose={() => { if (!busy) setEditing(null) }}><form onSubmit={async e => {
      e.preventDefault(); setError('')
      try {
        if (!name.trim()) throw new Error('กรุณาระบุชื่อหมวดหมู่')
        await save('categories', { name: name.trim(), type, color }, editing !== 'new' ? editing.id : undefined); setEditing(null)
      } catch (e) { setError((e as Error).message) }
    }}><label>ชื่อหมวดหมู่<input maxLength={80} required value={name} onChange={e => setName(e.target.value)} /></label><label>ประเภท<select value={type} disabled={editing !== 'new'} onChange={e => setType(e.target.value as Kind)}><option value="expense">รายจ่าย</option><option value="income">รายรับ</option></select></label><ColorSelect value={color} onChange={setColor} />{error && <Notice tone="error">{error}</Notice>}<div className="form-actions"><Submit busy={busy}>บันทึกหมวดหมู่</Submit></div></form></Modal>}
    {deleting && <ConfirmDelete title={deleting.name} onClose={() => setDeleting(null)} onConfirm={() => remove('categories', deleting.id)} />}
  </>
}
export function Budgets({ month, setMonth }: { month: string; setMonth: (m: string) => void }) {
  const { data, save, remove, busy } = useStore()
  const [editing, setEditing] = useState<Budget | 'new' | null>(null)
  const [category, setCategory] = useState('')
  const [amount, setAmount] = useState('')
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState<Budget | null>(null)
  const open = (b?: Budget) => { setEditing(b ?? 'new'); setCategory(b?.category_id ?? ''); setAmount(String(b?.amount ?? '')); setError('') }
  const budgets = data.budgets.filter(b => b.month.startsWith(month))
  return <>
    <div className="page-heading"><div><span className="eyebrow">MAKE ROOM FOR WHAT MATTERS</span><h1>งบประมาณ</h1><p>วางแผนรายจ่าย ให้เงินพอสำหรับสิ่งที่สำคัญ</p></div><div className="heading-actions"><MonthPicker month={month} setMonth={setMonth} label="เดือนงบประมาณ" /><button className="button primary" onClick={() => open()}><Plus size={18} /> ตั้งงบประมาณ</button></div></div>
    <section className="panel"><div className="panel-heading"><h2>{monthLabel(month)}</h2><span className="tiny-badge">{budgets.length} หมวดหมู่</span></div><BudgetProgress month={month} /></section>
    {budgets.length > 0 && <section className="panel"><div className="panel-heading"><h2>จัดการงบประมาณ</h2></div>{budgets.map(b => <div className="category-row" key={b.id}><strong>{data.categories.find(c => c.id === b.category_id)?.name}</strong><span>{money(b.amount)}</span><button className="icon-button" aria-label="แก้ไขงบประมาณ" onClick={() => open(b)}><Pencil size={16} /></button><button className="icon-button delete" aria-label="ลบงบประมาณ" onClick={() => setDeleting(b)}><Trash2 size={16} /></button></div>)}</section>}
    {editing && <Modal title={`${editing === 'new' ? 'ตั้ง' : 'แก้ไข'}งบประมาณ ${monthLabel(month)}`} onClose={() => { if (!busy) setEditing(null) }}><form onSubmit={async e => {
      e.preventDefault(); setError('')
      try {
        if (!data.categories.some(c => c.id === category && c.type === 'expense')) throw new Error('กรุณาเลือกหมวดหมู่รายจ่าย')
        await save('budgets', { category_id: category, month: `${month}-01`, amount: validAmount(amount) }, editing !== 'new' ? editing.id : undefined)
        setEditing(null)
      } catch (e) { setError((e as Error).message) }
    }}><label>หมวดหมู่<select required value={category} onChange={e => setCategory(e.target.value)}><option value="">เลือกหมวดหมู่</option>{data.categories.filter(c => c.type === 'expense').map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>งบประมาณ (บาท)<input inputMode="decimal" required value={amount} onChange={e => setAmount(e.target.value)} placeholder="เช่น 5000" /></label>{error && <Notice tone="error">{error}</Notice>}<div className="form-actions"><Submit busy={busy}>บันทึกงบประมาณ</Submit></div></form></Modal>}
    {deleting && <ConfirmDelete title="งบประมาณนี้" onClose={() => setDeleting(null)} onConfirm={() => remove('budgets', deleting.id)} />}
  </>
}
export function RecurringPage() {
  const { data, save, remove, runRecurring, busy } = useStore()
  const [open, setOpen] = useState(false)
  const [type, setType] = useState<Kind>('expense')
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState('')
  const [account, setAccount] = useState(data.accounts[0]?.id ?? '')
  const [date, setDate] = useState(today())
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null)
  const due = data.recurring_transactions.filter(r => r.active && r.next_due <= today()).length
  const act = async (fn: () => Promise<void>) => {
    setError(''); setMessage('')
    try { await fn() } catch (e) { setError((e as Error).message) }
  }
  return <>
    <div className="page-heading"><div><span className="eyebrow">LESS REPETITION, MORE LIVING</span><h1>รายการประจำ</h1><p>ค่าเช่า เงินเดือน และรายการรายเดือนที่ไม่ต้องพิมพ์ซ้ำ</p></div><button className="button primary" onClick={() => { setOpen(true); setError('') }}><Plus size={18} /> เพิ่มรายการประจำ</button></div>
    <Notice>รายการประจำทำงานเมื่อคุณกด “บันทึกรายการที่ถึงกำหนด” ไม่ได้ทำงานเบื้องหลังขณะปิดเว็บ วันที่ 29–31 จะเลื่อนไปวันสุดท้ายของเดือนสั้น และกลับวันเดิมในเดือนถัดไป</Notice>
    <div className="recurring-bar"><span><Repeat2 size={20} /> ถึงกำหนด {due} กฎรายการ</span><button className="button primary" disabled={busy || !due} onClick={() => void act(async () => { const count = await runRecurring(); setMessage(`บันทึก ${count} รายการแล้ว (สูงสุด 120 งวดต่อกฎ/ครั้ง)`) })}><Play size={16} /> บันทึกรายการที่ถึงกำหนด</button></div>
    {error && !open && <Notice tone="error">{error}</Notice>}{message && <Notice tone="success">{message}</Notice>}
    <section className="panel">{!data.recurring_transactions.length ? <Empty title="ยังไม่มีรายการประจำ" detail="เพิ่มค่าใช้จ่ายหรือรายรับที่เกิดซ้ำทุกเดือน" /> : data.recurring_transactions.map(r => <div className="recurring-row" key={r.id}>
      <span className="wallet-symbol"><Repeat2 size={22} /></span><div className="recurring-description"><strong>{r.note || data.categories.find(c => c.id === r.category_id)?.name}</strong><small>ครั้งถัดไป {r.next_due} · {data.accounts.find(a => a.id === r.account_id)?.name}</small></div><strong className={r.type === 'income' ? 'positive' : 'negative'}>{r.type === 'income' ? '+' : '−'}{money(r.amount)}</strong><button className="icon-button" disabled={busy} aria-label={r.active ? 'หยุดรายการประจำ' : 'เปิดรายการประจำ'} onClick={() => void act(() => save('recurring_transactions', { active: !r.active }, r.id))}>{r.active ? <Pause size={17} /> : <Play size={17} />}</button><button className="icon-button delete" aria-label="ลบรายการประจำ" onClick={() => setDeleting({ table: 'recurring_transactions', id: r.id, name: r.note || 'รายการประจำ' })}><Trash2 size={17} /></button>
    </div>)}</section>
    {open && <Modal title="เพิ่มรายการประจำรายเดือน" onClose={() => { if (!busy) setOpen(false) }}><form onSubmit={async e => {
      e.preventDefault(); setError('')
      try {
        if (!validDate(date)) throw new Error('วันที่ไม่ถูกต้อง')
        if (!data.categories.some(c => c.id === category && c.type === type) || !data.accounts.some(a => a.id === account)) throw new Error('กรุณาเลือกหมวดหมู่และบัญชี')
        await save('recurring_transactions', {
          type, amount: validAmount(amount), category_id: category, account_id: account,
          start_date: date, next_due: date, note: note.trim(), active: true,
        })
        setOpen(false); setAmount(''); setNote(''); setCategory('')
      } catch (e) { setError((e as Error).message) }
    }}><label>ประเภท<select value={type} onChange={e => { setType(e.target.value as Kind); setCategory('') }}><option value="expense">รายจ่าย</option><option value="income">รายรับ</option></select></label><label>จำนวนเงิน<input inputMode="decimal" required value={amount} onChange={e => setAmount(e.target.value)} /></label><div className="form-grid"><label>หมวดหมู่<select required value={category} onChange={e => setCategory(e.target.value)}><option value="">เลือกหมวดหมู่</option>{data.categories.filter(c => c.type === type).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>บัญชี<select required value={account} onChange={e => setAccount(e.target.value)}><option value="">เลือกบัญชี</option>{data.accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label></div><label>เริ่มวันที่<input type="date" min="2000-01-01" max="2100-12-31" required value={date} onChange={e => setDate(e.target.value)} /></label><label>หมายเหตุ<input maxLength={500} value={note} onChange={e => setNote(e.target.value)} placeholder="เช่น ค่าเช่าห้อง" /></label>{error && <Notice tone="error">{error}</Notice>}<div className="form-actions"><Submit busy={busy}>บันทึกกฎรายการประจำ</Submit></div></form></Modal>}
    {deleting && <ConfirmDelete title={deleting.name} onClose={() => setDeleting(null)} onConfirm={() => remove(deleting.table, deleting.id)} />}
  </>
}
