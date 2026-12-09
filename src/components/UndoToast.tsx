import { useEffect, useState } from 'react'
import { CheckCircle2, CircleAlert, RotateCcw, X } from 'lucide-react'
import { useStore } from '../store'
import { useNotifications } from './notifications/Notifications'

export default function UndoToast() {
  const { notify } = useNotifications()
  const { deleted, undoDelete, dismissUndo, busy } = useStore()
  const [error, setError] = useState('')
  useEffect(() => { setError('') }, [deleted?.id])
  if (!deleted) return null
  return <div className="undo-toast" key={deleted.id} role="status">
    <div><strong>{error ? <CircleAlert size={16}/> : <CheckCircle2 size={16}/>} {error || 'ลบรายการแล้ว'}</strong><span>{deleted.note || 'รายการรับ–จ่าย'}</span></div>
    <button type="button" disabled={busy} onClick={async () => {
      setError('')
      try { await undoDelete(); notify({title:'คืนรายการแล้ว'}) } catch (e) { setError((e as Error).message) }
    }}><RotateCcw size={17} /> ย้อนกลับ</button>
    <button className="undo-dismiss" type="button" aria-label="ปิดข้อความย้อนกลับ" disabled={busy} onClick={() => { setError(''); dismissUndo() }}><X size={18} /></button>
  </div>
}
