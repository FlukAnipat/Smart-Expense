import { ChevronLeft, ChevronRight } from 'lucide-react'

export default function MonthPicker({ month, setMonth, label = 'เลือกเดือน' }: {
  month: string; setMonth: (value: string) => void; label?: string
}) {
  function move(offset: number) {
    const [year, mm] = month.split('-').map(Number)
    const next = new Date(year, mm - 1 + offset, 1)
    setMonth(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`)
  }
  return <div className="month-picker">
    <button type="button" className="icon-button" aria-label="เดือนก่อนหน้า" title="เดือนก่อนหน้า" disabled={month <= '2000-01'} onClick={() => move(-1)}><ChevronLeft size={17} /></button>
    <input className="month-input" aria-label={label} type="month" min="2000-01" max="2100-12" value={month} onChange={e => {
      if (/^\d{4}-(0[1-9]|1[0-2])$/.test(e.target.value) && e.target.value >= '2000-01' && e.target.value <= '2100-12') setMonth(e.target.value)
    }} />
    <button type="button" className="icon-button" aria-label="เดือนถัดไป" title="เดือนถัดไป" disabled={month >= '2100-12'} onClick={() => move(1)}><ChevronRight size={17} /></button>
  </div>
}
