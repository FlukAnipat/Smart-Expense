import { ArrowRight, Target } from 'lucide-react'
import { useStore } from '../../store'
import '../../pages/Goals.css'

export default function GoalsShortcut({ onOpen }: { onOpen: () => void }) {
  const { data } = useStore()
  const count = data.savings_goals.filter(g => g.saved_amount < g.target_amount).length
  return <button type="button" className="goal-shortcut" onClick={onOpen}><span className="goal-icon"><Target size={22} /></span><span><strong>เป้าหมายที่อยากได้</strong><small>{count ? `กำลังเก็บเงินเพื่อ ${count} เป้าหมาย` : 'อยากได้อะไร? มาวางแผนเก็บเงินกัน'}</small></span><ArrowRight size={18} /></button>
}
