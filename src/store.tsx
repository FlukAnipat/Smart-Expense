import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import { DEMO_USER, makeDemo } from './lib/demo'
import { emptyData } from './types'
import type { Data, Draft, Row, Table, Transaction } from './types'
import { nextMonthly, today, validateDraft } from './lib/finance'
import { TEST_FIXTURES } from './lib/test-fixtures'
import { useNotifications } from './components/notifications/Notifications'

const LOCAL_KEY = 'smart-expense-demo-v1'
const TABLES: Table[] = ['accounts', 'categories', 'transactions', 'budgets', 'recurring_transactions', 'import_logs', 'savings_goals']
type Change = Record<string, unknown>
interface Store {
  profileName: string | null
  data: Data
  session: Session | null
  demo: boolean
  ready: boolean
  loading: boolean
  busy: boolean
  error: string
  online: boolean
  recovery: boolean
  setRecovery: (value: boolean) => void
  startDemo: () => void
  logout: () => Promise<void>
  refresh: (feedback?: boolean) => Promise<void>
  save: <T extends Table>(table: T, value: Change, id?: string) => Promise<void>
  remove: (table: Table, id: string) => Promise<void>
  addTransactions: (drafts: Draft[], log?: 'csv' | 'text') => Promise<void>
  runRecurring: () => Promise<number>
  deleted: Transaction | null
  deleteTransaction: (transaction: Transaction) => Promise<void>
  undoDelete: () => Promise<void>
  dismissUndo: () => void
  reviewTransactions: (ids: string[], categoryId: string, note?: string) => Promise<void>
}
const Context = createContext<Store | null>(null)
export const useStore = () => {
  const value = useContext(Context)
  if (!value) throw new Error('Store unavailable')
  return value
}
function friendlyError(error: unknown): string {
  const raw = error as { message?: string; code?: string }
  if (raw.code === '23505') return 'มีข้อมูลนี้แล้ว (รายการนำเข้า/ชื่อ/งบเดือนนี้ซ้ำ)'
  if (raw.code === '23503') return 'ข้อมูลมีรายการอ้างอิงอยู่ หรือบัญชี/หมวดหมู่ไม่ถูกต้อง กรุณาตรวจสอบก่อนลบ'
  if (raw.code === '42501') return 'ไม่มีสิทธิ์ดำเนินการ กรุณาเข้าสู่ระบบใหม่และตรวจสอบ RLS'
  if (raw.code === 'PGRST205' || raw.code === '42P01') return 'ฐานข้อมูลยังไม่ครบ กรุณารัน migrations ตาม README (รวม 202612080003_savings_goals.sql สำหรับเป้าหมาย)'
  if (raw.code === 'PGRST204' || raw.code === '42703') return 'ฐานข้อมูลยังไม่มีฟิลด์ใหม่ กรุณารัน migrations ที่ยังขาด รวม 005_personal_workflow ใน Supabase'
  return raw.message ?? 'เกิดข้อผิดพลาด กรุณาลองใหม่'
}
export function StoreProvider({ children }: { children: ReactNode }) {
  const { notify, clear: clearNotifications } = useNotifications()
  const [profileName, setProfileName] = useState<string | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [demo, setDemo] = useState(false)
  const [data, setData] = useState<Data>(emptyData)
  const [ready, setReady] = useState(!supabase)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [online, setOnline] = useState(navigator.onLine)
  const [recovery, setRecovery] = useState(false)
  const [deleted, setDeleted] = useState<Transaction | null>(null)
  const lock = useRef(false)
  const generation = useRef(0)
  const dataRef = useRef(data)
  dataRef.current = data
  const userId = demo ? DEMO_USER : session?.user.id
  const identityRef = useRef(userId)
  identityRef.current = userId
  useEffect(() => { setDeleted(null); setProfileName(null) }, [userId])
  const commitLocal = (next: Data) => {
    // Persist first: quota/private-mode failures must not be reported as a saved transaction.
    localStorage.setItem(LOCAL_KEY, JSON.stringify(next))
    dataRef.current = next
    setData(next)
  }
  useEffect(() => {
    const on = () => { setOnline(true); notify({ title: 'กลับมาออนไลน์แล้ว', tone: 'info' }) }
    const off = () => setOnline(false)
    window.addEventListener('online', on); window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [notify])
  useEffect(() => {
    if (!supabase) return
    let alive = true
    supabase.auth.getSession().then(({ data: result, error: e }) => {
      if (!alive) return
      if (e) setError(friendlyError(e))
      setSession(result.session); setReady(true)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next); setReady(true)
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
      if (event === 'SIGNED_OUT') { generation.current++; setData(emptyData()); setRecovery(false) }
    })
    return () => { alive = false; listener.subscription.unsubscribe() }
  }, [])
  const refresh = useCallback(async (feedback = false) => {
    if (!supabase || !userId || demo || identityRef.current !== userId) return
    const token = ++generation.current
    setLoading(true)
    try {
      const {data:profile,error:profileError}=await supabase.from('profiles').select('full_name').eq('user_id',userId).single()
      if(profileError) throw profileError
      const results = await Promise.all(TABLES.map(async table => {
        // Paginate: Supabase's default 1,000-row limit must not silently truncate financial totals.
        const all: unknown[] = []
        for (let offset = 0; ; offset += 1000) {
          const { data: rows, error: e } = await supabase!.from(table).select('*').eq('user_id', userId)
            .order('id').range(offset, offset + 999)
          if (e) throw e
          all.push(...rows)
          if (rows.length < 1000) break
        }
        return [table, all] as const
      }))
      if (token !== generation.current || identityRef.current !== userId) return
      setProfileName(profile.full_name)
      setData(Object.fromEntries(results) as unknown as Data)
      setError('')
      if (feedback) notify({ title: 'อัปเดตข้อมูลล่าสุดแล้ว', tone: 'info' })
    } catch (e) {
      if (token === generation.current) setError(friendlyError(e))
    } finally {
      if (token === generation.current) setLoading(false)
    }
  }, [demo, userId, notify])
  useEffect(() => {
    if (!userId || demo) return
    setData(emptyData())
    void refresh()
    // Realtime is a convenience; focus/reconnect also refreshes if the socket was interrupted.
    let timer: ReturnType<typeof setTimeout>
    const changed = () => {
        clearTimeout(timer); timer = setTimeout(() => void refresh(), 250)
    }
    let channel = supabase!.channel(`finance-${userId}`)
    for (const table of TABLES) {
      channel = channel
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table, filter: `user_id=eq.${userId}` }, changed)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table, filter: `user_id=eq.${userId}` }, changed)
        // Supabase cannot filter DELETE events by user_id under RLS (old row has PK only).
        // Subscribe to IDs only, refresh only if that ID belongs to our currently loaded data.
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table }, payload => {
          if (dataRef.current[table].some(r => r.id === payload.old.id)) changed()
        })
    }
    channel.subscribe()
    const focus = () => { if (navigator.onLine) void refresh() }
    window.addEventListener('focus', focus); window.addEventListener('online', focus)
    return () => {
      generation.current++; clearTimeout(timer)
      void supabase!.removeChannel(channel)
      window.removeEventListener('focus', focus); window.removeEventListener('online', focus)
    }
  }, [userId, demo, refresh])
  const startDemo = () => {
    if (!TEST_FIXTURES) return
    try {
      if (!window.isSecureContext) throw new Error('กรุณาเปิดเว็บผ่าน HTTPS หรือ localhost เพื่อใช้ระบบอย่างปลอดภัย บน iPhone ให้ใช้ URL HTTPS แทน LAN HTTP')
      const raw = localStorage.getItem(LOCAL_KEY)
      const next = raw ? JSON.parse(raw) as Data : makeDemo()
      // Add the newly introduced collection without resetting existing demo finances.
      if (next.savings_goals === undefined) next.savings_goals = []
      if (!TABLES.every(t => Array.isArray(next[t]))) throw new Error('ข้อมูลทดลองในเครื่องเสียหาย กรุณาตรวจสอบพื้นที่จัดเก็บของเบราว์เซอร์')
      commitLocal(next); setDemo(true); setError(''); setLoading(false)
    } catch (e) { setError(friendlyError(e)) }
  }
  async function mutate<T>(fn: () => Promise<T>): Promise<T> {
    if (lock.current) throw new Error('กำลังบันทึก กรุณารอสักครู่')
    if (!userId) throw new Error('กรุณาเข้าสู่ระบบ')
    if (!demo && !navigator.onLine) throw new Error('ไม่มีอินเทอร์เน็ต โหมดคลาวด์ต้องออนไลน์ก่อนบันทึก เพื่อป้องกันข้อมูลสูญหาย')
    lock.current = true; setBusy(true)
    try { return await fn() }
    catch (e) { throw new Error(friendlyError(e)) }
    finally { lock.current = false; setBusy(false) }
  }
  async function save<T extends Table>(table: T, value: Change, id?: string) {
    await mutate(async () => {
      const row: Change = { ...value, user_id: userId }
      if (demo) {
        const current = dataRef.current
        const existing = current[table] as Row<T>[]
        const nextRow = { ...row, id: id ?? crypto.randomUUID(), created_at: new Date().toISOString() }
        if (table === 'budgets' && current.budgets.some(b => b.id !== id && b.month === row.month && b.category_id === row.category_id))
          throw new Error('หมวดหมู่นี้มีงบประมาณในเดือนนี้แล้ว กรุณาแก้ไขรายการเดิม')
        if ((table === 'accounts' || table === 'categories') && existing.some(r => r.id !== id && 'name' in r && r.name === row.name && (!('type' in r) || r.type === row.type)))
          throw new Error('ชื่อนี้มีอยู่แล้ว')
        const next = id ? existing.map(r => r.id === id ? { ...r, ...row } : r) : [...existing, nextRow]
        commitLocal({ ...current, [table]: next })
      } else {
        const query = id ? supabase!.from(table).update(row).eq('id', id).eq('user_id', userId!)
          : supabase!.from(table).insert(row)
        const { error: e } = await query.select('id').single()
        if (e) throw e
        await refresh()
      }
    })
    const label: Record<Table,string> = { accounts:'บัญชี', categories:'หมวดหมู่', transactions:'รายการ', budgets:'งบประมาณ', recurring_transactions:'รายการประจำ', savings_goals:'เป้าหมาย', import_logs:'ประวัตินำเข้า' }
    notify({ title: `${id ? 'อัปเดต' : 'บันทึก'}${label[table]}แล้ว` })
  }
  async function remove(table: Table, id: string) {
    await mutate(async () => {
      if (demo) {
        const current = dataRef.current
        if ((table === 'accounts' || table === 'categories') &&
          [...current.transactions, ...current.recurring_transactions, ...current.budgets].some(r =>
            table === 'accounts' ? 'account_id' in r && r.account_id === id : r.category_id === id))
          throw new Error('มีรายการหรืองบประมาณใช้ข้อมูลนี้อยู่ จึงยังลบไม่ได้')
        commitLocal({ ...current, [table]: current[table].filter(r => r.id !== id) })
      } else {
        const { error: e } = await supabase!.from(table).delete().eq('id', id).eq('user_id', userId!).select('id').single()
        if (e) throw e
        await refresh()
      }
    })
    if (table !== 'transactions') notify({ title: 'ลบข้อมูลแล้ว' })
  }
  async function addTransactions(drafts: Draft[], log?: 'csv' | 'text') {
    await mutate(async () => {
      const current = dataRef.current
      drafts.forEach(d => validateDraft(d, current.categories, current.accounts))
      if (!drafts.length || drafts.length > 500) throw new Error('บันทึกได้ครั้งละ 1–500 รายการ')
      if (demo) {
        const keys = new Set(current.transactions.map(t => t.import_key).filter(Boolean))
        const transactions: Transaction[] = drafts.map(d => {
          if (d.import_key && keys.has(d.import_key)) throw new Error('ข้อความหรือรายการนี้เคยนำเข้าแล้ว')
          if (d.import_key) keys.add(d.import_key)
          return { ...d, id: crypto.randomUUID(), user_id: userId!, created_at: new Date().toISOString() }
        })
        commitLocal({
          ...current, transactions: [...current.transactions, ...transactions],
          import_logs: log ? [...current.import_logs, {
            id: crypto.randomUUID(), user_id: userId!, source: log, count: drafts.length, created_at: new Date().toISOString(),
          }] : current.import_logs,
        })
      } else {
        // Atomic RPC: transactions and import log either all commit or all roll back.
        const { error: e } = await supabase!.rpc('insert_transactions', { items: drafts, import_source: log ?? null })
        if (e) throw e
        await refresh()
      }
    })
    if (!log) notify({ title: 'บันทึกรายการเรียบร้อยแล้ว' })
  }
  async function runRecurring() {
    return mutate(async () => {
      if (!demo) {
        const { data: count, error: e } = await supabase!.rpc('process_recurring', { until_date: today() })
        if (e) throw e
        await refresh()
        return Number(count)
      }
      const current = dataRef.current
      const transactions = [...current.transactions]
      let count = 0
      const rules = current.recurring_transactions.map(rule => {
        let next = rule.next_due
        let cycles = 0
        while (rule.active && next <= today() && cycles++ < 120) {
          const key = `recurring:${rule.id}:${next}`
          if (!transactions.some(t => t.import_key === key)) {
            transactions.push({
              id: crypto.randomUUID(), user_id: userId!, account_id: rule.account_id,
              category_id: rule.category_id, type: rule.type, amount: rule.amount, note: rule.note,
              date: next, created_at: new Date().toISOString(), source: 'recurring', import_key: key,
            }); count++
          }
          next = nextMonthly(next, rule.start_date)
        }
        return { ...rule, next_due: next }
      })
      commitLocal({ ...current, transactions, recurring_transactions: rules })
      return count
    })
  }
  async function reviewTransactions(ids: string[], categoryId: string, note?: string) {
    await mutate(async () => {
      const current=dataRef.current
      const category=current.categories.find(c=>c.id===categoryId)
      const unique=new Set(ids)
      const rows=current.transactions.filter(t=>unique.has(t.id))
      if(!category || !ids.length || ids.length>200 || unique.size!==ids.length
        || rows.length!==ids.length || rows.some(t=>!t.needs_review || t.type!==category.type))
        throw new Error('เลือกหมวดให้ตรงประเภทรายการ และเลือกครั้งละไม่เกิน 200 รายการที่ยังรอจัดหมวด')
      if(note!==undefined && note.length>500) throw new Error('รายละเอียดต้องไม่เกิน 500 ตัวอักษร')
      if(demo) {
        commitLocal({...current,transactions:current.transactions.map(t=>unique.has(t.id)
          ? {...t,category_id:categoryId,needs_review:false,...(note===undefined?{}:{note:note.trim()})} : t)})
      } else {
        const {error:e}=await supabase!.rpc('review_transactions',{p_ids:ids,p_category_id:categoryId,p_note:note??null})
        if(e) throw e
        await refresh()
      }
    })
  }
  async function deleteTransaction(transaction: Transaction) {
    const owner = userId
    if (!owner || transaction.user_id !== owner) throw new Error('ไม่มีสิทธิ์ลบรายการนี้')
    await remove('transactions', transaction.id)
    if (identityRef.current === owner) setDeleted(transaction)
  }
  async function undoDelete() {
    const snapshot = deleted
    if (!snapshot || snapshot.user_id !== userId) throw new Error('ไม่พบรายการที่ย้อนกลับได้')
    await mutate(async () => {
      const current = dataRef.current
      validateDraft(snapshot, current.categories, current.accounts)
      if (demo) {
        if (current.transactions.some(t => t.id === snapshot.id || (snapshot.import_key && t.import_key === snapshot.import_key)))
          throw new Error('รายการนี้ถูกคืนค่าหรือมีรายการซ้ำแล้ว')
        commitLocal({ ...current, transactions: [...current.transactions, snapshot] })
      } else {
        const { error: e } = await supabase!.from('transactions').insert({ ...snapshot, user_id: userId })
        if (e) throw e
        await refresh()
      }
      setDeleted(previous => previous?.id === snapshot.id ? null : previous)
    })
  }
  async function logout() {
    if (!demo) {
      const { error: e } = await supabase!.auth.signOut({ scope: 'local' })
      if (e) throw new Error(friendlyError(e))
    }
    generation.current++; setDemo(false); setData(emptyData()); setLoading(false); setError(''); setDeleted(null)
    clearNotifications()
    notify({ title: 'ออกจากระบบแล้ว', tone: 'success' })
  }
  return <Context.Provider value={{
    data, session, demo, ready, loading, busy, error, online, recovery, setRecovery, profileName,
    startDemo, logout, refresh, save, remove, addTransactions, runRecurring,
    deleted, deleteTransaction, undoDelete, dismissUndo: () => setDeleted(null), reviewTransactions,
  }}>{children}</Context.Provider>
}
