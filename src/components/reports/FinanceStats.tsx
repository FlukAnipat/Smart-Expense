import { ArrowDownLeft, ArrowUpRight, Wallet, TrendingUp, PiggyBank } from 'lucide-react'
import { useStore } from '../../store'
import type { Transaction } from '../../types'
import { balance, money, sum, today, total } from '../../lib/finance'

export default function FinanceStats({ rows }: { rows: Transaction[] }) {
  const { data } = useStore()
  const income = total(rows, 'income'), expense = total(rows, 'expense')
  const currentBalance = sum(data.accounts.map(a => balance(a, data.transactions.filter(t => t.date <= today()))))
  return <div className="stats-grid">
    <div className="stat-card balance-card"><div className="stat-label"><span>ยอดคงเหลือ ณ วันนี้</span><span className="stat-icon"><Wallet size={20} /></span></div><strong>{money(currentBalance)}</strong><div className="stat-foot"><span className="live-dot" /> รวมยอดตั้งต้นและรายการถึงวันนี้</div></div>
    <div className="stat-card"><div className="stat-label"><span>รายรับ</span><span className="stat-icon income"><ArrowDownLeft size={20} /></span></div><strong>{money(income)}</strong><div className="stat-foot"><span className="tag income">{rows.filter(t => t.type === 'income').length} รายการ</span><span>ในเดือนที่เลือก</span></div></div>
    <div className="stat-card"><div className="stat-label"><span>รายจ่าย</span><span className="stat-icon expense"><ArrowUpRight size={20} /></span></div><strong>{money(expense)}</strong><div className="stat-foot"><span className="tag expense">{rows.filter(t => t.type === 'expense').length} รายการ</span><span>ในเดือนที่เลือก</span></div></div>
    <div className="stat-card"><div className="stat-label"><span>เงินเหลือประจำเดือน</span><span className="stat-icon neutral"><PiggyBank size={20} /></span></div><strong className={income - expense < 0 ? 'negative' : ''}>{money(sum([income, -expense]))}</strong><div className="stat-foot"><TrendingUp size={14} /><span>รายรับ − รายจ่ายของเดือนที่เลือก</span></div></div>
  </div>
}
