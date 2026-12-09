import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { LayoutDashboard, ArrowLeftRight, ChartNoAxesCombined, PiggyBank, Wallet, Tags, Repeat2, Import, Settings as SettingsIcon, LogOut, Plus, Menu, X, ChevronRight, RefreshCw, Cloud, Laptop, WifiOff, Target, Inbox } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useStore } from './store'
import type { Transaction } from './types'
import { currentMonth } from './lib/finance'
import Auth, { PasswordReset } from './components/Auth'
import { ConfirmAction, Empty, Notice } from './components/ui'
import TransactionForm from './components/TransactionForm'
import { ThemeToggle } from './components/AppearanceControls'
import Skeleton from './components/Skeleton'
import UndoToast from './components/UndoToast'
import { useNotifications } from './components/notifications/Notifications'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const Transactions = lazy(() => import('./pages/Transactions'))
const Reports = lazy(() => import('./pages/Reports'))
const Budgets = lazy(() => import('./pages/Budgets'))
const Wallets = lazy(() => import('./pages/Wallets'))
const Categories = lazy(() => import('./pages/Categories'))
const RecurringPage = lazy(() => import('./pages/Recurring'))
const ImportPage = lazy(() => import('./pages/Import'))
const Settings = lazy(() => import('./pages/Settings'))
const Goals = lazy(() => import('./pages/Goals'))
const Review = lazy(() => import('./pages/Review'))
const NAV: { id: string; label: string; icon: LucideIcon; group: number }[] = [
  { id: 'dashboard', label: 'ภาพรวมการเงิน', icon: LayoutDashboard, group: 0 },
  { id: 'transactions', label: 'รายการรับ–จ่าย', icon: ArrowLeftRight, group: 0 },
  { id: 'review', label: 'รอจัดหมวด', icon: Inbox, group: 0 },
  { id: 'budget', label: 'งบประมาณ', icon: PiggyBank, group: 0 },
  { id: 'goals', label: 'เป้าหมายที่อยากได้', icon: Target, group: 0 },
  { id: 'reports', label: 'รายงานและวิเคราะห์', icon: ChartNoAxesCombined, group: 0 },
  { id: 'wallets', label: 'บัญชีเงิน', icon: Wallet, group: 1 },
  { id: 'categories', label: 'หมวดหมู่', icon: Tags, group: 1 },
  { id: 'recurring', label: 'รายการประจำ', icon: Repeat2, group: 1 },
  { id: 'import', label: 'นำเข้ารายการ', icon: Import, group: 1 },
  { id: 'settings', label: 'ตั้งค่าและสำรองข้อมูล', icon: SettingsIcon, group: 2 },
]
function getPage() {
  const path = location.hash.slice(1).split('?')[0]
  return NAV.some(n => n.id === path) ? path : 'dashboard'
}
function getTransactionAccount() {
  return getPage() === 'transactions' ? new URLSearchParams(location.hash.split('?')[1] ?? '').get('account') ?? '' : ''
}
export default function App() {
  const { notify } = useNotifications()
  const { data, demo, session, ready, error, online, loading, logout: performLogout, refresh: reload, recovery, profileName } = useStore()
  const [confirmLogout, setConfirmLogout] = useState(false)
  const [confirmUpdate, setConfirmUpdate] = useState(false)
  async function logout() { setConfirmLogout(true) }
  const refresh = () => reload(true)
  const [page, setPage] = useState(getPage)
  const [menu, setMenu] = useState(false)
  const [month, setMonth] = useState(currentMonth())
  const [form, setForm] = useState<Transaction | 'new' | null>(null)
  const [entryAccount, setEntryAccount] = useState('')
  const [transactionAccount, setTransactionAccount] = useState(getTransactionAccount)
  const [dashboardAccount, setDashboardAccount] = useState('')
  useEffect(() => { setDashboardAccount('') }, [demo, session?.user.id])
  const [update, setUpdate] = useState(false)
  const sidebarRef = useRef<HTMLElement>(null)
  const launchIdentity = useRef<string | null>(null)
  useEffect(() => {
    const identity = demo ? 'local-demo' : session?.user.id
    if (!identity) { launchIdentity.current = null; return }
    if (loading || !data.accounts.length || launchIdentity.current === identity) return
    launchIdentity.current = identity
    // Bank notifications already save automatically. Real users land on their overview,
    // without a manual-entry dialog on every launch. Preserve demo's guided quick entry.
    if (demo && getPage() === 'dashboard') setForm('new')
  }, [demo, session?.user.id, loading, data.accounts.length])
  useEffect(() => {
    const hash = () => { setPage(getPage()); setTransactionAccount(getTransactionAccount()); setMenu(false); window.scrollTo(0, 0) }
    const available = () => setUpdate(true)
    window.addEventListener('hashchange', hash); window.addEventListener('pwa-update', available)
    return () => { window.removeEventListener('hashchange', hash); window.removeEventListener('pwa-update', available) }
  }, [])
  useEffect(() => {
    if (!menu) return
    const previous = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    // Focus after the newly opened drawer's visibility has been applied by the browser.
    const frame = requestAnimationFrame(() => sidebarRef.current?.querySelector<HTMLElement>('.mobile-close')?.focus({ preventScroll: true }))
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenu(false)
      if (e.key !== 'Tab') return
      const nodes = [...(sidebarRef.current?.querySelectorAll<HTMLButtonElement>('button:not([disabled])') ?? [])].filter(n => n.offsetParent !== null)
      const first = nodes[0], last = nodes[nodes.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus() }
    }
    document.addEventListener('keydown', key)
    return () => {
      cancelAnimationFrame(frame); document.body.style.overflow = overflow
      document.removeEventListener('keydown', key); previous?.focus({ preventScroll: true })
    }
  }, [menu])
  const navigate = (id: string, accountId?: string) => {
    location.hash = id === 'transactions' && accountId ? `${id}?account=${encodeURIComponent(accountId)}` : id
    setTransactionAccount(id === 'transactions' ? accountId ?? '' : '')
    setPage(id); setMenu(false)
  }
  const onAdd = () => { setEntryAccount(''); setForm('new') }
  const onEdit = (t: Transaction) => setForm(t)
  if (!ready) return <Skeleton full />
  if (recovery) return <><ThemeToggle floating /><PasswordReset /></>
  if (!demo && !session) return <><ThemeToggle floating /><Auth /></>
  const active = NAV.find(n => n.id === page)!
  const userName = demo ? 'ผู้ใช้โหมดทดลอง' : profileName || 'บัญชีส่วนตัว'
  return <div className="app-shell">
    <a className="skip-link" href="#main">ข้ามไปเนื้อหา</a>
    {menu && <button className="sidebar-backdrop" aria-label="ปิดเมนู" onClick={() => setMenu(false)} />}
    <aside ref={sidebarRef} className={`sidebar ${menu ? 'open' : ''}`} aria-label="เมนูหลัก">
      <button className="brand" onClick={() => navigate('dashboard')}><span className="brand-icon"><Wallet size={25} /></span><span>smart<span className="brand-light">expense</span><small>EVERY BAHT, A BETTER DAY.</small></span></button>
      <button className="mobile-close icon-button" onClick={() => setMenu(false)} aria-label="ปิดเมนู"><X size={22} /></button>
      <div className="workspace-label">พื้นที่การเงินของฉัน</div>
      <nav>{[0, 1, 2].map(group => <div className="nav-group" key={group}>{group === 1 && <span className="nav-group-label">จัดการการเงิน</span>}{NAV.filter(n => n.group === group).map(n => <button key={n.id} className={`nav-link ${page === n.id ? 'active' : ''}`} aria-current={page === n.id ? 'page' : undefined} onClick={() => navigate(n.id)}><n.icon size={19} strokeWidth={1.8} /><span>{n.label}</span>{n.id === 'import' && <small className="new-tag">SMART</small>}</button>)}</div>)}</nav>
      <div className="sidebar-bottom"><div className="sidebar-promo"><span className="promo-leaf">✦</span><strong>เล็กน้อยในทุกวัน<br />สู่เป้าหมายที่ยิ่งใหญ่</strong><p>เริ่มจากการรู้ว่าเงินไปไหน</p><button onClick={() => navigate('budget')}>วางแผนงบประมาณ <ChevronRight size={15} /></button></div><div className="local-status">{demo ? <Laptop size={15} /> : <Cloud size={15} />}<span>{demo ? 'โหมดทดลอง · บนอุปกรณ์นี้' : 'เชื่อมต่อ Supabase'}</span><i className="live-dot" /></div></div>
    </aside>
    <div className="app-content" inert={menu}>
      <header className="topbar"><div className="topbar-left"><button className="icon-button mobile-menu" onClick={() => setMenu(!menu)} aria-label="เปิดเมนู" aria-expanded={menu}><Menu size={23} /></button><span className="breadcrumb"><span>พื้นที่ของฉัน</span> <ChevronRight size={13} /> <strong>{active.label}</strong></span></div><div className="topbar-right"><span className={`connection-pill ${!online ? 'offline' : ''}`}>{online ? <span className="live-dot" /> : <WifiOff size={13} />}{demo ? 'ทดลอง' : online ? 'เชื่อมต่อแล้ว' : 'ออฟไลน์'}</span><ThemeToggle />{!demo && <button className="icon-button" aria-label="รีเฟรชข้อมูล" title="รีเฟรชข้อมูล" onClick={() => void refresh()} disabled={loading}><RefreshCw size={17} className={loading ? 'spin' : ''} /></button>}<div className="topbar-divider" /><div className="user-avatar">{userName.slice(0, 1)}</div><div className="user-info"><strong>{userName}</strong><small>{demo ? 'ข้อมูลตัวอย่าง · ไม่ใช่ยอดเงินจริง' : 'บัญชีส่วนตัว'}</small></div><button className="icon-button" aria-label="ออกจากระบบ" title="ออกจากระบบ" onClick={() => void logout().catch(() => notify({title:'ออกจากระบบไม่สำเร็จ',description:'ตรวจการเชื่อมต่อแล้วลองอีกครั้ง',tone:'error'}))}><LogOut size={17} /></button></div></header>
      <main id="main" className="main-content">
        {demo && <div className="demo-banner"><Laptop size={15} /><span>โหมดทดลอง: ข้อมูลตัวอย่างเก็บเฉพาะเบราว์เซอร์นี้ ไม่ซิงก์ข้ามอุปกรณ์</span><button onClick={() => void logout()}>ใช้บัญชีจริง <ChevronRight size={13} /></button></div>}
        {!online && <Notice tone="warning"><WifiOff size={16} /> ไม่มีอินเทอร์เน็ต {demo ? 'โหมดทดลองยังบันทึกบนเครื่องได้' : 'เชื่อมต่ออินเทอร์เน็ตก่อนโหลดหรือบันทึกข้อมูล ยอดที่แสดงอาจไม่ใช่ยอดล่าสุด'}</Notice>}
        {error && <Notice tone="error">{error} <button className="text-button" onClick={() => void refresh()}>ลองอีกครั้ง</button></Notice>}
        {update && <Notice>มีเวอร์ชันใหม่ กรุณาบันทึกงานก่อนอัปเดต <button className="text-button" onClick={() => setConfirmUpdate(true)}>อัปเดตตอนนี้</button></Notice>}
        {!demo && error && !data.accounts.length ? <section className="panel"><Empty title="ยังไม่สามารถโหลดข้อมูลจริง" detail="ระบบไม่ใช้ข้อมูลตัวอย่างแทนยอดเงินจริง กรุณาตรวจสอบการเชื่อมต่อและฐานข้อมูลก่อน" action={<button className="button primary" onClick={() => void refresh()}>ลองโหลดอีกครั้ง</button>} /></section> :
          loading && !data.accounts.length ? <Skeleton /> :
          <Suspense fallback={<Skeleton />}>
            {page === 'dashboard' && <Dashboard onAdd={accountId => { setEntryAccount(accountId ?? ''); setForm('new') }} onEdit={onEdit} navigate={navigate} month={month} setMonth={setMonth} selectedAccountId={dashboardAccount} onSelectAccount={setDashboardAccount} />}
            {page === 'transactions' && <Transactions onAdd={accountId => { setEntryAccount(accountId ?? ''); setForm('new') }} onEdit={onEdit} initialAccount={transactionAccount} />}
            {page === 'review' && <Review onEdit={onEdit} />}
            {page === 'budget' && <Budgets month={month} setMonth={setMonth} />}
            {page === 'goals' && <Goals />}
            {page === 'reports' && <Reports month={month} setMonth={setMonth} />}
            {page === 'wallets' && <Wallets />}
            {page === 'categories' && <Categories />}
            {page === 'recurring' && <RecurringPage />}
            {page === 'import' && <ImportPage />}
            {page === 'settings' && <Settings />}
          </Suspense>}
        <footer className="page-footer"><span>Smart Expense <span>·</span> เงินชัดเจน ชีวิตเบาขึ้น</span><span>สร้างนิสัยการเงินที่ดี ทีละวัน <span className="footer-sparkle">✦</span></span></footer>
      </main>
    </div>
    <nav className="mobile-nav" aria-label="เมนูมือถือ" inert={menu}><button className={page === 'dashboard' ? 'active' : ''} onClick={() => navigate('dashboard')}><LayoutDashboard size={21} /><span>ภาพรวม</span></button><button className={page === 'transactions' ? 'active' : ''} onClick={() => navigate('transactions')}><ArrowLeftRight size={21} /><span>รายการ</span></button><button className="mobile-add" aria-label="เพิ่มรายการใหม่" onClick={onAdd}><span><Plus size={26} /></span></button><button className={page === 'reports' ? 'active' : ''} onClick={() => navigate('reports')}><ChartNoAxesCombined size={21} /><span>รายงาน</span></button><button className={page === 'wallets' ? 'active' : ''} onClick={() => navigate('wallets')}><Wallet size={21} /><span>บัญชี</span></button></nav>
    <button className="desktop-quick-add" aria-label="เพิ่มรายการใหม่" onClick={onAdd}><Plus size={24} /><span>เพิ่มรายการ</span></button>
    {confirmLogout && <ConfirmAction title="ยืนยันการออกจากระบบ" actionLabel="ออกจากระบบ" intent="logout"
      description={<>คุณต้องเข้าสู่ระบบอีกครั้งเพื่อใช้งาน<small>ข้อมูลที่บันทึกแล้วจะไม่ถูกลบ</small></>}
      onClose={() => setConfirmLogout(false)} onConfirm={performLogout} />}
    {confirmUpdate && <ConfirmAction title="ยืนยันการอัปเดตแอป" actionLabel="อัปเดตและโหลดใหม่" intent="update"
      description="แอปจะโหลดหน้าใหม่ ข้อมูลที่ยังไม่ได้กดบันทึกอาจหาย กรุณาบันทึกงานก่อนดำเนินการ"
      onClose={() => setConfirmUpdate(false)} onConfirm={async () => { window.dispatchEvent(new Event('pwa-apply')) }} />}
    {form && <TransactionForm transaction={form === 'new' ? undefined : form} initial={form === 'new' && entryAccount ? { account_id: entryAccount } : undefined} onClose={() => setForm(null)} />}
    <UndoToast />
  </div>
}
