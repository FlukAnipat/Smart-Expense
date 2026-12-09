// Server-only settings. Never expose credential values in HTTP responses.
export function loginConfig(env: Record<string, string | undefined>) {
  const url = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '')
  const publicKey = (env.SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY || '').trim()
  const secret = (env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY || '').trim()
  const missing = [
    ...(!url ? ['SUPABASE_URL / VITE_SUPABASE_URL'] : []),
    ...(!publicKey ? ['SUPABASE_PUBLISHABLE_KEY / VITE_SUPABASE_ANON_KEY'] : []),
    ...(!secret ? ['SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY'] : []),
  ]
  if (missing.length) return { ok: false as const, code: 'LOGIN_CONFIG_MISSING', error: `Vercel ขาด env: ${missing.join(', ')} — ตั้งค่า Production แล้ว Redeploy ไม่ต้องรัน SQL ซ้ำ` }
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.pathname !== '/')
      throw new Error('invalid URL')
    if (env.SUPABASE_URL && env.VITE_SUPABASE_URL && url !== env.VITE_SUPABASE_URL.trim().replace(/\/+$/, ''))
      return { ok: false as const, code: 'LOGIN_PROJECT_MISMATCH', error: 'SUPABASE_URL กับ VITE_SUPABASE_URL ชี้คนละที่ กรุณาตั้งให้เป็นโปรเจกต์เดียวกันแล้ว Redeploy' }
  } catch {
    return { ok: false as const, code: 'LOGIN_CONFIG_INVALID', error: 'Supabase URL ฝั่งเซิร์ฟเวอร์ไม่ถูกต้อง ใช้ Project URL แบบ HTTPS แล้ว Redeploy' }
  }
  return { ok: true as const, url, publicKey, secret }
}
