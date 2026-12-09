import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useStore } from '../store'
import type { Budget } from '../types'
import { monthLabel, validAmount } from '../lib/finance'
import { ConfirmDelete, Modal, Notice, Submit } from '../components/ui'
import BudgetProgress from '../components/budgets/BudgetProgress'
import MonthPicker from '../components/MonthPicker'

export default function Budgets({ month, setMonth }: { month: string; setMonth: (m: string) => void }) {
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
    <section className="budget-page-summary"><span>{monthLabel(month)}</span><strong>{budgets.length} งบประมาณ</strong><p>แตะหมวดหมู่เพื่อดูหรือแก้ไขงบ</p></section>
    <BudgetProgress month={month} onSelect={b => open(b)} />
    {editing && <Modal title={`${editing === 'new' ? 'ตั้ง' : 'แก้ไข'}งบประมาณ ${monthLabel(month)}`} onClose={() => { if (!busy) setEditing(null) }}><form onSubmit={async e => {
      e.preventDefault(); setError('')
      try {
        if (!data.categories.some(c => c.id === category && c.type === 'expense')) throw new Error('กรุณาเลือกหมวดหมู่รายจ่าย')
        await save('budgets', { category_id: category, month: `${month}-01`, amount: validAmount(amount) }, editing !== 'new' ? editing.id : undefined)
        setEditing(null)
      } catch (e) { setError((e as Error).message) }
    }}><label>หมวดหมู่<select required value={category} onChange={e => setCategory(e.target.value)}><option value="">เลือกหมวดหมู่</option>{data.categories.filter(c => c.type === 'expense').map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>งบประมาณ (บาท)<input inputMode="decimal" required value={amount} onChange={e => setAmount(e.target.value)} placeholder="เช่น 5000" /></label>{error && <Notice tone="error">{error}</Notice>}<div className="form-actions">{editing !== 'new' && <button type="button" className="button secondary" onClick={() => { setDeleting(editing); setEditing(null) }}>ลบงบประมาณ</button>}<Submit busy={busy}>บันทึกงบประมาณ</Submit></div></form></Modal>}
    {deleting && <ConfirmDelete title="งบประมาณนี้" onClose={() => setDeleting(null)} onConfirm={() => remove('budgets', deleting.id)} />}
  </>
}
