import { useState } from 'react'
import { CalendarDays, ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import type { Account, Category, Transaction } from '../types'
import { dateLabel, money, monthLabel, today } from '../lib/finance'
import { monthCalendar } from '../lib/calendar'
import CategoryIcon from './CategoryIcon'
import './ReportCalendar.css'

export default function ReportCalendar({ month, rows, accounts, categories }: {
  month: string; rows: Transaction[]; accounts: Account[]; categories: Category[]
}) {
  const { offset, days } = monthCalendar(month, rows)
  const [date, setDate] = useState(today())
  const active = days.find(day => day.date === date) ?? days.find(day => day.transactions.length > 0) ?? days[0]
  const compact = (value: number) => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(value)
  return <section className="panel report-calendar" aria-label="ปฏิทินรับจ่าย">
    <div className="panel-heading"><div><h2><CalendarDays size={19} /> ปฏิทินรับ–จ่าย</h2><p>{monthLabel(month)} · แตะวันที่เพื่อดูรายการ</p></div><div className="calendar-legend"><span className="positive">● รายรับ</span><span className="negative">● รายจ่าย</span></div></div>
    <div className="report-calendar-layout">
      <div>
        <div className="calendar-weekdays" aria-hidden="true">{['จ','อ','พ','พฤ','ศ','ส','อา'].map(day => <span key={day}>{day}</span>)}</div>
        <div className="calendar-days" role="group" aria-label={`วันที่ใน${monthLabel(month)}`}>
          {Array.from({ length: offset }, (_, i) => <span key={`blank-${i}`} className="calendar-blank" aria-hidden="true" />)}
          {days.map(day => <button key={day.date} type="button" className={`calendar-day ${day.transactions.length ? 'has-transactions' : ''} ${day.date === today() ? 'is-today' : ''}`}
            aria-pressed={active.date === day.date} aria-label={`${dateLabel(day.date)} รายรับ ${money(day.income)} รายจ่าย ${money(day.expense)} ${day.transactions.length} รายการ`}
            onClick={() => setDate(day.date)}>
            <span className="calendar-day-number">{day.day}</span>
            <span className="calendar-day-amounts">{day.income > 0 && <span className="positive">+{compact(day.income)}</span>}{day.expense > 0 && <span className="negative">−{compact(day.expense)}</span>}</span>
            {!day.transactions.length && <span className="calendar-no-activity" aria-hidden="true">·</span>}
          </button>)}
        </div>
        <p className="calendar-footnote">ยอดในช่องย่อเป็น K / M · ยอดเต็มแสดงในรายละเอียดวันที่</p>
      </div>
      <div className="calendar-detail" aria-live="polite">
        <div className="calendar-detail-heading"><span>รายละเอียดวันที่</span><h3>{dateLabel(active.date)}</h3><small>{active.transactions.length} รายการ</small></div>
        <div className="calendar-day-summary"><span><ArrowDownLeft size={15} /> รายรับ<strong className="positive">{money(active.income)}</strong></span><span><ArrowUpRight size={15} /> รายจ่าย<strong className="negative">{money(active.expense)}</strong></span></div>
        <div className="calendar-net"><span>สุทธิของวัน</span><strong className={active.net < 0 ? 'negative' : 'positive'}>{money(active.net)}</strong></div>
        {!active.transactions.length && <p className="calendar-empty">วันนี้ไม่มีรายการที่บันทึกไว้<br /><small>ลองเลือกวันอื่นบนปฏิทิน</small></p>}
        <div className="calendar-transactions">{active.transactions.map(t => {
          const category = categories.find(c => c.id === t.category_id)
          return <div className="calendar-transaction" key={t.id}><span className="calendar-transaction-icon"><CategoryIcon name={category?.name ?? ''} icon={category?.icon} size={18} /></span><div><strong>{t.note || category?.name || 'รายการ'}</strong><small>{accounts.find(a => a.id === t.account_id)?.name} · {category?.name}{t.needs_review ? ' · รอจัดหมวด' : ''}</small></div><b className={t.type === 'income' ? 'positive' : 'negative'}>{t.type === 'income' ? '+' : '−'}{money(t.amount)}</b></div>
        })}</div>
      </div>
    </div>
  </section>
}
