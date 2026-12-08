import { Check, Monitor, Moon, Palette, Sun } from 'lucide-react'
import { useAppearance } from '../appearance'
import { ACCENTS } from '../lib/appearance'
import { Notice } from './ui'

export function ThemeToggle({ floating = false }: { floating?: boolean }) {
  const { resolved, toggleTheme } = useAppearance()
  const label = resolved === 'dark' ? 'เปลี่ยนเป็นโหมดสว่าง' : 'เปลี่ยนเป็นโหมดมืด'
  return <button className={`theme-toggle ${floating ? 'auth-theme-toggle' : ''}`} type="button" aria-label={label} title={label} onClick={toggleTheme}>
    {resolved === 'dark' ? <Sun size={19} /> : <Moon size={19} />}<span>{resolved === 'dark' ? 'โหมดมืด' : 'โหมดสว่าง'}</span>
  </button>
}
export function AppearanceSettings() {
  const { mode, accent, setMode, setAccent, storageError } = useAppearance()
  const modes = [
    { id: 'light', title: 'สว่าง', detail: 'สบายตาในเวลากลางวัน', icon: Sun },
    { id: 'dark', title: 'มืด', detail: 'ลดแสงเมื่อใช้งานกลางคืน', icon: Moon },
    { id: 'system', title: 'ตามอุปกรณ์', detail: 'เปลี่ยนตามการตั้งค่าเครื่อง', icon: Monitor },
  ] as const
  return <section className="panel appearance-panel">
    <div className="panel-heading"><div><h2><Palette size={20} /> หน้าตาและสีของแอป</h2><p>เลือกแบบที่สบายตาและเป็นตัวคุณ</p></div><span className="tiny-badge">บันทึกอัตโนมัติ</span></div>
    <fieldset className="appearance-fieldset"><legend>โหมดการแสดงผล</legend><div className="theme-options">{modes.map(m => <label className={`theme-option ${mode === m.id ? 'selected' : ''}`} key={m.id}>
      <input type="radio" name="theme-mode" value={m.id} checked={mode === m.id} onChange={() => setMode(m.id)} aria-label={`โหมด${m.title}`} />
      <span className={`theme-preview preview-${m.id}`} aria-hidden="true"><span /><span><i /><i /><i /></span></span>
      <span className="theme-option-title"><m.icon size={17} /><strong>{m.title}</strong><Check className="option-check" size={16} /></span><small>{m.detail}</small>
    </label>)}</div></fieldset>
    <fieldset className="appearance-fieldset"><legend>สีหลักของแอป</legend><div className="accent-options">{ACCENTS.map(a => <label className={`accent-option ${accent === a.id ? 'selected' : ''}`} key={a.id}>
      <input type="radio" name="accent-color" value={a.id} checked={accent === a.id} onChange={() => setAccent(a.id)} aria-label={`สี${a.name}`} />
      <span className="accent-swatch" style={{ background: a.color }}><Check size={17} /></span><span>{a.name}</span>
    </label>)}</div></fieldset>
    <p className="fine-print">จำค่าเฉพาะเบราว์เซอร์นี้ ไม่เปลี่ยนข้อมูลการเงินหรือสีหมวดหมู่ และไม่ซิงก์ธีมข้ามอุปกรณ์</p>
    {storageError && <Notice>{storageError}</Notice>}
  </section>
}
