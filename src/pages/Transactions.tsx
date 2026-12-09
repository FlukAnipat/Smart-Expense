import { useEffect, useState } from 'react'
import { Plus, Download, Search, SlidersHorizontal } from 'lucide-react'
import { useStore } from '../store'
import type { Transaction } from '../types'
import { currentMonth, download, exportCSV, money, sum, today, total } from '../lib/finance'
import { TransactionList } from '../components/ui'
import { useNotifications } from '../components/notifications/Notifications'

export default function Transactions({ onAdd, onEdit, initialAccount = '' }: { onAdd: (accountId?: string) => void; onEdit: (t: Transaction) => void; initialAccount?: string }) {
  const { reportDownload } = useNotifications()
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
    <div className="page-heading"><div><h1>รายการรับ–จ่าย</h1>{account && <p>{data.accounts.find(a => a.id === account)?.name ?? 'บัญชีที่เลือก'}</p>}</div><div className="heading-actions"><button className="button secondary" onClick={() => reportDownload(() => download(`smart-expense-${today()}.csv`, exportCSV(rows, data.categories, data.accounts), 'text/csv;charset=utf-8'))}><Download size={17} /> ส่งออก CSV</button><button className="button primary" onClick={() => onAdd(account || undefined)}><Plus size={18} /> เพิ่มรายการ</button></div></div>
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
