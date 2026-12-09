import { ArrowRight } from 'lucide-react'
import { useStore } from '../store'
import type { Transaction } from '../types'
import { money, today, sum } from '../lib/finance'
import MonthPicker from '../components/MonthPicker'
import BalanceCard from '../components/BalanceCard'
import GoalsShortcut from '../components/dashboard/GoalsShortcut'
import RecentTransactions from '../components/dashboard/RecentTransactions'
import { pendingReview } from '../lib/review'
import { debitCards } from '../lib/wallet-cards'
import './Review.css'

export default function Dashboard({ onAdd, onEdit, navigate, month, setMonth, selectedAccountId, onSelectAccount }: {
  onAdd: (accountId?: string) => void; onEdit: (t: Transaction) => void; navigate: (page: string, accountId?: string) => void; month: string; setMonth: (m: string) => void
  selectedAccountId: string; onSelectAccount: (id: string) => void
}) {
  const { data, demo, session, profileName } = useStore()
  const rows = data.transactions.filter(t => t.date.startsWith(month))
  const cards = debitCards(data.accounts, data.transactions, month, today())
  const selectedCard = cards.find(card => card.id === selectedAccountId) ?? cards[0]
  const latest = selectedCard ? rows.filter(t => t.account_id === selectedCard.id)
    .sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at)).slice(0, 5) : []
  const name = demo ? 'คุณ' : String(profileName || session?.user.email?.split('@')[0] || 'คุณ').slice(0, 80)
  const budgets = data.budgets.filter(b => b.month.startsWith(month))
  const limit = sum(budgets.map(b => b.amount))
  const budgetSpent = sum(rows.filter(t => t.type === 'expense' && budgets.some(b => b.category_id === t.category_id)).map(t => t.amount))
  const percent = limit ? budgetSpent / limit * 100 : 0
  return <div className="simple-dashboard">
    <div className="page-heading"><div><p className="hello-label">สวัสดี{name === 'คุณ' ? 'ครับ' : `, ${name}`}</p><h1>ภาพรวมการเงิน</h1></div><MonthPicker month={month} setMonth={setMonth} /></div>
    <BalanceCard total={sum(cards.map(card => card.balance))}
      owner={demo ? 'DEMO / บัญชีทดลอง' : name}
      cards={cards} selectedId={selectedCard?.id ?? ''} onSelect={onSelectAccount}
      onManage={() => navigate('wallets')} />
    {pendingReview(data.transactions).length>0 && <button className="review-shortcut" onClick={()=>navigate('review')}><span><strong>รอจัดหมวด {pendingReview(data.transactions).length} รายการ</strong><small>ยอดบันทึกแล้ว · แตะเติมว่าใช้ทำอะไร</small></span><ArrowRight size={20}/></button>}
    <button className="overview-budget" onClick={() => navigate('budget')} aria-label="ดูงบประมาณประจำเดือน">
      <span className="section-title"><span>ใช้ไปเทียบงบ</span><ArrowRight size={17} /></span>
      <span className="overview-budget-total"><strong>{money(budgetSpent)}</strong><span>{limit ? `/ ${money(limit)}` : 'ยังไม่ได้ตั้งงบ'}</span></span>
      <span className={`progress-track ${budgetSpent > limit ? 'danger' : percent >= 80 ? 'warning' : 'safe'}`}><span style={{ width: `${Math.min(percent, 100)}%` }} /></span>
      <span className="budget-caption">{limit ? `เฉพาะหมวดที่ตั้งงบ · ${budgetSpent > limit ? `เกินงบ ${money(budgetSpent - limit)}` : budgetSpent === limit ? 'ใช้งบครบแล้ว' : `เหลือ ${money(limit - budgetSpent)}`}` : 'แตะเพื่อตั้งงบแรกของคุณ'}</span>
    </button>
    <GoalsShortcut onOpen={() => navigate('goals')} />
    <RecentTransactions card={selectedCard} rows={latest} month={month} onEdit={onEdit} onAdd={onAdd} onViewAll={accountId => navigate('transactions', accountId)} />
    <button className="import-shortcut" onClick={() => navigate('import')}>มีข้อความธนาคาร? วางแทนการพิมพ์ <ArrowRight size={16} /></button>
  </div>
}
