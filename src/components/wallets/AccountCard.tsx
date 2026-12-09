import { CreditCard, Landmark, Pencil, Trash2, Wallet } from 'lucide-react'
import type { Account, Transaction } from '../../types'
import { balance, money, today } from '../../lib/finance'

export default function AccountCard({ account: a, transactions, onEdit, onDelete }: {
  account: Account; transactions: Transaction[]; onEdit: (account: Account) => void; onDelete: (account: Account) => void
}) {
  const kind = a.kind ?? (a.name === 'เงินสด' ? 'cash' : 'bank')
  const current = balance(a, transactions.filter(t => t.date <= today()))
  const used = Math.max(0, -current)
  const Icon = kind === 'credit' ? CreditCard : kind === 'cash' ? Wallet : Landmark
  return <section className={`wallet-card account-${kind}`}>
    <div className="wallet-top"><span className="wallet-symbol"><Icon size={20} strokeWidth={1.75} /></span><span className="wallet-kind-label">{kind === 'credit' ? 'บัตรเครดิต' : kind === 'cash' ? 'เงินสด' : 'ธนาคาร'}</span><span className="account-last-four">{a.last_four ? `•• ${a.last_four}` : ''}</span></div>
    <button type="button" className="wallet-detail" aria-label={`ดูรายละเอียดบัญชี ${a.name}`} onClick={() => onEdit(a)}><h2>{a.name}</h2><span className="muted">{kind === 'credit' ? 'ใช้วงเงินแล้ว' : 'ยอดคงเหลือ'}</span><strong className="wallet-balance">{money(kind === 'credit' ? used : current)}</strong>
      {kind === 'credit' && <div className="credit-meter"><span className="progress-track"><span style={{ width: `${a.credit_limit ? Math.min(used / a.credit_limit * 100, 100) : 0}%` }} /></span><small>{a.credit_limit ? `วงเงิน ${money(a.credit_limit)} · เหลือ ${money(Math.max(0, a.credit_limit - used))}` : 'แตะเพื่อกำหนดวงเงิน'}</small>{current > 0 && <small>เครดิตจ่ายเกิน {money(current)}</small>}</div>}
    </button>
    <div className="account-card-actions"><span>{transactions.filter(t => t.account_id === a.id).length} รายการ</span><button className="icon-button" aria-label={`แก้ไขบัญชี ${a.name}`} onClick={() => onEdit(a)}><Pencil size={18} strokeWidth={1.75} /></button><button className="icon-button delete" aria-label={`ลบบัญชี ${a.name}`} onClick={() => onDelete(a)}><Trash2 size={18} strokeWidth={1.75} /></button></div>
  </section>
}
