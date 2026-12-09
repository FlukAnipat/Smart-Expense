import { createHmac } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { loginName, validLoginName } from '../src/lib/login-name.js'
import { loginConfig } from '../server/login-config.js'

interface Request { method?: string; headers: Record<string,string|string[]|undefined>; body?: unknown }
interface Response { setHeader: (name:string,value:string)=>void; status:(code:number)=>Response; json:(value:unknown)=>void }
export const config = { maxDuration: 15 }
const invalid = { ok: false, error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' }
export default async function handler(req:Request,res:Response) {
  res.setHeader('Cache-Control','no-store')
  // Config-only readiness check: never exposes values, usernames or database contents.
  if(req.method==='GET') {
    const configuration=loginConfig(process.env)
    return res.status(configuration.ok?200:503).json(configuration.ok
      ? {ok:true,status:'configured',message:'ตั้งค่า env แล้ว ยังต้องทดสอบ schema และล็อกอินจริง'}
      : {ok:false,code:configuration.code,error:configuration.error})
  }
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
    if(!validLoginName(username)
      || typeof password!=='string' || password.length<1 || password.length>1024)
      return res.status(400).json(invalid)
    const configuration=loginConfig(process.env)
    if(!configuration.ok) return res.status(503).json({ok:false,code:configuration.code,error:configuration.error})
    const {url,publicKey,secret}=configuration
    const options={auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input:Parameters<typeof fetch>[0],init?:Parameters<typeof fetch>[1])=>fetch(input,{...init,signal:AbortSignal.timeout(10000)})}}
    const admin=createClient(url,secret,options)
    // Vercel overwrites x-vercel-forwarded-for. Never use arbitrary client x-forwarded-for.
    const ip=req.headers['x-vercel-forwarded-for']
    const identity=typeof ip==='string' ? ip.split(',')[0].trim() : 'unknown'
    const keyHash=createHmac('sha256',secret).update(`username-login:${identity}`).digest('hex')
    const limit=await admin.rpc('consume_username_login',{p_key_hash:keyHash})
    if(limit.error) {
      const schemaMissing=['PGRST202','42883'].includes(limit.error.code)
      return res.status(503).json({ok:false,code:schemaMissing?'LOGIN_SCHEMA_MISSING':'LOGIN_SERVER_ACCESS',
        error:schemaMissing?'ฐานข้อมูลไม่มีฟังก์ชันจำกัดการล็อกอิน ตรวจ schema ด้วย supabase/diagnostics/login.sql ก่อน อย่ารัน migration เก่าย้อนซ้ำ':'เซิร์ฟเวอร์เข้าฐานข้อมูลไม่ได้ ตรวจ server key ว่าถูกต้องและเป็นโปรเจกต์เดียวกัน กรุณาใช้อีเมลก่อน'})
    }
    if(limit.data!==true) { res.setHeader('Retry-After','900'); return res.status(429).json({ok:false,error:'ลองเข้าสู่ระบบหลายครั้ง กรุณารอ 15 นาที หรือใช้อีเมล'}) }
    const alias=await admin.from('profiles').select('user_id').eq('username',loginName(username)).maybeSingle()
    if(alias.error) return res.status(503).json({ok:false,code:'LOGIN_PROFILE_SCHEMA',error:'ค้นหาชื่อใน profiles ไม่สำเร็จ ตรวจ migration 006–007 และสิทธิ์อ่านของเซิร์ฟเวอร์ กรุณาใช้อีเมลก่อน'})
    if(!alias.data) return res.status(401).json(invalid)
    const owner=await admin.auth.admin.getUserById(alias.data.user_id)
    if(owner.error || !owner.data.user?.email) return res.status(503).json({ok:false,code:'LOGIN_AUTH_ACCESS',error:'เซิร์ฟเวอร์อ่านบัญชี Auth ไม่สำเร็จ ตรวจ server key และโปรเจกต์ กรุณาใช้อีเมลก่อน'})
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
