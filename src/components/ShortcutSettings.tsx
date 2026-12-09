import { useCallback, useEffect, useState } from 'react'
import { Copy, KeyRound, Link2, RefreshCw, ShieldCheck, Smartphone, X } from 'lucide-react'
import { useStore } from '../store'
import { supabase } from '../lib/supabase'
import { fingerprint, today, validAmount } from '../lib/finance'
import { ConfirmDelete, Notice } from './ui'
import './ShortcutSettings.css'

interface Device {
  id: string; name: string; account_id: string; last_four: string; active: boolean
  created_at: string; expires_at: string; last_used_at: string | null; duplicate_count: number; max_amount: number
}
const COLUMNS = 'id,name,account_id,last_four,active,created_at,expires_at,last_used_at,duplicate_count,max_amount'
export default function ShortcutSettings() {
  const { demo, session, data } = useStore()
  const [devices, setDevices] = useState<Device[]>([])
  const [name, setName] = useState('iPhone ของฉัน')
  const [account, setAccount] = useState('')
  const [lastFour, setLastFour] = useState('')
  const [expense, setExpense] = useState('')
  const [income, setIncome] = useState('')
  const [maxAmount, setMaxAmount] = useState('100000')
  const [token, setToken] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [revoke, setRevoke] = useState<Device | null>(null)
  const endpoint = `${location.origin}/api/shortcut`
  const userId = session?.user.id
  const load = useCallback(async () => {
    if (!supabase || demo || !userId) return
    const { data: rows, error: e } = await supabase.from('shortcut_devices').select(COLUMNS).eq('user_id', userId).order('created_at', { ascending: false })
    if (e) {
      setError(e.code === 'PGRST205' || e.code === '42P01' ? 'ยังไม่ได้เปิดระบบอัตโนมัติ: รัน migration 202612080004_shortcut_automation.sql ก่อน' : e.message)
      return
    }
    setDevices(rows ?? [])
  }, [demo, userId])
  useEffect(() => { void load(); return () => { setToken('') } }, [load])
  const banks = data.accounts.filter(a => a.kind === 'bank' || (!a.kind && a.name !== 'เงินสด'))
  async function copy(value: string) {
    try { await navigator.clipboard.writeText(value); setMessage('คัดลอกแล้ว กรุณาเก็บ token เป็นความลับ') }
    catch { setError('คัดลอกอัตโนมัติไม่ได้ ให้เลือกข้อความและคัดลอกด้วยตนเอง') }
  }
  if (demo) return <section className="panel"><div className="panel-heading"><h2><Smartphone size={20} /> บันทึกอัตโนมัติจาก iPhone</h2></div><p className="muted">เชื่อมบัญชี Supabase จริงก่อนสร้าง token สำหรับ Shortcuts โหมดทดลองไม่รับข้อมูลจากภายนอก</p></section>
  return <section className="panel shortcut-settings">
    <div className="panel-heading"><div><h2><Smartphone size={20} /> แจ้งเตือนกรุงไทย → บันทึกอัตโนมัติ</h2><p>ใช้ Shortcuts ที่รับเนื้อหาแจ้งเตือนบน iPhone ได้แล้ว ไม่ต้องสร้าง LINE Bot</p></div><button className="icon-button" aria-label="โหลดอุปกรณ์ใหม่" onClick={() => { setError(''); void load() }}><RefreshCw size={18} /></button></div>
    <Notice><ShieldCheck size={18} /> รับเฉพาะรูปแบบ “เงินเข้า/เงินออก: … บาท … บัญชี XX1234 เมื่อ DD/MM/YY HH:mm” เลขท้ายต้องตรงกัน และบันทึกอัตโนมัติด้วยหมวดที่คุณเลือก ไม่อ่าน OTP หรือแชตทั้งหมด</Notice>
    <form onSubmit={async e => {
      e.preventDefault(); setBusy(true); setError(''); setMessage('')
      try {
        if (!navigator.onLine) throw new Error('ต้องออนไลน์เพื่อเชื่อมอุปกรณ์')
        if (!/^\d{4}$/.test(lastFour)) throw new Error('กรุณาระบุเลขท้ายบัญชี 4 หลักให้ตรงแจ้งเตือน')
        if (!name.trim() || !account || !expense || !income) throw new Error('เลือกชื่ออุปกรณ์ บัญชี และหมวดเริ่มต้นให้ครบ')
        const bytes = crypto.getRandomValues(new Uint8Array(32))
        const raw = 'se_' + btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
        const { error: e } = await supabase!.rpc('register_shortcut_device', {
          p_name: name.trim(), p_token_hash: await fingerprint(raw), p_account_id: account, p_last_four: lastFour,
          p_expense_category_id: expense, p_income_category_id: income, p_max_amount: validAmount(maxAmount),
        })
        if (e) throw e
        setToken(raw); setMessage('สร้าง token แล้ว แสดงครั้งเดียว คัดลอกไปตั้ง Shortcut ก่อนปิดหน้านี้')
        await load()
      } catch (e) { setError((e as Error).message) }
      finally { setBusy(false) }
    }}>
      <label>ชื่ออุปกรณ์<input required maxLength={80} value={name} onChange={e => setName(e.target.value)} /></label>
      <div className="form-grid"><label>บัญชีธนาคารปลายทาง<select required value={account} onChange={e => {
        setAccount(e.target.value)
        const a = banks.find(a => a.id === e.target.value)
        if (a?.last_four) setLastFour(a.last_four)
      }}><option value="">เลือกบัญชีกรุงไทยของคุณ</option>{banks.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        <label>เลขท้ายบัญชีในข้อความ<input inputMode="numeric" required maxLength={4} pattern="[0-9]{4}" value={lastFour} onChange={e => setLastFour(e.target.value)} placeholder="1234" /></label></div>
      <div className="form-grid"><label>หมวดรายจ่ายเริ่มต้น<select required value={expense} onChange={e => setExpense(e.target.value)}><option value="">เลือก เช่น รายจ่ายอื่น ๆ</option>{data.categories.filter(c => c.type === 'expense').map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label>หมวดรายรับเริ่มต้น<select required value={income} onChange={e => setIncome(e.target.value)}><option value="">เลือก เช่น รายรับอื่น ๆ</option>{data.categories.filter(c => c.type === 'income').map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label></div>
      <label>วงเงินนำเข้าสูงสุดต่อรายการ (บาท)<input inputMode="decimal" required value={maxAmount} onChange={e => setMaxAmount(e.target.value)} /></label>
      <p className="fine-print">จำกัด 200 รายการ/24 ชั่วโมงต่อผู้ใช้ · token หมดอายุใน 1 ปี · ถ้าเลือกหมวดเริ่มต้นแล้ว ไม่เดาหมวดจากจำนวนเงิน สามารถแก้หมวดภายหลังในประวัติ</p>
      <button type="submit" className="button primary" disabled={busy || Boolean(token)}><KeyRound size={18} /> {busy ? 'กำลังสร้าง…' : 'สร้าง token สำหรับ Shortcut'}</button>
    </form>
    {error && <Notice tone="error">{error}</Notice>}{message && <Notice tone="success">{message}</Notice>}
    {token && <div className="shortcut-token-panel">
      <div className="panel-heading"><h3>ข้อมูลที่ใส่ใน Shortcuts</h3><button className="icon-button" type="button" aria-label="ปิดและล้าง token ที่แสดง" onClick={() => setToken('')}><X size={18} /></button></div>
      <p className="fine-print">token มีสิทธิ์เพิ่มรายการให้บัญชีนี้เท่านั้น ไม่ใช่รหัสธนาคาร อย่าแชร์ภาพ/ลิงก์ที่มี token หากหลุดให้ปิดอุปกรณ์ด้านล่างแล้วสร้างใหม่</p>
      <label>URL<input readOnly value={endpoint} /></label><button type="button" className="text-button" onClick={() => void copy(endpoint)}><Copy size={16} /> คัดลอก URL</button>
      <label>Authorization header<textarea readOnly rows={2} value={`Bearer ${token}`} spellCheck={false} autoComplete="off" /></label><button type="button" className="text-button" onClick={() => void copy(`Bearer ${token}`)}><Copy size={16} /> คัดลอก Authorization</button>
      <ol className="install-steps"><li>เพิ่ม “รับเนื้อหาของ URL” ต่อจาก trigger แจ้งเตือน</li><li>URL ตามด้านบน · Method: <strong>POST</strong></li><li>Headers: <strong>Authorization</strong> ใส่ค่าที่คัดลอก</li><li>Request Body: <strong>JSON</strong> · เพิ่มช่อง <strong>text</strong> ชนิดข้อความ</li><li>ค่า text เลือกตัวแปร <strong>เนื้อหา</strong> ของแจ้งเตือน ไม่พิมพ์ชื่อตัวแปรเป็นข้อความ</li><li>ทดสอบครั้งแรกเพิ่ม Boolean <strong>dry_run = true</strong> จะตรวจแต่ไม่บันทึก</li><li>เมื่อได้ status <strong>validated</strong> ให้เอา dry_run ออก แล้วลบ action “แสดง” เพื่อไม่ให้ถามทุกครั้ง</li></ol>
      <button className="button secondary full" type="button" disabled={busy} onClick={async () => {
        setBusy(true); setError(''); setMessage('')
        const d = today().split('-')
        const text = `เงินออก: -1.00 บาท จากบัญชี XX${lastFour} เมื่อ ${d[2]}/${d[1]}/${String(Number(d[0]) + 543).slice(-2)} 12:00`
        try {
          const response = await fetch('/api/shortcut', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ text, dry_run: true }) })
          const result = await response.json()
          if (!response.ok || !result.ok) throw new Error(result.error ?? 'API ไม่พร้อมใช้งาน')
          setMessage(`เชื่อมต่อสำเร็จ: ${result.status} — ไม่ได้บันทึกรายการทดสอบ`)
        } catch (e) { setError(`ทดสอบไม่สำเร็จ: ${(e as Error).message} (Vite dev/preview ไม่รัน Vercel API ต้องทดสอบบน Vercel)`) }
        finally { setBusy(false) }
      }}><Link2 size={18} /> ทดสอบ API โดยไม่บันทึกเงิน</button>
    </div>}
    <div className="shortcut-device-list"><h3>อุปกรณ์ที่เชื่อมไว้</h3>{!devices.length && <p className="fine-print">ยังไม่มีอุปกรณ์</p>}{devices.map(d => <div className="shortcut-device" key={d.id}>
      <div><strong>{d.name} · XX{d.last_four}</strong><small>{data.accounts.find(a => a.id === d.account_id)?.name} · {d.active && new Date(d.expires_at).getTime() > Date.now() ? 'เปิดใช้งาน' : 'ปิด/หมดอายุ'}</small><small>รับล่าสุด: {d.last_used_at ? new Date(d.last_used_at).toLocaleString('th-TH') : 'ยังไม่รับข้อมูล'} · กันซ้ำ {d.duplicate_count} ครั้ง</small></div>
      <button type="button" className="button secondary" disabled={!d.active || busy} onClick={() => setRevoke(d)}>ปิดการเชื่อมต่อ</button>
    </div>)}</div>
    <p className="fine-print">แจ้งเตือนคือข้อมูลจากอุปกรณ์ ไม่ใช่ API ยืนยันของธนาคาร ข้อความที่ยอด/ประเภท/บัญชี/วัน/นาทีเหมือนกันจะถือว่าซ้ำ อาจต้องตรวจรายการจริงที่เกิดเหมือนกันในนาทีเดียว และรายการที่บันทึกด้วยมือ/CSV ไม่ถูกจับซ้ำข้ามช่องทางอัตโนมัติ</p>
    {revoke && <ConfirmDelete title={revoke.name} dialogTitle="ปิดการเชื่อมต่ออุปกรณ์" actionLabel="ปิดการเชื่อมต่อ" description="อุปกรณ์นี้จะส่งรายการใหม่ไม่ได้ ธุรกรรมเดิมยังอยู่ หากต้องการเชื่อมอีกครั้งให้สร้าง token ใหม่" onClose={() => setRevoke(null)} onConfirm={async () => {
      const { error: e } = await supabase!.rpc('revoke_shortcut_device', { p_id: revoke.id })
      if (e) throw e
      setToken(''); await load()
    }} />}
  </section>
}
