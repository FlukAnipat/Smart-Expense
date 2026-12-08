import { useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { useStore } from '../store'
import type { Draft, Transaction } from '../types'
import { today, validAmount, validateDraft } from '../lib/finance'
import { Modal, Notice, Submit } from './ui'

export default function TransactionForm({ transaction, initial, onClose, onSaved }: {
  transaction?: Transaction; initial?: Partial<Draft>; onClose: () => void; onSaved: () => void
}) {
  const { data, save, addTransactions, busy } = useStore()
  const [type, setType] = useState(initial?.type ?? transaction?.type ?? 'expense')
  const [amount, setAmount] = useState(String(initial?.amount ?? transaction?.amount ?? ''))
  const [category, setCategory] = useState(initial?.category_id ?? transaction?.category_id ?? '')
  const [account, setAccount] = useState(initial?.account_id ?? transaction?.account_id ?? data.accounts[0]?.id ?? '')
  const [date, setDate] = useState(initial?.date ?? transaction?.date ?? today())
  const [note, setNote] = useState(initial?.note ?? transaction?.note ?? '')
  const [error, setError] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault(); setError('')
    try {
      const draft: Draft = {
        type, amount: validAmount(amount), category_id: category, account_id: account, date, note: note.trim(),
        source: transaction?.source ?? initial?.source ?? 'manual',
        import_key: transaction?.import_key ?? initial?.import_key ?? null,
      }
      validateDraft(draft, data.categories, data.accounts)
      if (transaction) await save('transactions', { ...draft }, transaction.id)
      else await addTransactions([draft], draft.source === 'text' ? 'text' : undefined)
      onSaved(); onClose()
    } catch (e) { setError((e as Error).message) }
  }
  return <Modal title={transaction ? 'แก้ไขรายการ' : 'เพิ่มรายการใหม่'} onClose={() => { if (!busy) onClose() }}>
    <form onSubmit={submit}>
      <div className="segmented transaction-tabs">
        <button type="button" className={type === 'expense' ? 'active expense' : ''} onClick={() => { setType('expense'); setCategory('') }}><ArrowUpRight size={18} /> รายจ่าย</button>
        <button type="button" className={type === 'income' ? 'active income' : ''} onClick={() => { setType('income'); setCategory('') }}><ArrowDownLeft size={18} /> รายรับ</button>
      </div>
      <label className="amount-field">จำนวนเงิน (บาท)<div><span>฿</span><input aria-label="จำนวนเงิน" type="text" inputMode="decimal" placeholder="0.00" required value={amount} onChange={e => setAmount(e.target.value)} /></div></label>
      <div className="form-grid">
        <label>หมวดหมู่<select required value={category} onChange={e => setCategory(e.target.value)}><option value="">เลือกหมวดหมู่</option>{data.categories.filter(c => c.type === type).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label>บัญชี<select required value={account} onChange={e => setAccount(e.target.value)}><option value="">เลือกบัญชี</option>{data.accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
      </div>
      <label>วันที่<input type="date" required min="2000-01-01" max="2100-12-31" value={date} onChange={e => setDate(e.target.value)} /></label>
      <label>รายละเอียด / หมายเหตุ<textarea rows={3} maxLength={500} value={note} onChange={e => setNote(e.target.value)} placeholder="เช่น กาแฟตอนเช้า ค่าเดินทาง หรือเงินเดือน" /></label>
      {error && <Notice tone="error">{error}</Notice>}
      {!data.accounts.length && <Notice tone="error">กรุณาเพิ่มบัญชีในหน้า “บัญชีเงิน” ก่อนบันทึก</Notice>}
      <div className="form-actions"><button type="button" className="button secondary" disabled={busy} onClick={onClose}>ยกเลิก</button><Submit busy={busy}>บันทึกรายการ</Submit></div>
    </form>
  </Modal>
}
