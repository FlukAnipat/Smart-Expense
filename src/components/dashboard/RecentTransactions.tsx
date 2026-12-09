import { ArrowRight } from 'lucide-react'
import type { Transaction } from '../../types'
import type { DebitCardView } from '../../lib/wallet-cards'
import { monthLabel } from '../../lib/finance'
import { Empty, TransactionList } from '../ui'

export default function RecentTransactions({ card, rows, month, onEdit, onAdd, onViewAll }: {
  card?: DebitCardView; rows: Transaction[]; month: string
  onEdit: (transaction: Transaction) => void; onAdd: (accountId: string) => void
  onViewAll: (accountId: string) => void
}) {
  return <section className="recent-feed" aria-label="รายการล่าสุดของบัตรที่เลือก">
    <div className="panel-heading"><div><h2>รายการล่าสุด</h2><p className="recent-account-caption">{card ? `${card.name} · ${monthLabel(month)}` : 'เลือกหรือเพิ่มบัญชีธนาคารเพื่อดูรายการ'}</p></div>
      {card && <button className="text-button" onClick={() => onViewAll(card.id)}>ดูทั้งหมด <ArrowRight size={15} /></button>}
    </div>
    {rows.length ? <TransactionList rows={rows} onEdit={onEdit} compact onAdd={card ? () => onAdd(card.id) : undefined} /> :
      <Empty title={card ? 'ยังไม่มีรายการของบัตรนี้ในเดือนที่เลือก' : 'ยังไม่มีบัตรเดบิต'} detail="รายการของบัญชีอื่นจะไม่แสดงปะปนในบัตรนี้"
        action={card && <button className="button primary" onClick={() => onAdd(card.id)}>เพิ่มรายการของบัตรนี้</button>} />}
  </section>
}
