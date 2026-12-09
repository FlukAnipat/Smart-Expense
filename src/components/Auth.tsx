import { useState } from 'react'
import type { FormEvent } from 'react'
import { Wallet, ArrowRight, ShieldCheck, Smartphone, ChartNoAxesCombined, Eye, EyeOff, PiggyBank } from 'lucide-react'
import { useStore } from '../store'
import { configured, supabase } from '../lib/supabase'
import { Notice, Submit } from './ui'
import { displayName, validLoginName } from '../lib/login-name'
import { TEST_FIXTURES } from '../lib/test-fixtures'
import { useNotifications } from './notifications/Notifications'
import './Auth.css'

export function PasswordReset() {
  const { notify } = useNotifications()
  const { setRecovery } = useStore()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return <div className="auth-page"><div className="auth-card"><h1>ตั้งรหัสผ่านใหม่</h1><form onSubmit={async e => {
    e.preventDefault(); setBusy(true); setError('')
    try {
      const { error: err } = await supabase!.auth.updateUser({ password })
      if (err) throw err
      notify({title:'เปลี่ยนรหัสผ่านแล้ว'}); setRecovery(false); history.replaceState(null, '', '/')
    } catch (e) { setError((e as Error).message) }
    finally { setBusy(false) }
  }}><label>รหัสผ่านใหม่<input type="password" minLength={8} required autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} /></label>
    {error && <Notice tone="error">{error}</Notice>}<Submit busy={busy}>เปลี่ยนรหัสผ่าน</Submit></form></div></div>
}
export default function Auth() {
  const { notify, clear } = useNotifications()
  const { startDemo, error: storeError } = useStore()
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault(); setError(''); setMessage('')
    if (!supabase) { setError('ยังไม่ได้เชื่อม Supabase กรุณาตั้งค่าการเชื่อมต่อก่อนเข้าสู่ระบบ'); return }
    setBusy(true)
    try {
      if (mode === 'login') {
        if(email.includes('@')) {
          const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
          if (err) throw err
        } else {
          const response=await fetch('/api/username-login',{method:'POST',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({username:email.trim(),password}),signal:AbortSignal.timeout(20000)})
          const result=await response.json()
          if(!response.ok || !result.ok) throw new Error(result.error??'เข้าสู่ระบบไม่สำเร็จ กรุณาใช้อีเมลก่อน')
          const {error:err}=await supabase.auth.setSession({access_token:result.access_token,refresh_token:result.refresh_token})
          if(err) throw err
        }
        clear()
        notify({title:'เข้าสู่ระบบสำเร็จ'})
      } else if (mode === 'signup') {
        if (!validLoginName(name)) throw new Error('ชื่อที่แสดงต้องมี 1–80 ตัวอักษร และไม่มี @ หรืออักขระควบคุม')
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(), password, options: { data: { full_name: displayName(name) }, emailRedirectTo: location.origin },
        })
        if (err) {
          if (err.message.includes('Database error saving new user')) throw new Error('สมัครไม่สำเร็จ ชื่อที่แสดงอาจซ้ำ กรุณาลองชื่ออื่น หากยังไม่ได้ให้ตรวจ migration 007')
          throw err
        }
        if (!data.session) setMessage('ส่งลิงก์ยืนยันแล้ว กรุณาตรวจสอบอีเมล (รวมโฟลเดอร์สแปม) ก่อนเข้าสู่ระบบ')
        else notify({title:'สร้างบัญชีสำเร็จ'})
      } else {
        const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin })
        if (err) throw err
        setMessage('หากมีบัญชีนี้ในระบบ คุณจะได้รับอีเมลสำหรับตั้งรหัสผ่านใหม่')
      }
    } catch (e) {
      const msg = (e as Error).message
      setError(msg.includes('Invalid login') ? 'ชื่อผู้ใช้ อีเมล หรือรหัสผ่านไม่ถูกต้อง' : msg.includes('Email not confirmed') ? 'กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ' : msg.includes('JSON') ? 'ระบบล็อกอิน username ยังไม่พร้อม กรุณาใช้อีเมลก่อน' : msg)
    } finally { setBusy(false) }
  }
  return <div className="auth-page auth-screen">
    <header className="auth-mobile-intro">
      <a className="auth-mobile-brand" href="/" aria-label="Smart Expense หน้าหลัก"><span className="auth-mobile-mark"><Wallet size={23} aria-hidden="true" /></span><span>smart<span className="auth-brand-light">expense</span><small>พื้นที่ส่วนตัวสำหรับการเงินของคุณ</small></span></a>
      <p className="auth-mobile-tagline">ดูแลเงินวันนี้<br /><span>ให้ทุกวันคล่องตัวกว่าเดิม</span></p>
      <div className="auth-mobile-features" aria-label="ฟีเจอร์หลัก">
        <span><Wallet size={17} aria-hidden="true" />บันทึกรายรับ–รายจ่าย</span>
        <span><PiggyBank size={17} aria-hidden="true" />วางงบประมาณ</span>
        <span><ChartNoAxesCombined size={17} aria-hidden="true" />ดูภาพรวม</span>
      </div>
    </header>
    <section className="auth-story">
      <a className="brand" href="/"><span className="brand-icon"><Wallet size={25} /></span><span>smart<span className="brand-light">expense</span><small>YOUR EVERYDAY MONEY COMPANION</small></span></a>
      <span className="eyebrow">น้อยขั้นตอน · มากความเข้าใจ</span>
      <h1>เงินทุกบาท<br />มีเรื่องราว<span>ดูแลให้ดีกว่าเดิม</span></h1>
      <p>พื้นที่ส่วนตัวสำหรับการเงินของคุณ<br />บันทึกง่าย มองเห็นภาพรวม พร้อมเริ่มต้นใหม่ทุกวัน</p>
      <div className="auth-features"><span><Smartphone size={19} /> พร้อมใช้บน iPhone</span><span><ChartNoAxesCombined size={19} /> เข้าใจการใช้จ่าย</span><span><ShieldCheck size={19} /> ข้อมูลแยกตามผู้ใช้</span></div>
      <div className="auth-illustration"><div className="mini-card"><span>การเงินที่ดี เริ่มจากการมองเห็น</span><strong>ชีวิตเบาขึ้น เมื่อเงินชัดเจน</strong><div className="mini-bars">{[30, 46, 38, 65, 53, 80, 92].map((h, i) => <i key={i} style={{ height: h }} />)}</div><small>YOUR MONEY, YOUR PEACE OF MIND.</small></div></div>
    </section>
    <section className="auth-card">
      <span className="eyebrow">SMART EXPENSE TRACKER</span>
      <h2>{mode === 'login' ? 'ยินดีต้อนรับ' : mode === 'signup' ? 'เริ่มต้นดูแลเงินของคุณ' : 'ลืมรหัสผ่าน?'}</h2>
      {mode === 'forgot' && <p className="muted">รับลิงก์ตั้งรหัสผ่านใหม่ทางอีเมล</p>}
      {mode !== 'forgot' && <div className="segmented">
        <button className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setError(''); setMessage('') }}>เข้าสู่ระบบ</button>
        <button className={mode === 'signup' ? 'active' : ''} onClick={() => { setMode('signup'); setError(''); setMessage('') }}>สมัครสมาชิก</button>
      </div>}
      <form onSubmit={submit}>
        {mode === 'signup' && <label>ชื่อที่แสดง (ใช้เข้าสู่ระบบ)<input value={name} maxLength={80} required autoComplete="username" onChange={e => setName(e.target.value)} placeholder="เช่น Fluk" /></label>}
        <label>{mode==='login'?'ชื่อผู้ใช้หรืออีเมล':'อีเมล'}<input type={mode==='login'?'text':'email'} required autoCapitalize="none" autoCorrect="off" autoComplete={mode==='login'?'username':'email'} value={email} onChange={e => setEmail(e.target.value)} placeholder={mode==='login'?'username':'you@example.com'} /></label>
        {mode !== 'forgot' && <label>รหัสผ่าน<div className="password-input"><input type={show ? 'text' : 'password'} required minLength={8} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="อย่างน้อย 8 ตัวอักษร" /><button type="button" className="icon-button" aria-label={show ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'} onClick={() => setShow(!show)}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></label>}
        {(error || storeError) && <Notice tone="error">{error || storeError}</Notice>}
        {message && <Notice tone="success">{message}</Notice>}
        <Submit busy={busy} busyLabel={mode === 'login' ? 'กำลังเข้าสู่ระบบ…' : mode === 'signup' ? 'กำลังสร้างบัญชี…' : 'กำลังส่งลิงก์…'}>{mode === 'login' ? 'เข้าสู่ระบบ' : mode === 'signup' ? 'สร้างบัญชีฟรี' : 'ส่งลิงก์ตั้งรหัสผ่าน'}</Submit>
      </form>
      <button className="text-button auth-forgot" onClick={() => { setMode(mode === 'forgot' ? 'login' : 'forgot'); setError(''); setMessage('') }}>{mode === 'forgot' ? 'กลับไปเข้าสู่ระบบ' : 'ลืมรหัสผ่าน?'}</button>
      {TEST_FIXTURES && <button className="button secondary full" onClick={startDemo}>ลองใช้โหมดทดลอง <ArrowRight size={17} /></button>}
      {!configured && <Notice>ยังไม่ได้เชื่อม Supabase กรุณาตั้งค่าระบบจริงตาม DEPLOY-VERCEL.md ก่อนใช้งาน</Notice>}
    </section>
    <p className="auth-mobile-security"><ShieldCheck size={17} aria-hidden="true" /><span>ไม่เข้าถึงบัญชีธนาคารโดยตรง<br />และไม่สามารถโอนเงินแทนคุณ</span></p>
  </div>
}
