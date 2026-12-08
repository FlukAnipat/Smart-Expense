import { useEffect, useState } from 'react'
import { UserRound } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useStore } from '../store'
import { Notice } from './ui'
import { displayName, validLoginName } from '../lib/login-name'
export default function UsernameSettings() {
  const {session,demo}=useStore()
  const [username,setUsername]=useState(String(session?.user.user_metadata.full_name ?? ''))
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [message,setMessage]=useState('')
  const id=session?.user.id
  useEffect(()=>{
    if(demo || !id || !supabase) return
    let alive=true
    void supabase.from('profiles').select('full_name').eq('user_id',id).maybeSingle().then(({data,error:e})=>{
      if(!alive) return
      if(e) setError('โหลดชื่อผู้ใช้ไม่สำเร็จ กรุณาลองใหม่')
      else setUsername(data?.full_name??'')
    })
    return ()=>{alive=false}
  },[demo,id])
  if(demo) return null
  return <section className="panel"><div className="panel-heading"><h2><UserRound size={19}/> ชื่อของฉัน</h2></div><p className="muted">ชื่อที่แสดงคือ username ใช้ชื่อเดียวกันทั้งในแอปและตอนเข้าสู่ระบบ อีเมลยังใช้ล็อกอินและกู้รหัสผ่านได้</p>
    <form onSubmit={async e=>{
      e.preventDefault();setBusy(true);setError('');setMessage('')
      try {
        if (!validLoginName(username)) throw new Error('ชื่อที่แสดงต้องมี 1–80 ตัวอักษร และไม่มี @ หรืออักขระควบคุม')
        const normalized=displayName(username)
        const {error:e}=await supabase!.rpc('set_login_username',{p_username:normalized})
        if(e) throw e
        setUsername(normalized)
        const {error:metadataError}=await supabase!.auth.updateUser({data:{full_name:normalized}})
        setMessage(metadataError ? 'บันทึกชื่อสำหรับเข้าสู่ระบบแล้ว แต่ชื่อบนหัวแอปอัปเดตไม่สำเร็จ ลองกดบันทึกอีกครั้ง' : 'บันทึกชื่อแล้ว ใช้ชื่อนี้กับรหัสผ่านเดิมเข้าสู่ระบบได้')
      } catch(e) {setError((e as Error).message)} finally {setBusy(false)}
    }}><label>ชื่อที่แสดง / username<input required maxLength={80} autoCapitalize="none" autoCorrect="off" autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)} placeholder="เช่น Fluk"/></label><p className="fine-print">1–80 ตัวอักษร รองรับชื่อภาษาไทย ไม่แยกตัวพิมพ์เล็ก/ใหญ่ · เปลี่ยนชื่อนี้จะเปลี่ยนชื่อที่ใช้เข้าสู่ระบบด้วย</p><button className="button primary" disabled={busy}>{busy?'กำลังบันทึก…':'บันทึกชื่อ'}</button></form>
    {error && <Notice tone="error">{error}</Notice>}{message && <Notice tone="success">{message}</Notice>}
  </section>
}
