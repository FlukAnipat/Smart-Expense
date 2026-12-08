import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createHash } from 'node:crypto'
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), abort: vi.fn(), create: vi.fn() }))
vi.mock('@supabase/supabase-js', () => ({ createClient: mocks.create }))
import handler from '../api/shortcut'
const token = 'se_' + 'a'.repeat(43)
const text = 'เงินออก: -10.00 บาท จากบัญชี XX1234 เมื่อ 08/12/69 16:38'
async function call(body: unknown, headers: Record<string, string> = { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, method = 'POST') {
  let code = 200, json: unknown
  const resultHeaders: Record<string, string> = {}
  const res = { setHeader: (k: string, v: string) => { resultHeaders[k] = v }, status: (v: number) => { code = v; return res }, json: (v: unknown) => { json = v } }
  await handler({ method, headers, body }, res)
  return { code, json, resultHeaders }
}
describe('Shortcut HTTP endpoint', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv('SUPABASE_URL', 'https://example.supabase.co')
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'public-test-key')
    mocks.create.mockReturnValue({ rpc: mocks.rpc })
    mocks.rpc.mockReturnValue({ abortSignal: mocks.abort })
    mocks.abort.mockResolvedValue({ data: 'saved', error: null })
  })
  it('passes only parsed fields and a token hash, with no caller-supplied ownership', async () => {
    const result = await call({ text, user_id: 'attacker', account_id: 'other' })
    expect(result.json).toEqual({ ok: true, status: 'saved' })
    const args = mocks.rpc.mock.calls[0][1]
    expect(args.p_token_hash).toBe(createHash('sha256').update(token).digest('hex'))
    expect(args.p_event).toMatchObject({ amount: 10, date: '2026-12-08', last_four: '1234' })
    expect(JSON.stringify(args)).not.toContain(token)
    expect(args.p_event.user_id).toBeUndefined()
    expect(args.p_event.account_id).toBeUndefined()
    expect(result.resultHeaders['Cache-Control']).toBe('no-store')
  })
  it('supports validation-only requests and duplicate success', async () => {
    mocks.abort.mockResolvedValueOnce({ data: 'validated', error: null })
    expect((await call({ text, dry_run: true })).json).toEqual({ ok: true, status: 'validated' })
    expect(mocks.rpc.mock.calls[0][1].p_dry_run).toBe(true)
    mocks.abort.mockResolvedValueOnce({ data: 'duplicate', error: null })
    expect((await call({ text })).json).toEqual({ ok: true, status: 'duplicate' })
  })
  it('rejects bad methods/auth/type/body without accessing the database', async () => {
    expect((await call({}, {}, 'GET')).code).toBe(405)
    expect((await call({ text }, {})).code).toBe(401)
    expect((await call({ text }, { authorization: `Bearer ${token}` })).code).toBe(415)
    expect((await call({ text, dry_run: 'true' })).code).toBe(400)
    expect((await call({ text: 'OTP 123456' })).code).toBe(422)
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it('never leaks SQL/internal secrets in errors', async () => {
    mocks.abort.mockResolvedValueOnce({ data: null, error: { code: 'XX000', message: 'secret database detail' } })
    const result = await call({ text })
    expect(result.code).toBe(503)
    expect(JSON.stringify(result.json)).not.toContain('secret')
    mocks.abort.mockResolvedValueOnce({ data: null, error: { code: '28000' } })
    expect((await call({ text })).code).toBe(401)
  })
})
