import { useState } from 'react'
import { Check, Inbox, Pencil, ShieldCheck, ArrowDownLeft, ArrowUpRight, Tags } from 'lucide-react'
import { useStore } from '../store'
import type { Kind, Transaction } from '../types'
import { dateLabel, money, sum } from '../lib/finance'
import CategoryIcon from '../components/CategoryIcon'
import { pendingReview } from '../lib/review'
import { ConfirmAction, Empty, Notice } from '../components/ui'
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
  const [account,setAccount]=useState('')
  const [confirmReview,setConfirmReview]=useState(false)
  const all=pendingReview(data.transactions)
  const rows=all.filter(t=>t.type===type && (!account || t.account_id===account))
  const visible=rows.slice(0,200)
  const ids=selected.filter(id=>rows.some(t=>t.id===id))
  const categories=data.categories.filter(c=>c.type===type)
  const selectedTotal=sum(rows.filter(t=>ids.includes(t.id)).map(t=>t.amount))
  async function applyReview() {
    await reviewTransactions(ids,category,replaceNote?note:undefined)
    setMessage(`จัดหมวดแล้ว ${ids.length} รายการ ยอดเงินไม่เปลี่ยน`);setSelected([]);setNote('');setReplaceNote(false)
  }
  return <div className="review-page">
    {confirmReview && <ConfirmAction title="ยืนยันการจัดหมวด" actionLabel="ยืนยันจัดหมวด"
      description={<>จะเปลี่ยนหมวดเป็น “{categories.find(c=>c.id===category)?.name}” ให้ {ids.length} รายการ<small>{replaceNote ? 'หมายเหตุเดิมของทุกรายการที่เลือกจะถูกแทนที่ด้วยข้อความใหม่ ' : ''}ยอดเงินจะไม่เปลี่ยน</small></>}
      onClose={()=>setConfirmReview(false)} onConfirm={applyReview} />}
    <div className="page-heading"><div><h1>รอจัดหมวด</h1></div><span className="review-count"><Inbox size={17}/>{all.length} รายการรอตรวจ</span></div>
    <div className="review-assurance"><ShieldCheck size={19}/><div><strong>ยอดเงินเข้าบัญชีแล้ว ไม่ต้องบันทึกซ้ำ</strong><span>การจัดหมวดเปลี่ยนเฉพาะรายละเอียด ไม่เปลี่ยนยอดเงิน</span></div></div>
    {message && <Notice tone="success">{message}</Notice>}
    {error && <Notice tone="error">{error}</Notice>}
    {!all.length ? <section className="panel"><Empty title="จัดหมวดครบแล้ว" detail="รายการจากกรุงไทยครั้งถัดไปจะมารอที่นี่ ยอดเงินบันทึกให้อัตโนมัติเหมือนเดิม" /></section> : <>
      <div className="review-toolbar"><div className="filter-chips" aria-label="ประเภทรายการรอจัดหมวด">{(['expense','income'] as const).map(kind=><button type="button" key={kind} disabled={busy} className={kind===type?'selected':''} aria-pressed={kind===type} onClick={()=>{setType(kind);setSelected([]);setCategory('');setError('');setMessage('')}}>{kind==='expense'?<ArrowUpRight size={16}/>:<ArrowDownLeft size={16}/>} {kind==='expense'?'รายจ่าย':'รายรับ'} <span>{all.filter(t=>t.type===kind && (!account || t.account_id===account)).length}</span></button>)}</div>
        <label className="review-account-filter">บัญชี<select aria-label="กรองบัญชีรอจัดหมวด" disabled={busy} value={account} onChange={e=>{setAccount(e.target.value);setSelected([]);setMessage('')}}><option value="">ทุกบัญชี</option>{data.accounts.filter(a=>all.some(t=>t.account_id===a.id)).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label></div>
      <div className="review-workspace">
      <section className="panel review-list">
        <div className="panel-heading"><div><h2>เลือกรายการที่ต้องการจัดหมวด</h2><p>{rows.length} รายการ{rows.length>200?' · แสดงครั้งละ 200':''} · เลือกหลายรายการได้</p></div><button className="text-button" type="button" disabled={busy || !visible.length} onClick={()=>setSelected(ids.length===visible.length?[]:visible.map(t=>t.id))}>{visible.length>0 && ids.length===visible.length?'ยกเลิกเลือกทั้งหมด':'เลือกทั้งหมด'}</button></div>
        {!rows.length && <Empty title="ไม่มีรายการประเภทนี้" detail="ลองเปลี่ยนประเภทรายการหรือบัญชีด้านบน" />}
        {visible.map((t,index)=><div className={`review-row ${ids.includes(t.id)?'is-selected':''}`} key={t.id}>
          {(index===0 || visible[index-1].date!==t.date) && <div className="review-date-heading">{dateLabel(t.date)}</div>}
          <div className="review-row-content"><label className="review-select"><input type="checkbox" disabled={busy} aria-label={`เลือกรายการ ${t.note} ${t.amount}`} checked={ids.includes(t.id)} onChange={e=>setSelected(e.target.checked?[...ids,t.id]:ids.filter(id=>id!==t.id))} /><span><strong>{t.note || (t.type==='expense'?'เงินออก':'เงินเข้า')}</strong><small>{data.accounts.find(a=>a.id===t.account_id)?.name}</small><small className="review-temporary"><Tags size={12}/> {data.categories.find(c=>c.id===t.category_id)?.name} · รอจัดหมวด</small></span></label>
          <div className="review-row-actions"><strong className={t.type==='expense'?'negative':'positive'}>{t.type==='expense'?'-':'+'}{money(t.amount)}</strong><button className="review-edit" type="button" disabled={busy} onClick={()=>onEdit(t)}><Pencil size={14} /> เติมรายละเอียด</button></div></div>
        </div>)}
      </section>
      <form className="panel review-controls" onSubmit={async e=>{
        e.preventDefault();setError('');setMessage('')
        if (ids.length > 1 || replaceNote) {setConfirmReview(true);return}
        try {
          await applyReview()
        } catch(e) {setError((e as Error).message)}
      }}>
        <div className="review-editor-heading"><span className="review-editor-icon"><Tags size={22}/></span><div><h2>จัดหมวดที่เลือก</h2><p>{ids.length ? `เลือกแล้ว ${ids.length} รายการ` : 'เริ่มจากเลือกรายการทางด้านบน'}</p></div></div>
        {!ids.length ? <div className="review-editor-placeholder"><Inbox size={30}/><strong>เลือกก่อน แล้วค่อยจัดหมวด</strong><p>รายการที่เป็นค่าใช้จ่ายแบบเดียวกัน สามารถเลือกแล้วบันทึกพร้อมกันได้</p></div> : <>
        <div className="review-selected-total"><span>{ids.length} รายการที่เลือก</span><strong>{money(selectedTotal)}</strong></div>
        <label>หมวดที่จะใช้<select required value={category} onChange={e=>setCategory(e.target.value)}><option value="">เลือกหมวด</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <div className="review-category-options" role="group" aria-label="หมวดแนะนำ">{categories.slice(0,6).map(c=><button type="button" key={c.id} aria-pressed={category===c.id} onClick={()=>setCategory(c.id)} disabled={busy}><CategoryIcon name={c.name} icon={c.icon} size={17}/><span>{c.name}</span></button>)}</div>
        <label className="review-check"><input type="checkbox" checked={replaceNote} onChange={e=>setReplaceNote(e.target.checked)} /> ใส่รายละเอียดเดียวกันให้รายการที่เลือก</label>
        {replaceNote && <label>ใช้ทำอะไร / ได้เงินจากอะไร<input required maxLength={500} value={note} onChange={e=>setNote(e.target.value)} placeholder="เช่น ข้าวเที่ยง / ค่ารถกลับบ้าน" /><small className="fine-print">จะแทนที่หมายเหตุเดิมของรายการที่เลือก ถ้าไม่เปิดตัวเลือกนี้จะเก็บหมายเหตุเดิมไว้</small></label>}
        <button className="button primary" disabled={busy || !ids.length || !category}><Check size={18} /> {busy?'กำลังบันทึก…':`จัดหมวด ${ids.length} รายการ`}</button>
        </>}
      </form>
      </div>
      <details className="review-help"><summary>รายการเหล่านี้มาจากไหน?</summary><p>แจ้งเตือนธนาคารมีแค่ยอดและเวลา ระบบจึงใช้หมวดชั่วคราวโดยไม่เดาว่าซื้ออะไร หากเป็นการโอนระหว่างบัญชีตัวเอง ควรตรวจไม่ให้นับเป็นค่าใช้จ่ายจริง</p></details>
    </>}
  </div>
}
