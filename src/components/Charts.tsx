import { Area, AreaChart, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import { money, shortMoney, sum } from '../lib/finance'
import type { Category, Transaction } from '../types'
import { Empty } from './ui'

export function TrendChart({ rows, month, grouping = 'day' }: { rows: Transaction[]; month: string; grouping?: 'day' | 'week' }) {
  const [y, m] = month.split('-').map(Number)
  const days = new Date(y, m, 0).getDate()
  const data = Array.from({ length: grouping === 'day' ? days : Math.ceil(days / 7) }, (_, i) => {
    const subset = rows.filter(t => t.date.startsWith(month) && (grouping === 'day' ? Number(t.date.slice(8)) === i + 1 : Math.floor((Number(t.date.slice(8)) - 1) / 7) === i))
    return {
      name: grouping === 'day' ? String(i + 1) : `สัปดาห์ ${i + 1}`,
      income: sum(subset.filter(t => t.type === 'income').map(t => t.amount)),
      expense: sum(subset.filter(t => t.type === 'expense').map(t => t.amount)),
    }
  })
  return <div className="trend-chart" role="img" aria-label={`กราฟรายรับรายจ่าย เดือน ${month} ข้อมูลตัวเลขอยู่ในการ์ดสรุป`}>
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <AreaChart data={data} margin={{ top: 15, right: 10, bottom: 5, left: -12 }}>
        <defs><linearGradient id="income-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-income)" stopOpacity={0.18} /><stop offset="100%" stopColor="var(--chart-income)" stopOpacity={0} /></linearGradient><linearGradient id="expense-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-expense)" stopOpacity={0.16} /><stop offset="100%" stopColor="var(--chart-expense)" stopOpacity={0} /></linearGradient></defs>
        <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="var(--border)" />
        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} minTickGap={22} dy={8} />
        <YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} tickFormatter={shortMoney} />
        <Tooltip formatter={(value, name) => [money(Number(value)), name === 'income' ? 'รายรับ' : 'รายจ่าย']} contentStyle={{ background: 'var(--surface)', color: 'var(--text)', borderRadius: 12, border: '1px solid var(--border)', fontSize: 13 }} />
        <Area type="monotone" dataKey="income" stroke="var(--chart-income)" fill="url(#income-fill)" strokeWidth={2.5} isAnimationActive={false} />
        <Area type="monotone" dataKey="expense" stroke="var(--chart-expense)" fill="url(#expense-fill)" strokeWidth={2.5} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  </div>
}
export function CategoryChart({ rows, categories }: { rows: Transaction[]; categories: Category[] }) {
  const data = categories.filter(c => c.type === 'expense').map((c, i) => ({
    name: c.name, color: `color-mix(in srgb, var(--accent) ${Math.max(20, 90 - i * 12)}%, var(--surface-muted))`, value: sum(rows.filter(t => t.type === 'expense' && t.category_id === c.id).map(t => t.amount)),
  })).filter(c => c.value > 0).sort((a, b) => b.value - a.value)
  const expense = sum(data.map(d => d.value))
  if (!data.length) return <Empty title="ยังไม่มีรายจ่ายในเดือนนี้" detail="กราฟจะแสดงเมื่อคุณเริ่มบันทึกรายจ่าย" />
  return <div className="category-chart">
    <div className="donut" role="img" aria-label="สัดส่วนค่าใช้จ่ายตามหมวดหมู่">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}><PieChart><Pie data={data} dataKey="value" innerRadius="70%" outerRadius="92%" paddingAngle={3} stroke="none" startAngle={90} endAngle={-270} isAnimationActive={false}>{data.map(d => <Cell key={d.name} fill={d.color} />)}</Pie><Tooltip formatter={v => money(Number(v))} /></PieChart></ResponsiveContainer>
      <div className="donut-center"><span>รายจ่ายทั้งหมด</span><strong>{money(expense)}</strong></div>
    </div>
    <div className="chart-key">{data.map(d => <div key={d.name}><span className="color-dot" style={{ background: d.color }} /><span>{d.name}</span><strong>{(d.value / expense * 100).toFixed(1)}%</strong><small>{money(d.value)}</small></div>)}</div>
  </div>
}
