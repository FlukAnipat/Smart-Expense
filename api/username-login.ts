import { createHmac } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

interface Request { method?: string; headers: Record<string,string|string[]|undefined>; body?: unknown }
interface Response { setHeader: (name:string,value:string)=>void; status:(code:number)=>Response; json:(value:unknown)=>void }
export const config = { maxDuration: 15 }
const invalid = { ok: false, error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' }
export default async function handler(req:Request,res:Response) {
  res.setHeader('Cache-Control','no-store')
  if(req.method!=='POST') { res.setHeader('Allow','POST'); return res.status(405).json({ok:false,error:'Use POST'}) }
  if(typeof req.headers['content-type']!=='string' || !/^application\/json\b/i.test(req.headers['content-type']))
    return res.status(415).json({ok:false,error:'Use application/json'})
  try {
    let body = req.body
    if(typeof body==='string') {
      if(Buffer.byteLength(body)>4096) return res.status(413).json({ok:false,error:'Payload too large'})
      body=JSON.parse(body)
    }
    const {username,password} = (body && typeof body==='object' && !Array.isArray(body) ? body : {}) as Record<string,unknown>
    if(typeof username!=='string' || !/^[a-z0-9][a-z0-9_.-]{2,29}$/i.test(username.trim())
      || typeof password!=='string' || password.length<1 || password.length>1024)
      return res.status(400).json(invalid)
    const url=process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
    const publicKey=process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY
    const secret=process.env.SUPABASE_SERVICE_ROLE_KEY
    if(!url || !publicKey || !secret) return res.status(503).json({ok:false,error:'ยังไม่ได้เปิดล็อกอินด้วย username ฝั่งเซิร์ฟเวอร์ กรุณาใช้อีเมลก่อน'})
    const options={auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input:Parameters<typeof fetch>[0],init?:Parameters<typeof fetch>[1])=>fetch(input,{...init,signal:AbortSignal.timeout(10000)})}}
    const admin=createClient(url,secret,options)
    // Vercel overwrites x-vercel-forwarded-for. Never use arbitrary client x-forwarded-for.
    const ip=req.headers['x-vercel-forwarded-for']
    const identity=typeof ip==='string' ? ip.split(',')[0].trim() : 'unknown'
    const keyHash=createHmac('sha256',secret).update(`username-login:${identity}`).digest('hex')
    const limit=await admin.rpc('consume_username_login',{p_key_hash:keyHash})
    if(limit.error) return res.status(503).json({ok:false,error:'ระบบล็อกอินยังไม่พร้อม กรุณาใช้อีเมลก่อน'})
    if(limit.data!==true) { res.setHeader('Retry-After','900'); return res.status(429).json({ok:false,error:'ลองเข้าสู่ระบบหลายครั้ง กรุณารอ 15 นาที หรือใช้อีเมล'}) }
    const alias=await admin.from('login_usernames').select('user_id').eq('username',username.trim().toLowerCase()).maybeSingle()
    if(alias.error) return res.status(503).json({ok:false,error:'ระบบล็อกอินยังไม่พร้อม กรุณาใช้อีเมลก่อน'})
    if(!alias.data) return res.status(401).json(invalid)
    const owner=await admin.auth.admin.getUserById(alias.data.user_id)
    if(owner.error || !owner.data.user?.email) return res.status(401).json(invalid)
    // Password verification is always performed by Supabase Auth, not this app/database.
    const client=createClient(url,publicKey,options)
    const result=await client.auth.signInWithPassword({email:owner.data.user.email,password})
    if(result.error || !result.data.session) return res.status(401).json(invalid)
    return res.status(200).json({ok:true,access_token:result.data.session.access_token,refresh_token:result.data.session.refresh_token})
  } catch {
    // Never log bodies, sessions, passwords, emails, IPs or provider errors.
    return res.status(503).json({ok:false,error:'เชื่อมต่อไม่ได้ กรุณาลองใหม่หรือใช้อีเมล'})
  }
}
