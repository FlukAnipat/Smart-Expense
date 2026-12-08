import { useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, Wallet, ArrowRight, Sparkles, Plus, TrendingUp, PiggyBank, Download, Search, SlidersHorizontal, ClipboardPaste } from 'lucide-react'
import { useStore } from '../store'
import type { Transaction } from '../types'
import { balance, currentMonth, download, exportCSV, money, monthLabel, sum, today, total } from '../lib/finance'
import { CategoryChart, TrendChart } from '../components/Charts'
import { Empty, TransactionList } from '../components/ui'
import MonthPicker from '../components/MonthPicker'

export function Stats({ rows, all = false }: { rows: Transaction[]; all?: boolean }) {
  const { data } = useStore()
  const income = total(rows, 'income'), expense = total(rows, 'expense')
  const currentBalance = sum(data.accounts.map(a => balance(a, data.transactions.filter(t => t.date <= today()))))
  return <div className="stats-grid">
    <div className="stat-card balance-card"><div className="stat-label"><span>{all ? 'ยอดคงเหลือทุกบัญชี' : 'ยอดคงเหลือ ณ วันนี้'}</span><span className="stat-icon"><Wallet size={20} /></span></div><strong>{money(currentBalance)}</strong><div className="stat-foot"><span className="live-dot" /> รวมยอดตั้งต้นและรายการถึงวันนี้</div></div>
    <div className="stat-card"><div className="stat-label"><span>รายรับ</span><span className="stat-icon income"><ArrowDownLeft size={20} /></span></div><strong>{money(income)}</strong><div className="stat-foot"><span className="tag income">{rows.filter(t => t.type === 'income').length} รายการ</span><span>ในเดือนที่เลือก</span></div></div>
    <div className="stat-card"><div className="stat-label"><span>รายจ่าย</span><span className="stat-icon expense"><ArrowUpRight size={20} /></span></div><strong>{money(expense)}</strong><div className="stat-foot"><span className="tag expense">{rows.filter(t => t.type === 'expense').length} รายการ</span><span>ในเดือนที่เลือก</span></div></div>
    <div className="stat-card"><div className="stat-label"><span>เงินเหลือประจำเดือน</span><span className="stat-icon neutral"><PiggyBank size={20} /></span></div><strong className={income - expense < 0 ? 'negative' : ''}>{money(sum([income, -expense]))}</strong><div className="stat-foot"><TrendingUp size={14} /><span>รายรับ − รายจ่ายของเดือนที่เลือก</span></div></div>
  </div>
}
export function BudgetProgress({ month, small = false }: { month: string; small?: boolean }) {
  const { data } = useStore()
  const budgets = data.budgets.filter(b => b.month.startsWith(month))
  if (!budgets.length) return <Empty title="ยังไม่ได้ตั้งงบเดือนนี้" detail="กำหนดงบเพื่อช่วยดูแลการใช้จ่ายของคุณ" />
  return <div className="budget-progress-list">{(small ? budgets.slice(0, 3) : budgets).map(b => {
    const category = data.categories.find(c => c.id === b.category_id)
    const spent = sum(data.transactions.filter(t => t.date.startsWith(month) && t.type === 'expense' && t.category_id === b.category_id).map(t => t.amount))
    const percent = Math.round(spent / b.amount * 100)
    return <div className="budget-progress" key={b.id}>
      <div><span className="color-dot" style={{ background: category?.color }} /><strong>{category?.name}</strong><span className={spent >= b.amount ? 'negative' : 'muted'}>{percent}%</span></div>
      <div className="progress-track"><div style={{ width: `${Math.min(percent, 100)}%`, background: spent >= b.amount ? '#d46b6b' : category?.color }} /></div>
      <footer><span>{money(spent)} <span className="muted">/ {money(b.amount)}</span></span><span className={spent > b.amount ? 'negative' : 'muted'}>{spent > b.amount ? `เกิน ${money(spent - b.amount)}` : `เหลือ ${money(b.amount - spent)}`}</span></footer>
    </div>
  })}</div>
}
export function Dashboard({ onAdd, onEdit, navigate, month, setMonth }: {
  onAdd: () => void; onEdit: (t: Transaction) => void; navigate: (page: string) => void; month: string; setMonth: (m: string) => void
}) {
  const { data, demo, session } = useStore()
  const rows = data.transactions.filter(t => t.date.startsWith(month))
  const latest = [...rows].sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at)).slice(0, 5)
  const name = demo ? 'คุณ' : String(session?.user.user_metadata.full_name || session?.user.email?.split('@')[0] || 'คุณ').slice(0, 80)
  return <>
    <div className="page-heading"><div><div className="eyebrow">{monthLabel(month)}</div><h1>ภาพรวมการเงิน <span className="greeting-wave">✦</span></h1><p>สวัสดี{name === 'คุณ' ? 'ครับ' : `, ${name}`} บันทึกง่าย ๆ แล้วเห็นภาพรวมในที่เดียว</p></div><div className="heading-actions"><MonthPicker month={month} setMonth={setMonth} /><button className="button primary" onClick={onAdd}><Plus size={18} /> เพิ่มรายการ</button></div></div>
    <Stats rows={rows} />
    <section className="quick-actions" aria-label="ทางลัดใช้งาน">
      <button className="quick-action" onClick={onAdd}><span><Plus size={21} /></span><span><strong>บันทึกรับ–จ่าย</strong><small>เพิ่มรายการด้วยตัวเอง</small></span><ArrowRight size={17} /></button>
      <button className="quick-action" onClick={() => navigate('import')}><span><ClipboardPaste size={21} /></span><span><strong>วางข้อความธนาคาร</strong><small>ช่วยแยกยอด ลดการพิมพ์</small></span><ArrowRight size={17} /></button>
      <button className="quick-action" onClick={() => navigate('budget')}><span><PiggyBank size={21} /></span><span><strong>วางแผนงบประมาณ</strong><small>ตั้งขอบเขตการใช้จ่าย</small></span><ArrowRight size={17} /></button>
    </section>
    <div className="dashboard-charts">
      <section className="panel"><div className="panel-heading"><div><h2>กระแสเงินเข้า–ออก</h2><p>{monthLabel(month)}</p></div><div className="legend"><span><i className="color-dot" style={{ background: 'var(--chart-income)' }} />รายรับ</span><span><i className="color-dot" style={{ background: 'var(--chart-expense)' }} />รายจ่าย</span></div></div><TrendChart rows={rows} month={month} /></section>
      <section className="panel"><div className="panel-heading"><div><h2>ใช้จ่ายไปกับอะไร?</h2><p>สัดส่วนรายจ่ายตามหมวดหมู่</p></div><span className="tiny-badge">เดือนที่เลือก</span></div><CategoryChart rows={rows} categories={data.categories} /></section>
    </div>
    <div className="dashboard-bottom">
      <section className="panel recent-panel"><div className="panel-heading"><div><h2>รายการล่าสุด</h2><p>ทุกความเคลื่อนไหว ในที่เดียว</p></div><button className="text-button" onClick={() => navigate('transactions')}>ดูทั้งหมด <ArrowRight size={15} /></button></div><TransactionList rows={latest} onEdit={onEdit} compact /></section>
      <div className="dashboard-right"><section className="panel"><div className="panel-heading"><h2>งบประมาณประจำเดือน</h2><button className="text-button" onClick={() => navigate('budget')}>จัดการ <ArrowRight size={15} /></button></div><BudgetProgress month={month} small /></section>
        <div className="tip-card"><div className="tip-icon"><Sparkles size={20} /></div><div><strong>เรื่องเงิน เริ่มง่าย ๆ ทุกวัน</strong><p>บันทึกให้เป็นนิสัย แล้วคุณจะรู้ว่าเงินแต่ละบาทกำลังพาคุณไปไหน</p><button className="text-button" onClick={() => navigate('import')}>ลองนำเข้าจากข้อความ <ArrowRight size={14} /></button></div></div>
      </div>
    </div>
  </>
}
export function Transactions({ onAdd, onEdit }: { onAdd: () => void; onEdit: (t: Transaction) => void }) {
  const { data } = useStore()
  const [query, setQuery] = useState('')
  const [type, setType] = useState('all')
  const [category, setCategory] = useState('')
  const [account, setAccount] = useState('')
  const [from, setFrom] = useState(`${currentMonth()}-01`)
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const rows = data.transactions.filter(t =>
    (!from || t.date >= from) && (!to || t.date <= to) && (type === 'all' || t.type === type) &&
    (!category || t.category_id === category) && (!account || t.account_id === account) &&
    `${t.note} ${t.amount} ${data.categories.find(c => c.id === t.category_id)?.name ?? ''} ${data.accounts.find(a => a.id === t.account_id)?.name ?? ''}`.toLowerCase().includes(query.toLowerCase()),
  ).sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at))
  const count = Math.max(1, Math.ceil(rows.length / 20)), effectivePage = Math.min(page, count)
  return <>
    <div className="page-heading"><div><span className="eyebrow">ALL YOUR TRANSACTIONS</span><h1>รายการรับ–จ่าย</h1><p>ค้นหา ทบทวน และจัดการทุกการเคลื่อนไหวของเงิน</p></div><div className="heading-actions"><button className="button secondary" onClick={() => download(`smart-expense-${today()}.csv`, exportCSV(rows, data.categories, data.accounts), 'text/csv;charset=utf-8')}><Download size={17} /> ส่งออก CSV</button><button className="button primary" onClick={onAdd}><Plus size={18} /> เพิ่มรายการ</button></div></div>
    <section className="panel filter-panel">
      <div className="search-field"><Search size={18} /><input aria-label="ค้นหารายการ" value={query} onChange={e => { setQuery(e.target.value); setPage(1) }} placeholder="ค้นหารายละเอียด หมวดหมู่ บัญชี หรือยอดเงิน…" /></div>
      <div className="filter-grid">
        <label>ประเภทรายการ<select value={type} onChange={e => { setType(e.target.value); setCategory(''); setPage(1) }}><option value="all">ทุกประเภท</option><option value="expense">รายจ่าย</option><option value="income">รายรับ</option></select></label>
        <label>หมวดหมู่<select value={category} onChange={e => { setCategory(e.target.value); setPage(1) }}><option value="">ทุกหมวดหมู่</option>{data.categories.filter(c => type === 'all' || c.type === type).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label>บัญชี<select value={account} onChange={e => { setAccount(e.target.value); setPage(1) }}><option value="">ทุกบัญชี</option>{data.accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        <label>ตั้งแต่<input type="date" value={from} onChange={e => { setFrom(e.target.value); setPage(1) }} /></label>
        <label>ถึง<input type="date" min={from} value={to} onChange={e => { setTo(e.target.value); setPage(1) }} /></label>
      </div>
      <div className="filter-footer"><span><SlidersHorizontal size={14} /> พบ {rows.length} รายการ</span><button className="text-button" onClick={() => { setQuery(''); setType('all'); setCategory(''); setAccount(''); setFrom(''); setTo(''); setPage(1) }}>ล้างตัวกรอง</button></div>
    </section>
    <div className="summary-strip"><span>รายรับ <strong className="positive">{money(total(rows, 'income'))}</strong></span><span>รายจ่าย <strong className="negative">{money(total(rows, 'expense'))}</strong></span><span>สุทธิ <strong>{money(sum([total(rows, 'income'), -total(rows, 'expense')]))}</strong></span></div>
    <section className="panel"><TransactionList rows={rows.slice((effectivePage - 1) * 20, effectivePage * 20)} onEdit={onEdit} />
      <div className="pagination"><span>หน้า {effectivePage} จาก {count}</span><button className="button secondary small" disabled={effectivePage <= 1} onClick={() => setPage(effectivePage - 1)}>ก่อนหน้า</button><button className="button secondary small" disabled={effectivePage >= count} onClick={() => setPage(effectivePage + 1)}>ถัดไป</button></div>
    </section>
  </>
}
export function Reports({ month, setMonth }: { month: string; setMonth: (m: string) => void }) {
  const { data } = useStore()
  const [group, setGroup] = useState<'day' | 'week'>('day')
  const rows = data.transactions.filter(t => t.date.startsWith(month))
  const income = total(rows, 'income'), expense = total(rows, 'expense')
  return <>
    <div className="page-heading"><div><span className="eyebrow">SEE THE BIGGER PICTURE</span><h1>รายงานและวิเคราะห์</h1><p>เข้าใจพฤติกรรมการเงิน เพื่อวางแผนวันข้างหน้า</p></div><MonthPicker month={month} setMonth={setMonth} label="เดือนรายงาน" /></div>
    <Stats rows={rows} />
    <div className="insight-banner"><Sparkles size={25} /><div><strong>{income > 0 ? `อัตราเงินเหลือของเดือนนี้ ${((income - expense) / income * 100).toFixed(1)}%` : 'เริ่มบันทึกรายรับ เพื่อดูอัตราเงินเหลือของคุณ'}</strong><p>คำนวณจาก (รายรับ − รายจ่าย) ÷ รายรับ ไม่ใช่อัตราผลตอบแทนหรือคำแนะนำการลงทุน</p></div></div>
    <div className="dashboard-charts"><section className="panel"><div className="panel-heading"><h2>แนวโน้ม {monthLabel(month)}</h2><div className="segmented small-segment"><button className={group === 'day' ? 'active' : ''} onClick={() => setGroup('day')}>รายวัน</button><button className={group === 'week' ? 'active' : ''} onClick={() => setGroup('week')}>รายสัปดาห์</button></div></div><TrendChart rows={rows} month={month} grouping={group} /></section><section className="panel"><div className="panel-heading"><h2>รายจ่ายแยกหมวดหมู่</h2></div><CategoryChart rows={rows} categories={data.categories} /></section></div>
    <section className="panel"><div className="panel-heading"><h2>สรุปย้อนหลัง 12 เดือน</h2><span className="muted">สิ้นสุดเดือนที่เลือก</span></div><div className="table-scroll"><table><thead><tr><th>เดือน</th><th>รายรับ</th><th>รายจ่าย</th><th>สุทธิ</th></tr></thead><tbody>{Array.from({ length: 12 }, (_, i) => {
      const [year, mm] = month.split('-').map(Number)
      const d = new Date(year, mm - 1 - i, 1)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const list = data.transactions.filter(t => t.date.startsWith(key))
      return <tr key={key}><td>{monthLabel(key)}</td><td className="positive">{money(total(list, 'income'))}</td><td className="negative">{money(total(list, 'expense'))}</td><td>{money(sum([total(list, 'income'), -total(list, 'expense')]))}</td></tr>
    })}</tbody></table></div></section>
  </>
}
