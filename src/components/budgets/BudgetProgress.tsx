import { ArrowRight } from 'lucide-react'
import { useStore } from '../../store'
import type { Budget } from '../../types'
import { money, sum } from '../../lib/finance'
import { Empty } from '../ui'
import CategoryIcon from '../CategoryIcon'

export default function BudgetProgress({ month, small = false, onSelect }: { month: string; small?: boolean; onSelect?: (budget: Budget) => void }) {
  const { data } = useStore()
  const budgets = data.budgets.filter(b => b.month.startsWith(month))
  if (!budgets.length) return <Empty title="ตั้งงบแรกของเดือนนี้" detail="เริ่มจากค่าอาหารหรือค่าเดินทาง แล้วค่อยเพิ่มทีหลังก็ได้" />
  return <div className="budget-progress-list">{(small ? budgets.slice(0, 3) : budgets).map(b => {
    const category = data.categories.find(c => c.id === b.category_id)
    const spent = sum(data.transactions.filter(t => t.date.startsWith(month) && t.type === 'expense' && t.category_id === b.category_id).map(t => t.amount))
    const percent = Math.round(spent / b.amount * 100)
    const tone = spent > b.amount ? 'danger' : percent >= 80 ? 'warning' : 'safe'
    const content = <><div className="budget-card-heading"><span><CategoryIcon name={category?.name ?? ''} icon={category?.icon} size={20} />{category?.name}</span><ArrowRight size={16} /></div><div className="budget-card-amount"><strong>{money(spent)}</strong><span>/ {money(b.amount)}</span></div><div className={`progress-track ${tone}`}><div style={{ width: `${Math.min(percent, 100)}%` }} /></div><footer><span>{spent > b.amount ? `เกินงบ ${money(spent - b.amount)}` : `ใช้ไป ${percent}% · เหลือ ${money(b.amount - spent)}`}</span><span>{spent > b.amount ? 'เกินงบ' : spent === b.amount ? 'เต็มงบแล้ว' : percent >= 80 ? 'ใกล้เต็มแล้ว' : 'ยังอยู่ในงบ'}</span></footer></>
    return onSelect ? <button type="button" className={`budget-progress budget-tile ${tone}`} key={b.id} onClick={() => onSelect(b)} aria-label={`ดูและแก้ไขงบ ${category?.name}`}>{content}</button>
      : <div className={`budget-progress budget-tile ${tone}`} key={b.id}>{content}</div>
  })}</div>
}
