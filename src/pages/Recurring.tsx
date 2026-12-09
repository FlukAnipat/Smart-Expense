import { useState } from 'react'
import { Plus, Repeat2, Play, Pause, Trash2 } from 'lucide-react'
import { useStore } from '../store'
import type { Kind } from '../types'
import { money, today, validAmount, validDate } from '../lib/finance'
import { ConfirmAction, ConfirmDelete, Empty, Modal, Notice, Submit } from '../components/ui'

export default function Recurring() {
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
  const [confirmRun, setConfirmRun] = useState(false)
  const [deleting, setDeleting] = useState<{ id: string; name: string } | null>(null)
  const due = data.recurring_transactions.filter(r => r.active && r.next_due <= today()).length
  const act = async (fn: () => Promise<void>) => {
    setError(''); setMessage('')
    try { await fn() } catch (e) { setError((e as Error).message) }
  }
  return <>
    <div className="page-heading"><div><h1>รายการประจำ</h1></div><button className="button primary" onClick={() => { setOpen(true); setError('') }}><Plus size={18} /> เพิ่มรายการประจำ</button></div>
    <Notice>รายการประจำทำงานเมื่อคุณกด “บันทึกรายการที่ถึงกำหนด” ไม่ได้ทำงานเบื้องหลังขณะปิดเว็บ วันที่ 29–31 จะเลื่อนไปวันสุดท้ายของเดือนสั้น และกลับวันเดิมในเดือนถัดไป</Notice>
    <div className="recurring-bar"><span><Repeat2 size={20} /> ถึงกำหนด {due} กฎรายการ</span><button className="button primary" disabled={busy || !due} onClick={() => setConfirmRun(true)}><Play size={16} /> บันทึกรายการที่ถึงกำหนด</button></div>
    {confirmRun && <ConfirmAction title="ยืนยันบันทึกรายการประจำ" actionLabel="ยืนยันบันทึก"
      description={<>จะสร้างรายรับ–รายจ่ายจาก {due} กฎที่ถึงกำหนด รวมงวดค้างย้อนหลังสูงสุด 120 งวดต่อกฎ<small>ยอดบัญชีและรายงานจะเปลี่ยนตามรายการที่สร้าง</small></>}
      onClose={() => setConfirmRun(false)} onConfirm={async () => {
        const count = await runRecurring(); setMessage(`บันทึก ${count} รายการแล้ว (สูงสุด 120 งวดต่อกฎ/ครั้ง)`)
      }} />}
    {error && !open && <Notice tone="error">{error}</Notice>}{message && <Notice tone="success">{message}</Notice>}
    <section className="panel">{!data.recurring_transactions.length ? <Empty title="ยังไม่มีรายการประจำ" detail="เพิ่มค่าใช้จ่ายหรือรายรับที่เกิดซ้ำทุกเดือน" /> : data.recurring_transactions.map(r => <div className="recurring-row" key={r.id}>
      <span className="wallet-symbol"><Repeat2 size={22} /></span><div className="recurring-description"><strong>{r.note || data.categories.find(c => c.id === r.category_id)?.name}</strong><small>ครั้งถัดไป {r.next_due} · {data.accounts.find(a => a.id === r.account_id)?.name}</small></div><strong className={r.type === 'income' ? 'positive' : 'negative'}>{r.type === 'income' ? '+' : '−'}{money(r.amount)}</strong><button className="icon-button" disabled={busy} aria-label={r.active ? 'หยุดรายการประจำ' : 'เปิดรายการประจำ'} onClick={() => void act(() => save('recurring_transactions', { active: !r.active }, r.id))}>{r.active ? <Pause size={17} /> : <Play size={17} />}</button><button className="icon-button delete" aria-label="ลบรายการประจำ" onClick={() => setDeleting({ id: r.id, name: r.note || 'รายการประจำ' })}><Trash2 size={17} /></button>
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
    {deleting && <ConfirmDelete title={deleting.name} onClose={() => setDeleting(null)} onConfirm={() => remove('recurring_transactions', deleting.id)} />}
  </>
}
