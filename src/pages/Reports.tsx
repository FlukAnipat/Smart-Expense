import { useState } from 'react'
import { Sparkles } from 'lucide-react'
import { useStore } from '../store'
import { monthLabel, total } from '../lib/finance'
import { CategoryChart, TrendChart } from '../components/Charts'
import MonthPicker from '../components/MonthPicker'
import ReportCalendar from '../components/ReportCalendar'
import FinanceStats from '../components/reports/FinanceStats'
import MonthlyHistory from '../components/reports/MonthlyHistory'

export default function Reports({ month, setMonth }: { month: string; setMonth: (m: string) => void }) {
  const { data } = useStore()
  const [group, setGroup] = useState<'day' | 'week'>('day')
  const rows = data.transactions.filter(t => t.date.startsWith(month))
  const income = total(rows, 'income'), expense = total(rows, 'expense')
  return <div className="reports-page">
    <div className="page-heading"><div><span className="eyebrow">SEE THE BIGGER PICTURE</span><h1>รายงานและวิเคราะห์</h1><p>เข้าใจพฤติกรรมการเงิน เพื่อวางแผนวันข้างหน้า</p></div><MonthPicker month={month} setMonth={setMonth} label="เดือนรายงาน" /></div>
    <FinanceStats rows={rows} />
    <div className="insight-banner"><Sparkles size={25} /><div><strong>{income > 0 ? `อัตราเงินเหลือของเดือนนี้ ${((income - expense) / income * 100).toFixed(1)}%` : 'เริ่มบันทึกรายรับ เพื่อดูอัตราเงินเหลือของคุณ'}</strong><p>คำนวณจาก (รายรับ − รายจ่าย) ÷ รายรับ ไม่ใช่อัตราผลตอบแทนหรือคำแนะนำการลงทุน</p></div></div>
    <ReportCalendar month={month} rows={rows} accounts={data.accounts} categories={data.categories} />
    <div className="dashboard-charts"><section className="panel"><div className="panel-heading"><h2>แนวโน้ม {monthLabel(month)}</h2><div className="segmented small-segment"><button className={group === 'day' ? 'active' : ''} onClick={() => setGroup('day')}>รายวัน</button><button className={group === 'week' ? 'active' : ''} onClick={() => setGroup('week')}>รายสัปดาห์</button></div></div><TrendChart rows={rows} month={month} grouping={group} /></section><section className="panel"><div className="panel-heading"><h2>รายจ่ายแยกหมวดหมู่</h2></div><CategoryChart rows={rows} categories={data.categories} /></section></div>
    <MonthlyHistory month={month} transactions={data.transactions} />
  </div>
}
