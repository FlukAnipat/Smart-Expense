import type { Transaction } from '../../types'
import { money, monthLabel, sum, total } from '../../lib/finance'

export default function MonthlyHistory({ month, transactions }: { month: string; transactions: Transaction[] }) {
  return <details className="panel report-history"><summary>สรุปย้อนหลัง 12 เดือน <span>แตะเพื่อดูรายเดือน ↓</span></summary><div className="table-scroll"><table><thead><tr><th>เดือน</th><th>รายรับ</th><th>รายจ่าย</th><th>สุทธิ</th></tr></thead><tbody>{Array.from({ length: 12 }, (_, i) => {
    const [year, mm] = month.split('-').map(Number)
    const d = new Date(year, mm - 1 - i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const list = transactions.filter(t => t.date.startsWith(key))
    return <tr key={key}><td>{monthLabel(key)}</td><td className="positive">{money(total(list, 'income'))}</td><td className="negative">{money(total(list, 'expense'))}</td><td>{money(sum([total(list, 'income'), -total(list, 'expense')]))}</td></tr>
  })}</tbody></table></div></details>
}
