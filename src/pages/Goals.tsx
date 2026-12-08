import { useState } from 'react'
import { ArrowRight, Check, Flag, Plus, Target, Trash2 } from 'lucide-react'
import { useStore } from '../store'
import type { SavingsGoal } from '../types'
import { cents, dateLabel, money, sum, today, total, validAmount } from '../lib/finance'
import { afterDays, daysBetween, goalPlan } from '../lib/goals'
import { ConfirmDelete, Empty, Modal, Notice } from '../components/ui'
import './Goals.css'

function PlanNumbers({ plan }: { plan: ReturnType<typeof goalPlan> }) {
  if (plan.completed) return <div className="goal-complete"><Check size={20} /> เก็บครบเป้าหมายแล้ว เก่งมาก!</div>
  return <><div className="goal-plan-numbers"><div><strong>{money(plan.daily)}</strong><span>ต่อวัน</span></div><div><strong>{money(plan.weekly)}</strong><span>ต่อสัปดาห์</span></div><div><strong>{money(plan.monthly)}</strong><span>ต่อ 30 วัน</span></div></div>
    <p className="goal-finish">{plan.overdue ? 'เลยกำหนดแล้ว — ปรับวันที่หรือยอดเก็บใหม่' : `อีกประมาณ ${plan.days.toLocaleString('th-TH')} วัน · ถึงเป้าหมาย ${dateLabel(plan.finish)}`}</p></>
}
export function GoalsShortcut({ onOpen }: { onOpen: () => void }) {
  const { data } = useStore()
  const count = data.savings_goals.filter(g => g.saved_amount < g.target_amount).length
  return <button type="button" className="goal-shortcut" onClick={onOpen}><span className="goal-icon"><Target size={22} /></span><span><strong>เป้าหมายที่อยากได้</strong><small>{count ? `กำลังเก็บเงินเพื่อ ${count} เป้าหมาย` : 'อยากได้อะไร? มาวางแผนเก็บเงินกัน'}</small></span><ArrowRight size={18} /></button>
}
export default function Goals() {
  const { data, save, remove, busy } = useStore()
  const [editing, setEditing] = useState<SavingsGoal | 'new' | null>(null)
  const [deleting, setDeleting] = useState<SavingsGoal | null>(null)
  const [name, setName] = useState('')
  const [target, setTarget] = useState('')
  const [saved, setSaved] = useState('0')
  const [mode, setMode] = useState<'date' | 'daily'>('date')
  const [date, setDate] = useState(() => afterDays(90))
  const [daily, setDaily] = useState('100')
  const [error, setError] = useState('')
  const open = (goal?: SavingsGoal) => {
    setEditing(goal ?? 'new'); setName(goal?.name ?? ''); setTarget(String(goal?.target_amount ?? ''))
    setSaved(String(goal?.saved_amount ?? 0)); setMode(goal?.plan_mode ?? 'date')
    setDate(goal?.target_date ?? afterDays(90)); setDaily(String(goal?.daily_amount || 100)); setError('')
  }
  let preview: ReturnType<typeof goalPlan> | null = null
  let previewError = ''
  try {
    if (target) {
      const t = validAmount(target), s = validAmount(saved, true)
      if (s < 0) throw new Error('เงินที่มีแล้วต้องไม่ติดลบ')
      preview = goalPlan({ target_amount: t, saved_amount: s, plan_mode: mode, target_date: date, daily_amount: mode === 'daily' ? validAmount(daily) : 0 })
    }
  } catch (e) { previewError = (e as Error).message }
  // Conservative guidance from completed calendar months, not a prediction of guaranteed income.
  const now = today(), y = Number(now.slice(0, 4)), m = Number(now.slice(5, 7))
  const history = Array.from({ length: 3 }, (_, i) => {
    const d = new Date(y, m - 2 - i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const rows = data.transactions.filter(t => t.date.startsWith(key))
    return { rows, net: sum([total(rows, 'income'), -total(rows, 'expense')]) }
  }).filter(v => v.rows.length)
  const available = history.length ? sum(history.map(v => v.net)) / history.length : null
  const monthlyNeeded = sum(data.savings_goals.filter(g => g.id !== (editing && editing !== 'new' ? editing.id : '')).map(g => {
    try { return goalPlan(g).monthly } catch { return 0 }
  })) + (preview?.monthly ?? 0)
  return <>
    <div className="page-heading"><div><h1>เป้าหมายที่อยากได้</h1><p>เก็บทีละนิด ให้สิ่งที่อยากได้ใกล้ขึ้นทุกวัน</p></div><button className="button primary" onClick={() => open()}><Plus size={20} /> เพิ่มเป้าหมาย</button></div>
    <p className="goal-explainer">ตั้งราคา เลือกความเร็ว แล้วดูว่าต้องเก็บวันละเท่าไหร่ ยอด “เก็บแล้ว” เป็นยอดที่คุณอัปเดตเอง ไม่หักเงินจากบัญชีหรือสร้างรายจ่ายซ้ำ</p>
    {!data.savings_goals.length ? <Empty title="อยากได้อะไรเป็นชิ้นแรก?" detail="โทรศัพท์ใหม่ ทริปพักผ่อน หรือเงินสำรอง เริ่มวางแผนได้เลย" action={<button className="button primary" onClick={() => open()}>สร้างเป้าหมายแรก</button>} /> :
      <div className="goals-grid">{data.savings_goals.map(g => {
        let plan: ReturnType<typeof goalPlan> | null = null
        try { plan = goalPlan(g) } catch { /* Keep outdated/impossibly long plans editable. */ }
        const percent = Math.min(100, Math.floor(g.saved_amount / g.target_amount * 100))
        return <section className="goal-card" key={g.id}>
          <div className="goal-card-heading"><span className="goal-icon">{percent === 100 ? <Check size={22} /> : <Target size={22} />}</span><h2>{g.name}</h2><button className="icon-button" aria-label={`ลบเป้าหมาย ${g.name}`} onClick={() => setDeleting(g)}><Trash2 size={18} /></button></div>
          <div className="goal-amount"><strong>{money(g.saved_amount)}</strong><span>/ {money(g.target_amount)}</span></div>
          <div className="progress-track safe" role="progressbar" aria-label={`ความคืบหน้า ${g.name}`} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${percent}%` }} /></div>
          <div className="goal-progress-caption"><span>เก็บแล้ว {percent}%</span><span>เหลือ {money(Math.max(0, (cents(g.target_amount) - cents(g.saved_amount)) / 100))}</span></div>
          {plan ? <PlanNumbers plan={plan} /> : <p className="goal-finish">แผนยาวเกินช่วงรองรับ กรุณาปรับยอดเก็บหรือวันเป้าหมาย</p>}
          <button className="button secondary full" onClick={() => open(g)}>อัปเดตเงินเก็บ / ปรับแผน <ArrowRight size={16} /></button>
        </section>
      })}</div>}
    <div className="notice"><Flag size={18} /><p>เป็นแผนคำนวณ ไม่รวมดอกเบี้ย ผลตอบแทน หรือการเปลี่ยนแปลงราคา ควรกันเงินจำเป็นและเงินฉุกเฉินก่อน และไม่ใช้เงินกู้เพื่อเร่งเป้าหมาย</p></div>
    {editing && <Modal title={editing === 'new' ? 'ตั้งเป้าหมายใหม่' : 'อัปเดตเป้าหมาย'} onClose={() => { if (!busy) setEditing(null) }} wide>
      <form className="goal-form" onSubmit={async e => {
        e.preventDefault(); setError('')
        try {
          if (!name.trim()) throw new Error('ใส่ชื่อสิ่งที่อยากได้ก่อน')
          const targetAmount = validAmount(target), savedAmount = validAmount(saved, true)
          if (savedAmount < 0) throw new Error('เงินที่เก็บแล้วต้องไม่ติดลบ')
          if (mode === 'date' && targetAmount > savedAmount && daysBetween(today(), date) < 0) throw new Error('เลือกวันที่วันนี้หรืออนาคต หรือปรับแผนเป็นเก็บต่อวัน')
          const dailyAmount = mode === 'daily' ? validAmount(daily) : 0
          const plan = goalPlan({ target_amount: targetAmount, saved_amount: savedAmount, plan_mode: mode, target_date: date, daily_amount: dailyAmount })
          await save('savings_goals', {
            name: name.trim(), target_amount: targetAmount, saved_amount: savedAmount, plan_mode: mode,
            target_date: mode === 'daily' ? plan.finish : date, daily_amount: dailyAmount,
          }, editing !== 'new' ? editing.id : undefined)
          setEditing(null)
        } catch (e) { setError((e as Error).message) }
      }}>
        <label>อยากได้อะไร<input maxLength={80} required value={name} onChange={e => setName(e.target.value)} placeholder="เช่น iPhone ใหม่ / เที่ยวญี่ปุ่น" /></label>
        <div className="form-grid"><label>ราคาเป้าหมาย (บาท)<input required inputMode="decimal" value={target} onChange={e => setTarget(e.target.value)} placeholder="30000" /></label><label>มีเงินเก็บแล้ว (บาท)<input required inputMode="decimal" value={saved} onChange={e => setSaved(e.target.value)} /></label></div>
        <p className="fine-print">ยอดเงินเก็บคือยอดรวมล่าสุดที่กันไว้สำหรับเป้าหมายนี้ ไม่ใช่ยอดเติมเพิ่ม และไม่เชื่อมยอดบัญชีอัตโนมัติ</p>
        <fieldset className="goal-mode"><legend>อยากวางแผนแบบไหน?</legend><div className="segmented"><button type="button" className={mode === 'date' ? 'active' : ''} aria-pressed={mode === 'date'} onClick={() => setMode('date')}>อยากได้ภายในวันที่</button><button type="button" className={mode === 'daily' ? 'active' : ''} aria-pressed={mode === 'daily'} onClick={() => setMode('daily')}>เก็บไหววันละเท่านี้</button></div></fieldset>
        {mode === 'date' ? <><div className="goal-speed-options">{[{ days: 30, title: 'อยากได้ไว', sub: '30 วัน' }, { days: 90, title: 'พอดี ๆ', sub: '90 วัน' }, { days: 180, title: 'ค่อยเป็นค่อยไป', sub: '180 วัน' }].map(p => <button key={p.days} type="button" aria-pressed={date === afterDays(p.days)} className={date === afterDays(p.days) ? 'selected' : ''} onClick={() => setDate(afterDays(p.days))}><strong>{p.title}</strong><small>{p.sub}</small></button>)}</div><label>วันที่อยากเก็บครบ<input type="date" required min={today()} max="2100-12-31" value={date} onChange={e => setDate(e.target.value)} /></label></> :
          <><label>เก็บได้วันละ (บาท)<input required inputMode="decimal" value={daily} onChange={e => setDaily(e.target.value)} /></label><div className="filter-chips">{[50, 100, 200, 500].map(n => <button type="button" key={n} onClick={() => setDaily(String(n))}>{n} บาท/วัน</button>)}</div></>}
        {preview && <section className="goal-preview" aria-label="แผนการเก็บเงิน"><h3>แผนของคุณ</h3><p>ยังต้องเก็บอีก {money(preview.remaining)}</p><PlanNumbers plan={preview} />
          {available === null ? <p className="fine-print">ยังไม่มีข้อมูลเดือนที่จบแล้วให้ประเมินว่าเก็บไหวแค่ไหน ลองเริ่มจากยอดต่อวันที่ไม่กระทบค่าใช้จ่ายจำเป็น</p> :
            <p className={`goal-affordability ${monthlyNeeded > Math.max(0, available) ? 'tight' : ''}`}>ค่าเฉลี่ยเงินเหลือ {history.length} เดือนที่จบแล้ว: {money(available)}/เดือน · แผนทุกเป้าหมายรวมประมาณ {money(monthlyNeeded)}/30 วัน<br />{monthlyNeeded > Math.max(0, available) ? 'แผนรวมสูงกว่าเงินเหลือเฉลี่ย ลองเลื่อนวัน ลดเงินต่อวัน หรือโฟกัสทีละเป้าหมาย' : 'แผนรวมไม่เกินเงินเหลือเฉลี่ยที่ผ่านมา แต่ยังต้องกันเงินจำเป็นและเงินฉุกเฉินก่อน'}</p>}
        </section>}
        {(error || previewError) && <Notice tone="error">{error || previewError}</Notice>}
        <div className="form-actions"><button type="button" className="button secondary" disabled={busy} onClick={() => setEditing(null)}>ยกเลิก</button><button className="button primary" type="submit" disabled={busy || !preview || Boolean(previewError)}>{busy ? 'กำลังบันทึก…' : 'บันทึกเป้าหมาย'}</button></div>
      </form>
    </Modal>}
    {deleting && <ConfirmDelete title={deleting.name} onClose={() => setDeleting(null)} onConfirm={() => remove('savings_goals', deleting.id)} />}
  </>
}
