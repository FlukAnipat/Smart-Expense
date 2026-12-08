import { useState } from 'react'
import { Check, Inbox, Pencil } from 'lucide-react'
import { useStore } from '../store'
import type { Kind, Transaction } from '../types'
import { dateLabel, money } from '../lib/finance'
import { pendingReview } from '../lib/review'
import { Empty, Notice } from '../components/ui'
import './Review.css'

export default function Review({onEdit}:{onEdit:(transaction:Transaction)=>void}) {
  const {data,busy,reviewTransactions}=useStore()
  const [type,setType]=useState<Kind>('expense')
  const [selected,setSelected]=useState<string[]>([])
  const [category,setCategory]=useState('')
  const [note,setNote]=useState('')
  const [replaceNote,setReplaceNote]=useState(false)
  const [error,setError]=useState('')
  const [message,setMessage]=useState('')
  const all=pendingReview(data.transactions)
  const rows=all.filter(t=>t.type===type)
  const visible=rows.slice(0,200)
  const ids=selected.filter(id=>rows.some(t=>t.id===id))
  const categories=data.categories.filter(c=>c.type===type)
  return <>
    <div className="page-heading"><div><span className="eyebrow">เงินเข้าเว็บแล้ว · ค่อยเติมเรื่องราว</span><h1>รอจัดหมวด</h1><p>{all.length} รายการ · รวมในยอดเงินและรายงานแล้ว ไม่ต้องบันทึกซ้ำ</p></div></div>
    <Notice>แจ้งเตือนบอกได้แค่ยอดและเวลา จึงไม่เดาว่าซื้ออะไร เลือกหมวดและเติมรายละเอียดเมื่อสะดวก ถ้าเป็นการโอนระหว่างบัญชีตัวเอง ควรตรวจไม่ให้นับเป็นค่าใช้จ่ายจริง</Notice>
    {message && <Notice tone="success">{message}</Notice>}
    {error && <Notice tone="error">{error}</Notice>}
    {!all.length ? <section className="panel"><Empty title="จัดหมวดครบแล้ว" detail="รายการจากกรุงไทยครั้งถัดไปจะมารอที่นี่ ยอดเงินบันทึกให้อัตโนมัติเหมือนเดิม" /></section> : <>
      <div className="filter-chips" aria-label="ประเภทรายการรอจัดหมวด">{(['expense','income'] as const).map(kind=><button type="button" key={kind} className={kind===type?'selected':''} aria-pressed={kind===type} onClick={()=>{setType(kind);setSelected([]);setCategory('');setError('');setMessage('')}}>{kind==='expense'?'รายจ่าย':'รายรับ'} ({all.filter(t=>t.type===kind).length})</button>)}</div>
      <form className="panel review-controls" onSubmit={async e=>{
        e.preventDefault();setError('');setMessage('')
        try {
          await reviewTransactions(ids,category,replaceNote?note:undefined)
          setMessage(`จัดหมวดแล้ว ${ids.length} รายการ ยอดเงินไม่เปลี่ยน`);setSelected([]);setNote('');setReplaceNote(false)
        } catch(e) {setError((e as Error).message)}
      }}>
        <label>หมวดที่จะใช้<select required value={category} onChange={e=>setCategory(e.target.value)}><option value="">เลือกหมวด</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="review-check"><input type="checkbox" checked={replaceNote} onChange={e=>setReplaceNote(e.target.checked)} /> ใส่รายละเอียดเดียวกันให้รายการที่เลือก</label>
        {replaceNote && <label>ใช้ทำอะไร / ได้เงินจากอะไร<input required maxLength={500} value={note} onChange={e=>setNote(e.target.value)} placeholder="เช่น ข้าวเที่ยง / ค่ารถกลับบ้าน" /><small className="fine-print">จะแทนที่หมายเหตุเดิมของรายการที่เลือก ถ้าไม่เปิดตัวเลือกนี้จะเก็บหมายเหตุเดิมไว้</small></label>}
        <button className="button primary" disabled={busy || !ids.length || !category}><Check size={18} /> {busy?'กำลังบันทึก…':`จัดหมวด ${ids.length} รายการ`}</button>
      </form>
      <section className="panel review-list">
        <div className="panel-heading"><h2><Inbox size={19} /> {rows.length} รายการ{rows.length>200?' (แสดงครั้งละ 200)':''}</h2><button className="text-button" type="button" disabled={busy || !visible.length} onClick={()=>setSelected(ids.length===visible.length?[]:visible.map(t=>t.id))}>{visible.length>0 && ids.length===visible.length?'ยกเลิกเลือกทั้งหมด':'เลือกทั้งหมด'}</button></div>
        {!rows.length && <p className="muted">ไม่มีรายการประเภทนี้</p>}
        {visible.map(t=><div className="review-row" key={t.id}>
          <label className="review-select"><input type="checkbox" disabled={busy} aria-label={`เลือกรายการ ${t.note} ${t.amount}`} checked={ids.includes(t.id)} onChange={e=>setSelected(e.target.checked?[...ids,t.id]:ids.filter(id=>id!==t.id))} /><span><strong>{t.note || (t.type==='expense'?'เงินออก':'เงินเข้า')}</strong><small>{dateLabel(t.date)} · {data.accounts.find(a=>a.id===t.account_id)?.name}</small><small>หมวดชั่วคราว: {data.categories.find(c=>c.id===t.category_id)?.name}</small></span></label>
          <div className="review-row-actions"><strong className={t.type==='expense'?'negative':'positive'}>{t.type==='expense'?'-':'+'}{money(t.amount)}</strong><button className="button secondary small" type="button" disabled={busy} onClick={()=>onEdit(t)}><Pencil size={15} /> เติมรายละเอียด</button></div>
        </div>)}
      </section>
    </>}
  </>
}
