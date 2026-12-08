import { useEffect, useState } from 'react'
import { UserRound } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useStore } from '../store'
import { Notice } from './ui'
export default function UsernameSettings() {
  const {session,demo}=useStore()
  const [username,setUsername]=useState('')
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [message,setMessage]=useState('')
  const id=session?.user.id
  useEffect(()=>{
    if(demo || !id || !supabase) return
    let alive=true
    void supabase.from('profiles').select('username').eq('user_id',id).maybeSingle().then(({data,error:e})=>{
      if(!alive) return
      if(e) setError('ต้องรัน migrations 005_personal_workflow และ 006_profile_username ก่อนตั้ง username')
      else setUsername(data?.username??'')
    })
    return ()=>{alive=false}
  },[demo,id])
  if(demo) return null
  return <section className="panel"><div className="panel-heading"><h2><UserRound size={19}/> เข้าสู่ระบบให้ง่ายขึ้น</h2></div><p className="muted">ตั้ง username ให้บัญชีเดิม ใช้รหัสผ่านเดิม ไม่ต้องสมัครใหม่ อีเมลยังใช้ล็อกอินและกู้รหัสผ่านได้</p>
    <form onSubmit={async e=>{
      e.preventDefault();setBusy(true);setError('');setMessage('')
      try {
        const normalized=username.trim().toLowerCase()
        const {error:e}=await supabase!.rpc('set_login_username',{p_username:normalized})
        if(e) throw e
        setUsername(normalized);setMessage('บันทึก username แล้ว ใช้คู่กับรหัสผ่านเดิมได้เมื่อเปิด API username บน Vercel แล้ว')
      } catch(e) {setError((e as Error).message)} finally {setBusy(false)}
    }}><label>ชื่อผู้ใช้ (username)<input required minLength={3} maxLength={30} pattern="[a-zA-Z0-9][a-zA-Z0-9_.\-]{2,29}" autoCapitalize="none" autoCorrect="off" autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)} placeholder="เช่น fluk"/></label><p className="fine-print">3–30 ตัว ใช้ภาษาอังกฤษ ตัวเลข จุด ขีดกลาง หรือขีดล่าง ไม่แยกตัวพิมพ์เล็ก/ใหญ่ · อย่าใส่รหัสผ่านในช่องนี้</p><button className="button primary" disabled={busy}>{busy?'กำลังบันทึก…':'บันทึก username'}</button></form>
    {error && <Notice tone="error">{error}</Notice>}{message && <Notice tone="success">{message}</Notice>}
  </section>
}
