import { useState } from 'react'
import type { FormEvent } from 'react'
import { Plus } from 'lucide-react'
import { useStore } from '../store'
import type { Account } from '../types'
import { validAmount } from '../lib/finance'
import { ConfirmDelete, Empty, Modal, Notice, Submit } from '../components/ui'
import AccountCard from '../components/wallets/AccountCard'

export default function Wallets() {
  const { data, save, remove, busy } = useStore()
  const [editing, setEditing] = useState<Account | 'new' | null>(null)
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('0')
  const [color, setColor] = useState('#176b52')
  const [kind, setKind] = useState<'bank' | 'cash' | 'credit'>('bank')
  const [lastFour, setLastFour] = useState('')
  const [creditLimit, setCreditLimit] = useState('')
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState<Account | null>(null)
  const open = (a?: Account) => {
    const accountKind = a?.kind ?? (a?.name === 'เงินสด' ? 'cash' : 'bank')
    setEditing(a ?? 'new'); setName(a?.name ?? ''); setAmount(String(accountKind === 'credit' ? -(a?.initial_balance ?? 0) : a?.initial_balance ?? 0))
    setColor(a?.color ?? '#176b52'); setKind(accountKind); setLastFour(a?.last_four ?? ''); setCreditLimit(String(a?.credit_limit ?? '')); setError('')
  }
  async function submit(e: FormEvent) {
    e.preventDefault(); setError('')
    try {
      if (!name.trim()) throw new Error('กรุณาระบุชื่อบัญชี')
      if (lastFour && !/^\d{4}$/.test(lastFour)) throw new Error('ใส่เฉพาะเลขท้าย 4 หลัก หรือเว้นว่าง')
      const opening = validAmount(amount, true)
      await save('accounts', {
        name: name.trim(), initial_balance: kind === 'credit' ? -opening : opening, color, kind,
        last_four: kind === 'cash' ? '' : lastFour, credit_limit: kind === 'credit' && creditLimit ? validAmount(creditLimit) : null,
      }, editing && editing !== 'new' ? editing.id : undefined)
      setEditing(null)
    } catch (e) { setError((e as Error).message) }
  }
  return <>
    <div className="page-heading"><div><span className="eyebrow">A HOME FOR YOUR MONEY</span><h1>บัญชีเงินของฉัน</h1><p>แยกบัญชีเงินสดและธนาคาร เพื่อเห็นยอดคงเหลือชัดเจน</p></div><button className="button primary" onClick={() => open()}><Plus size={18} /> เพิ่มบัญชี</button></div>
    <Notice>ยอดคงเหลือคำนวณจากยอดตั้งต้น + รายรับ − รายจ่าย ถึงวันนี้ ไม่ได้ดึงยอดจากธนาคารอัตโนมัติ ขณะนี้ยังไม่รองรับรายการโอนระหว่างบัญชี</Notice>
    <p className="fine-print">บัญชีชนิด “บัญชีธนาคาร” จะแสดงเป็นการ์ดเดบิตซ้อนกันบนหน้าภาพรวมด้วย หากบัตรผูกบัญชีที่มีอยู่แล้ว ไม่ต้องเพิ่มบัญชีซ้ำ สำหรับบัญชีค่าเดินทางแยก ให้เพิ่มบัญชีใหม่และตั้งชื่อตามที่ใช้จริง</p>
    <div className="wallet-grid">{data.accounts.map(a => <AccountCard key={a.id} account={a} transactions={data.transactions} onEdit={open} onDelete={setDeleting} />)}</div>
    {!data.accounts.length && <Empty title="ยังไม่มีบัญชีเงิน" action={<button className="button primary" onClick={() => open()}>เพิ่มบัญชีแรก</button>} />}
    {editing && <Modal title={editing === 'new' ? 'เพิ่มบัญชีเงิน' : 'แก้ไขบัญชีเงิน'} onClose={() => { if (!busy) setEditing(null) }}><form onSubmit={submit}>
      <label>ชื่อบัญชี<input required maxLength={80} value={name} onChange={e => setName(e.target.value)} placeholder="เช่น เงินสด, บัญชีเงินเดือน" /></label>
      <label>ชนิดบัญชี<select value={kind} onChange={e => { const next = e.target.value as typeof kind; if ((next === 'credit') !== (kind === 'credit')) setAmount(value => String(-Number(value || 0))); setKind(next) }}><option value="bank">บัญชีธนาคาร</option><option value="cash">เงินสด</option><option value="credit">บัตรเครดิต</option></select></label>
      {kind !== 'cash' && <label>เลขท้าย 4 หลัก (ไม่บังคับ)<input inputMode="numeric" maxLength={4} pattern="[0-9]{4}" value={lastFour} onChange={e => setLastFour(e.target.value)} placeholder="4821" /></label>}
      <label>{kind === 'credit' ? 'หนี้ตั้งต้น (บาท)' : 'ยอดเงินตั้งต้น (บาท)'}<input required inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></label>
      {kind === 'credit' && <label>วงเงินบัตร (บาท)<input required inputMode="decimal" value={creditLimit} onChange={e => setCreditLimit(e.target.value)} placeholder="20000" /></label>}
      <p className="fine-print">{kind === 'credit' ? 'ใส่หนี้เป็นจำนวนบวก ระบบเก็บเป็นยอดบัญชีติดลบ เครดิตจ่ายเกินให้ใส่จำนวนติดลบ วงเงินเป็นข้อมูลที่คุณกำหนดเอง ไม่ดึงจากธนาคาร' : 'ใส่ยอดก่อนเริ่มบันทึก เปลี่ยนค่านี้มีผลต่อยอดคงเหลือทั้งหมด'}</p>
      {error && <Notice tone="error">{error}</Notice>}<div className="form-actions"><Submit busy={busy}>บันทึกบัญชี</Submit></div>
    </form></Modal>}
    {deleting && <ConfirmDelete title={deleting.name} onClose={() => setDeleting(null)} onConfirm={() => remove('accounts', deleting.id)} />}
  </>
}
