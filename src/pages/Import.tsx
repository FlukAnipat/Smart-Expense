import { useRef, useState } from 'react'
import { ClipboardPaste, FileUp, CheckCheck, ShieldCheck, Upload, Download } from 'lucide-react'
import { useStore } from '../store'
import type { Draft } from '../types'
import { download, exportCSV, fingerprint, money, parseBankText, parseCSV, sameTransaction, suggestCategory, today, validateDraft } from '../lib/finance'
import { Notice } from '../components/ui'

export default function ImportPage() {
  const { data, addTransactions, busy } = useStore()
  const [tab, setTab] = useState<'text' | 'csv'>('text')
  const [text, setText] = useState('')
  const [review, setReview] = useState<Draft[]>([])
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [warnings, setWarnings] = useState<string[]>([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [preparing, setPreparing] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const exists = (d: Draft) => Boolean(d.import_key && data.transactions.some(t => t.import_key === d.import_key))
  const possible = (d: Draft) => data.transactions.some(t => sameTransaction(d, t))
  const clear = () => { setReview([]); setSelected(new Set()); setWarnings([]); setError(''); setMessage('') }
  async function prepare(source: string, mode: 'text' | 'csv') {
    clear(); setPreparing(true)
    try {
      let drafts: Draft[]
      if (mode === 'text') {
        const parsed = parseBankText(source)
        setWarnings(parsed.warnings)
        drafts = [{
          type: parsed.type, amount: parsed.amount, date: parsed.date, note: parsed.note,
          category_id: suggestCategory(source, parsed.type, data.categories),
          account_id: data.accounts[0]?.id ?? '', source: 'text',
          import_key: `text:${await fingerprint(source)}`,
        }]
      } else {
        drafts = parseCSV(source, data.categories, data.accounts)
        const occurrences = new Map<string, number>()
        for (const d of drafts) {
          const canonical = JSON.stringify([d.date, d.type, d.amount, d.category_id, d.account_id, d.note])
          const ordinal = (occurrences.get(canonical) ?? 0) + 1
          occurrences.set(canonical, ordinal)
          d.import_key = `csv:${await fingerprint(`${canonical}:${ordinal}`)}`
        }
        setWarnings(['ชื่อหมวดหมู่และบัญชีใน CSV ต้องตรงกับข้อมูลของคุณ ระบบไม่สร้างบัญชีใหม่จากไฟล์อัตโนมัติ'])
      }
      setReview(drafts)
      setSelected(new Set(drafts.flatMap((d, i) => exists(d) || possible(d) || drafts.slice(0, i).some(p => sameTransaction(p, d)) ? [] : [i])))
    } catch (e) { setError((e as Error).message) }
    finally { setPreparing(false) }
  }
  async function commit() {
    setError(''); setMessage('')
    try {
      const drafts = review.filter((_, i) => selected.has(i))
      if (!drafts.length) throw new Error('กรุณาเลือกรายการที่จะบันทึก')
      drafts.forEach(d => {
        validateDraft(d, data.categories, data.accounts)
        if (exists(d)) throw new Error('มีรายการที่นำเข้าแล้ว กรุณานำเครื่องหมายเลือกออก')
      })
      await addTransactions(drafts, tab)
      setReview([]); setSelected(new Set()); setText('')
      setMessage(`นำเข้า ${drafts.length} รายการสำเร็จแล้ว`)
      if (fileRef.current) fileRef.current.value = ''
    } catch (e) { setError((e as Error).message) }
  }
  function edit(index: number, values: Partial<Draft>) {
    setReview(rows => rows.map((r, i) => i === index ? { ...r, ...values } : r))
    // Any edit requires an explicit selection again.
    setSelected(current => { const next = new Set(current); next.delete(index); return next })
  }
  function template() {
    const csv = exportCSV([{
      id: 'template', user_id: '', date: today(), type: 'expense', amount: 150,
      category_id: data.categories.find(c => c.type === 'expense')?.id ?? '',
      account_id: data.accounts[0]?.id ?? '', note: 'มื้อกลางวัน',
      source: 'csv', import_key: null, created_at: new Date().toISOString(),
    }], data.categories, data.accounts)
    download('smart-expense-template.csv', csv, 'text/csv;charset=utf-8')
  }
  return <>
    <div className="page-heading"><div><span className="eyebrow">LESS TYPING, MORE TIME</span><h1>นำเข้ารายการอัตโนมัติ</h1><p>วางข้อความแจ้งเตือน หรืออัปโหลด CSV แล้วตรวจสอบก่อนบันทึก</p></div><span className="feature-badge"><ShieldCheck size={16} /> แยกข้อมูลบนอุปกรณ์ของคุณ</span></div>
    <Notice>เว็บบน iPhone ไม่สามารถอ่านข้อความแจ้งเตือน LINE หรือธนาคารโดยตรงได้ กรุณาคัดลอกข้อความมาวางด้วยตนเอง ไม่มีการส่งข้อความไปยัง AI ภายนอก และไม่เก็บข้อความต้นฉบับนอกจากหมายเหตุที่คุณเลือกบันทึก</Notice>
    <section className="panel">
      <div className="import-tabs"><button disabled={busy || preparing} className={tab === 'text' ? 'active' : ''} onClick={() => { setTab('text'); clear() }}><ClipboardPaste size={19} /> วางข้อความ</button><button disabled={busy || preparing} className={tab === 'csv' ? 'active' : ''} onClick={() => { setTab('csv'); clear() }}><FileUp size={19} /> ไฟล์ CSV</button></div>
      {tab === 'text' ? <div className="import-input"><label>ข้อความแจ้งเตือนจากธนาคาร / LINE<textarea rows={6} maxLength={10000} value={text} disabled={preparing || busy} onChange={e => { setText(e.target.value); clear() }} placeholder={'เช่น ชำระเงิน จำนวน 150.00 บาท\nวันที่ 08/12/2569 ร้านกาแฟ ยอดคงเหลือ 4,850.00 บาท'} /></label><div className="import-input-footer"><span className="fine-print">รองรับข้อความทั่วไป ไม่รับประกันทุกรูปแบบธนาคาร</span><button className="button primary" disabled={!text.trim() || preparing || busy} onClick={() => void prepare(text, 'text')}><ClipboardPaste size={17} /> {preparing ? 'กำลังแยกข้อมูล…' : 'แยกข้อมูลจากข้อความ'}</button></div></div> :
        <div className="csv-drop"><span className="upload-icon"><Upload size={28} /></span><h3>นำเข้าไฟล์รายการของคุณ</h3><p>CSV UTF-8 ขนาดไม่เกิน 1 MB / ครั้งละไม่เกิน 500 รายการ<br />วันที่ YYYY-MM-DD และ type เป็น income หรือ expense</p>
          <label className="button primary file-button">เลือกไฟล์ CSV<input ref={fileRef} type="file" accept=".csv,text/csv" disabled={preparing || busy} onChange={async e => {
            const f = e.target.files?.[0]; if (!f) return
            if (f.size > 1024 * 1024) { clear(); setError('ไฟล์ใหญ่เกิน 1 MB'); return }
            setPreparing(true)
            try { await prepare(await f.text(), 'csv') }
            catch (e) { setError(`อ่านไฟล์ไม่สำเร็จ: ${(e as Error).message}`) }
            finally { setPreparing(false) }
          }} /></label>
          <button className="text-button" onClick={template}><Download size={15} /> ดาวน์โหลดไฟล์ตัวอย่าง</button>
        </div>}
    </section>
    {error && <Notice tone="error">{error}</Notice>}{message && <Notice tone="success">{message}</Notice>}
    {review.length > 0 && <section className="panel">
      <div className="panel-heading"><div><h2>ตรวจสอบก่อนบันทึก</h2><p>เลือกเฉพาะรายการที่ถูกต้อง แก้ไขแล้วต้องเลือกรายการอีกครั้ง</p></div><span className="tiny-badge">{review.length} รายการ</span></div>
      {warnings.map(w => <Notice key={w}>{w}</Notice>)}
      <div className="review-list">{review.map((d, i) => {
        const exact = exists(d), duplicate = possible(d) || review.slice(0, i).some(p => sameTransaction(p, d))
        return <div className={`review-item ${exact ? 'already-imported' : ''}`} key={i}>
          <div className="review-item-header"><label className="checkbox-label"><input type="checkbox" checked={selected.has(i)} disabled={exact || busy} onChange={e => setSelected(prev => {
            const next = new Set(prev); if (e.target.checked) next.add(i); else next.delete(i); return next
          })} />รายการ {i + 1} · {money(d.amount)}</label><span className={`tag ${exact || duplicate ? 'expense' : 'income'}`}>{exact ? 'เคยนำเข้าแล้ว — ไม่บันทึกซ้ำ' : duplicate ? 'อาจซ้ำ — ตรวจสอบก่อนเลือก' : 'พร้อมตรวจสอบ'}</span></div>
          <fieldset disabled={exact || busy} className="review-fields">
            <label>ประเภท<select value={d.type} onChange={e => { const type = e.target.value as Draft['type']; edit(i, { type, category_id: suggestCategory(d.note, type, data.categories) }) }}><option value="expense">รายจ่าย</option><option value="income">รายรับ</option></select></label>
            <label>จำนวนเงิน<input inputMode="decimal" type="number" min="0.01" step="0.01" value={d.amount} onChange={e => edit(i, { amount: Number(e.target.value) })} /></label>
            <label>วันที่<input type="date" value={d.date} onChange={e => edit(i, { date: e.target.value })} /></label>
            <label>หมวดหมู่<select value={d.category_id} onChange={e => edit(i, { category_id: e.target.value })}><option value="">เลือกหมวดหมู่</option>{data.categories.filter(c => c.type === d.type).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            <label>บัญชี<select value={d.account_id} onChange={e => edit(i, { account_id: e.target.value })}><option value="">เลือกบัญชี</option>{data.accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
            <label className="review-note">หมายเหตุ<input maxLength={500} value={d.note} onChange={e => edit(i, { note: e.target.value })} /></label>
          </fieldset>
        </div>
      })}</div>
      <div className="form-actions"><span className="muted">เลือก {selected.size} / {review.length} รายการ</span><button className="button secondary" disabled={busy} onClick={clear}>ยกเลิก</button><button className="button primary" disabled={busy || !selected.size} onClick={() => void commit()}><CheckCheck size={18} /> {busy ? 'กำลังบันทึก…' : 'ยืนยันและบันทึกรายการ'}</button></div>
    </section>}
    <section className="panel"><div className="panel-heading"><h2>ประวัติการนำเข้า</h2><span className="muted">ล่าสุด 10 ครั้ง</span></div>{!data.import_logs.length ? <p className="muted">ยังไม่มีประวัติการนำเข้า</p> : <div className="import-history">{[...data.import_logs].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 10).map(l => <div key={l.id}><span>{l.source === 'text' ? 'ข้อความแจ้งเตือน' : 'ไฟล์ CSV'}</span><span>{new Date(l.created_at).toLocaleString('th-TH')}</span><strong>{l.count} รายการ</strong></div>)}</div>}</section>
  </>
}
