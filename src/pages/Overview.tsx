import { useEffect, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, Wallet, ArrowRight, Sparkles, Plus, TrendingUp, PiggyBank, Download, Search, SlidersHorizontal } from 'lucide-react'
import { useStore } from '../store'
import type { Budget, Transaction } from '../types'
import { balance, currentMonth, download, exportCSV, money, monthLabel, sum, today, total } from '../lib/finance'
import { CategoryChart, TrendChart } from '../components/Charts'
import { Empty, TransactionList } from '../components/ui'
import MonthPicker from '../components/MonthPicker'
import CategoryIcon from '../components/CategoryIcon'
import BalanceCard from '../components/BalanceCard'
import { GoalsShortcut } from './Goals'
import { pendingReview } from '../lib/review'
import './Review.css'
import { debitCards } from '../lib/wallet-cards'
import ReportCalendar from '../components/ReportCalendar'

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
export function BudgetProgress({ month, small = false, onSelect }: { month: string; small?: boolean; onSelect?: (budget: Budget) => void }) {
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
export function Dashboard({ onAdd, onEdit, navigate, month, setMonth, selectedAccountId, onSelectAccount }: {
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
    <section className="recent-feed" aria-label="รายการล่าสุดของบัตรที่เลือก"><div className="panel-heading"><div><h2>รายการล่าสุด</h2><p className="recent-account-caption">{selectedCard ? `${selectedCard.name} · ${monthLabel(month)}` : 'เลือกหรือเพิ่มบัญชีธนาคารเพื่อดูรายการ'}</p></div>{selectedCard && <button className="text-button" onClick={() => navigate('transactions', selectedCard.id)}>ดูทั้งหมด <ArrowRight size={15} /></button>}</div>{latest.length ? <TransactionList rows={latest} onEdit={onEdit} compact onAdd={() => onAdd(selectedCard?.id)} /> : <Empty title={selectedCard ? 'ยังไม่มีรายการของบัตรนี้ในเดือนที่เลือก' : 'ยังไม่มีบัตรเดบิต'} detail="รายการของบัญชีอื่นจะไม่แสดงปะปนในบัตรนี้" action={selectedCard && <button className="button primary" onClick={() => onAdd(selectedCard.id)}>เพิ่มรายการของบัตรนี้</button>} />}</section>
    <button className="import-shortcut" onClick={() => navigate('import')}>มีข้อความธนาคาร? วางแทนการพิมพ์ <ArrowRight size={16} /></button>
  </div>
}
export function Transactions({ onAdd, onEdit, initialAccount = '' }: { onAdd: (accountId?: string) => void; onEdit: (t: Transaction) => void; initialAccount?: string }) {
  const { data } = useStore()
  const [query, setQuery] = useState('')
  const [type, setType] = useState('all')
  const [category, setCategory] = useState('')
  const [account, setAccount] = useState(initialAccount)
  const [from, setFrom] = useState(initialAccount ? '' : `${currentMonth()}-01`)
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  useEffect(() => { setAccount(initialAccount); setPage(1) }, [initialAccount])
  const rows = data.transactions.filter(t =>
    (!from || t.date >= from) && (!to || t.date <= to) && (type === 'all' || t.type === type) &&
    (!category || t.category_id === category) && (!account || t.account_id === account) &&
    `${t.note} ${t.amount} ${data.categories.find(c => c.id === t.category_id)?.name ?? ''} ${data.accounts.find(a => a.id === t.account_id)?.name ?? ''}`.toLowerCase().includes(query.toLowerCase()),
  ).sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at))
  const count = Math.max(1, Math.ceil(rows.length / 20)), effectivePage = Math.min(page, count)
  return <>
    <div className="page-heading"><div><span className="eyebrow">ALL YOUR TRANSACTIONS</span><h1>รายการรับ–จ่าย</h1><p>{account ? `รายการของ ${data.accounts.find(a => a.id === account)?.name ?? 'บัญชีที่เลือก'}` : 'ค้นหา ทบทวน และจัดการทุกการเคลื่อนไหวของเงิน'}</p></div><div className="heading-actions"><button className="button secondary" onClick={() => download(`smart-expense-${today()}.csv`, exportCSV(rows, data.categories, data.accounts), 'text/csv;charset=utf-8')}><Download size={17} /> ส่งออก CSV</button><button className="button primary" onClick={() => onAdd(account || undefined)}><Plus size={18} /> เพิ่มรายการ</button></div></div>
    <section className="panel filter-panel">
      <div className="search-field"><Search size={18} /><input aria-label="ค้นหารายการ" value={query} onChange={e => { setQuery(e.target.value); setPage(1) }} placeholder="ค้นหารายละเอียด หมวดหมู่ บัญชี หรือยอดเงิน…" /></div>
      <div className="filter-chips" aria-label="ประเภทรายการ">{[['all', 'ทั้งหมด'], ['expense', 'รายจ่าย'], ['income', 'รายรับ']].map(([id, label]) => <button key={id} type="button" aria-pressed={type === id} className={type === id ? 'selected' : ''} onClick={() => { setType(id); setCategory(''); setPage(1) }}>{label}</button>)}</div>
      <details className="advanced-filters"><summary><SlidersHorizontal size={16} /> ตัวกรองเพิ่มเติม</summary>
      <div className="filter-grid">
        <label>ประเภทรายการ<select value={type} onChange={e => { setType(e.target.value); setCategory(''); setPage(1) }}><option value="all">ทุกประเภท</option><option value="expense">รายจ่าย</option><option value="income">รายรับ</option></select></label>
        <label>หมวดหมู่<select value={category} onChange={e => { setCategory(e.target.value); setPage(1) }}><option value="">ทุกหมวดหมู่</option>{data.categories.filter(c => type === 'all' || c.type === type).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label>บัญชี<select value={account} onChange={e => { setAccount(e.target.value); setPage(1) }}><option value="">ทุกบัญชี</option>{data.accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        <label>ตั้งแต่<input type="date" value={from} onChange={e => { setFrom(e.target.value); setPage(1) }} /></label>
        <label>ถึง<input type="date" min={from} value={to} onChange={e => { setTo(e.target.value); setPage(1) }} /></label>
      </div>
      </details>
      <div className="filter-footer"><span><SlidersHorizontal size={14} /> พบ {rows.length} รายการ</span><button className="text-button" onClick={() => { setQuery(''); setType('all'); setCategory(''); setAccount(''); setFrom(''); setTo(''); setPage(1) }}>ล้างตัวกรอง</button></div>
    </section>
    <div className="summary-strip"><span>รายรับ <strong className="positive">{money(total(rows, 'income'))}</strong></span><span>รายจ่าย <strong className="negative">{money(total(rows, 'expense'))}</strong></span><span>สุทธิ <strong>{money(sum([total(rows, 'income'), -total(rows, 'expense')]))}</strong></span></div>
    <section className="panel"><TransactionList rows={rows.slice((effectivePage - 1) * 20, effectivePage * 20)} onEdit={onEdit} onAdd={() => onAdd(account || undefined)} />
      <div className="pagination"><span>หน้า {effectivePage} จาก {count}</span><button className="button secondary small" disabled={effectivePage <= 1} onClick={() => setPage(effectivePage - 1)}>ก่อนหน้า</button><button className="button secondary small" disabled={effectivePage >= count} onClick={() => setPage(effectivePage + 1)}>ถัดไป</button></div>
    </section>
  </>
}
export function Reports({ month, setMonth }: { month: string; setMonth: (m: string) => void }) {
  const { data } = useStore()
  const [group, setGroup] = useState<'day' | 'week'>('day')
  const rows = data.transactions.filter(t => t.date.startsWith(month))
  const income = total(rows, 'income'), expense = total(rows, 'expense')
  return <div className="reports-page">
    <div className="page-heading"><div><span className="eyebrow">SEE THE BIGGER PICTURE</span><h1>รายงานและวิเคราะห์</h1><p>เข้าใจพฤติกรรมการเงิน เพื่อวางแผนวันข้างหน้า</p></div><MonthPicker month={month} setMonth={setMonth} label="เดือนรายงาน" /></div>
    <Stats rows={rows} />
    <div className="insight-banner"><Sparkles size={25} /><div><strong>{income > 0 ? `อัตราเงินเหลือของเดือนนี้ ${((income - expense) / income * 100).toFixed(1)}%` : 'เริ่มบันทึกรายรับ เพื่อดูอัตราเงินเหลือของคุณ'}</strong><p>คำนวณจาก (รายรับ − รายจ่าย) ÷ รายรับ ไม่ใช่อัตราผลตอบแทนหรือคำแนะนำการลงทุน</p></div></div>
    <ReportCalendar month={month} rows={rows} accounts={data.accounts} categories={data.categories} />
    <div className="dashboard-charts"><section className="panel"><div className="panel-heading"><h2>แนวโน้ม {monthLabel(month)}</h2><div className="segmented small-segment"><button className={group === 'day' ? 'active' : ''} onClick={() => setGroup('day')}>รายวัน</button><button className={group === 'week' ? 'active' : ''} onClick={() => setGroup('week')}>รายสัปดาห์</button></div></div><TrendChart rows={rows} month={month} grouping={group} /></section><section className="panel"><div className="panel-heading"><h2>รายจ่ายแยกหมวดหมู่</h2></div><CategoryChart rows={rows} categories={data.categories} /></section></div>
    <details className="panel report-history"><summary>สรุปย้อนหลัง 12 เดือน <span>แตะเพื่อดูรายเดือน ↓</span></summary><div className="table-scroll"><table><thead><tr><th>เดือน</th><th>รายรับ</th><th>รายจ่าย</th><th>สุทธิ</th></tr></thead><tbody>{Array.from({ length: 12 }, (_, i) => {
      const [year, mm] = month.split('-').map(Number)
      const d = new Date(year, mm - 1 - i, 1)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const list = data.transactions.filter(t => t.date.startsWith(key))
      return <tr key={key}><td>{monthLabel(key)}</td><td className="positive">{money(total(list, 'income'))}</td><td className="negative">{money(total(list, 'expense'))}</td><td>{money(sum([total(list, 'income'), -total(list, 'expense')]))}</td></tr>
    })}</tbody></table></div></details>
  </div>
}
