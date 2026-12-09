import {beforeEach,describe,expect,it,vi} from 'vitest'
const m=vi.hoisted(()=>({create:vi.fn(),rpc:vi.fn(),from:vi.fn(),select:vi.fn(),eq:vi.fn(),single:vi.fn(),getUser:vi.fn(),signIn:vi.fn()}))
vi.mock('@supabase/supabase-js',()=>({createClient:m.create}))
import handler from '../api/username-login'
async function call(body:unknown,method='POST',headers:Record<string,string>={'content-type':'application/json','x-vercel-forwarded-for':'192.0.2.1'}) {
  let code=200,json:unknown
  const res={setHeader:vi.fn(),status(n:number){code=n;return res},json(v:unknown){json=v}}
  await handler({method,body,headers},res)
  return {code,json}
}
describe('private username login',()=>{
  beforeEach(()=>{
    vi.clearAllMocks()
    vi.stubEnv('SUPABASE_URL','https://example.supabase.co')
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY','public-key')
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY','server-secret')
    vi.stubEnv('SUPABASE_SECRET_KEY','')
    vi.stubEnv('VITE_SUPABASE_URL','https://example.supabase.co')
    m.create.mockReturnValue({rpc:m.rpc,from:m.from,auth:{admin:{getUserById:m.getUser},signInWithPassword:m.signIn}})
    m.rpc.mockResolvedValue({data:true,error:null})
    m.from.mockReturnValue({select:m.select});m.select.mockReturnValue({eq:m.eq});m.eq.mockReturnValue({maybeSingle:m.single})
    m.single.mockResolvedValue({data:{user_id:'owner'},error:null})
    m.getUser.mockResolvedValue({data:{user:{email:'private@example.com'}},error:null})
    m.signIn.mockResolvedValue({data:{session:{access_token:'access',refresh_token:'refresh'}},error:null})
  })
  it('verifies the password with Supabase and returns tokens but not the resolved email',async()=>{
    const result=await call({username:'Fluk',password:'correct-password'})
    expect(result).toEqual({code:200,json:{ok:true,access_token:'access',refresh_token:'refresh'}})
    expect(m.eq).toHaveBeenCalledWith('username','fluk')
    expect(m.from).toHaveBeenCalledWith('profiles')
    expect(m.signIn).toHaveBeenCalledWith({email:'private@example.com',password:'correct-password'})
    expect(JSON.stringify(result)).not.toContain('private@example.com')
    expect(JSON.stringify(m.rpc.mock.calls)).not.toContain('192.0.2.1')
    expect(m.create.mock.calls[1][1]).toBe('public-key')
  })
  it('uses the same error for unknown username and incorrect password',async()=>{
    m.single.mockResolvedValueOnce({data:null,error:null})
    const unknown=await call({username:'none',password:'incorrect'})
    m.signIn.mockResolvedValueOnce({data:{session:null},error:{message:'sensitive'}})
    expect(await call({username:'fluk',password:'incorrect'})).toEqual(unknown)
    expect(unknown.code).toBe(401)
  })
  it('accepts display names with Thai and spaces without requiring another username',async()=>{
    expect((await call({username:' ฟลุค  ค่าเดินทาง ',password:'password'})).code).toBe(200)
    expect(m.eq).toHaveBeenCalledWith('username','ฟลุค ค่าเดินทาง')
  })
  it('fails closed before resolving usernames when rate limited or unconfigured',async()=>{
    m.rpc.mockResolvedValueOnce({data:false,error:null})
    expect((await call({username:'fluk',password:'password'})).code).toBe(429)
    expect(m.from).not.toHaveBeenCalled()
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY','')
    expect((await call({username:'fluk',password:'password'})).code).toBe(503)
    expect(m.signIn).not.toHaveBeenCalled()
  })
  it('readiness reports missing variable names without exposing values',async()=>{
    expect((await call({},'GET')).json).toMatchObject({ok:true,status:'configured'})
    expect(m.create).not.toHaveBeenCalled()
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY','')
    const result=await call({},'GET')
    expect(result.code).toBe(503)
    expect(result.json).toMatchObject({code:'LOGIN_CONFIG_MISSING'})
    expect(JSON.stringify(result.json)).not.toContain('public-key')
  })
  it('detects mismatched projects before accessing auth',async()=>{
    vi.stubEnv('VITE_SUPABASE_URL','https://different.supabase.co')
    expect((await call({username:'Fluk',password:'password'})).json).toMatchObject({code:'LOGIN_PROJECT_MISMATCH'})
    expect(m.create).not.toHaveBeenCalled()
  })
  it('supports modern backend secret keys',async()=>{
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY','')
    vi.stubEnv('SUPABASE_SECRET_KEY','sb_secret_backend-only')
    expect((await call({username:'Fluk',password:'password'})).code).toBe(200)
    expect(m.create.mock.calls[0][1]).toBe('sb_secret_backend-only')
  })
  it('distinguishes missing RPC without leaking provider details',async()=>{
    m.rpc.mockResolvedValueOnce({data:null,error:{code:'PGRST202',message:'internal secret'}})
    const result=await call({username:'Fluk',password:'password'})
    expect(result.json).toMatchObject({code:'LOGIN_SCHEMA_MISSING'})
    expect(JSON.stringify(result)).not.toContain('internal secret')
    expect(m.from).not.toHaveBeenCalled()
  })
  it('rejects invalid requests before using privileged credentials',async()=>{
    expect((await call({},'DELETE')).code).toBe(405)
    expect((await call({},'POST',{})).code).toBe(415)
    expect((await call({username:'a@x.com',password:'password'})).code).toBe(400)
    expect((await call({username:'fluk',password:'x'.repeat(1025)})).code).toBe(400)
    expect(m.create).not.toHaveBeenCalled()
  })
})
