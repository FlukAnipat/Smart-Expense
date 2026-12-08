import { createHash } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { parseKrungthaiNotification } from '../src/lib/krungthai.js'

// Structural types keep this endpoint independent of a Vercel-only runtime package.
interface Request {
  method?: string
  headers: Record<string, string | string[] | undefined>
  body?: unknown
}
interface Response {
  setHeader: (name: string, value: string) => void
  status: (code: number) => Response
  json: (value: unknown) => void
}
export const config = { maxDuration: 10 }
const hash = (text: string) => createHash('sha256').update(text).digest('hex')
export default async function handler(req: Request, res: Response) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ ok: false, error: 'Use POST from your configured Shortcut' })
  }
  const auth = req.headers.authorization
  if (typeof auth !== 'string' || !/^Bearer se_[A-Za-z0-9_-]{43}$/.test(auth))
    return res.status(401).json({ ok: false, error: 'Missing or invalid device token' })
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY
  if (!url || !key) return res.status(503).json({ ok: false, error: 'Server configuration missing' })
  const contentType = req.headers['content-type']
  if (typeof contentType !== 'string' || !/^application\/json\b/i.test(contentType))
    return res.status(415).json({ ok: false, error: 'Use application/json' })
  let body: unknown = req.body
  try {
    if (typeof body === 'string') {
      if (Buffer.byteLength(body) > 8192) return res.status(413).json({ ok: false, error: 'Payload too large' })
      body = JSON.parse(body)
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Invalid JSON object')
    const value = body as Record<string, unknown>
    if ('dry_run' in value && typeof value.dry_run !== 'boolean')
      return res.status(400).json({ ok: false, error: 'dry_run must be a JSON boolean, not text' })
    // No client-supplied user_id/account/category is accepted. Binding lives in the database.
    if (JSON.stringify(body).length > 8192) return res.status(413).json({ ok: false, error: 'Payload too large' })
    const event = parseKrungthaiNotification(value.text)
    const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data, error } = await client.rpc('receive_shortcut_notification', {
      p_token_hash: hash(auth.slice(7)),
      p_event: {
        type: event.type, amount: event.amount, date: event.date, time: event.time, last_four: event.last_four,
        event_key: hash(event.canonical),
      },
      p_dry_run: value.dry_run === true,
    }).abortSignal(AbortSignal.timeout(8000))
    if (error) {
      // Do not log raw text, tokens, SQL details or user's financial data.
      if (error.code === '28000') return res.status(401).json({ ok: false, error: 'Device token invalid, expired or revoked' })
      if (error.code === 'P0001') return res.status(422).json({ ok: false, error: error.message })
      if (error.code === 'PGRST202' || error.code === '42883')
        return res.status(503).json({ ok: false, error: 'Run migration 202612080004_shortcut_automation.sql' })
      if (error.code === '23503') return res.status(409).json({ ok: false, error: 'Linked account or category is no longer available' })
      return res.status(503).json({ ok: false, error: 'Could not save. Keep the notification and retry later.' })
    }
    return res.status(200).json({ ok: true, status: data })
  } catch (e) {
    if (e instanceof SyntaxError) return res.status(400).json({ ok: false, error: 'Invalid JSON' })
    if (e instanceof Error && /ข้อความ|ไม่บันทึก/.test(e.message))
      return res.status(422).json({ ok: false, error: e.message })
    return res.status(503).json({ ok: false, error: 'Temporary failure. Retry later.' })
  }
}
