import { useState } from 'react'
import { Plus, Pencil, Trash2 } from 'lucide-react'
import { useStore } from '../store'
import type { Category, Kind } from '../types'
import { ConfirmDelete, Modal, Notice, Submit } from '../components/ui'
import CategoryIcon, { CATEGORY_ICONS, iconGroup, inferIcon } from '../components/CategoryIcon'

export default function Categories() {
  const { data, save, remove, busy } = useStore()
  const [editing, setEditing] = useState<Category | 'new' | null>(null)
  const [name, setName] = useState('')
  const [type, setType] = useState<Kind>('expense')
  const [color, setColor] = useState('#176b52')
  const [icon, setIcon] = useState('utensils')
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState<Category | null>(null)
  const open = (c?: Category) => { setEditing(c ?? 'new'); setName(c?.name ?? ''); setType(c?.type ?? 'expense'); setColor(c?.color ?? '#176b52'); setIcon(c?.icon && c.icon !== 'auto' ? c.icon : inferIcon(c?.name ?? 'อาหาร')); setError('') }
  return <>
    <div className="page-heading"><div><span className="eyebrow">ORGANIZE YOUR EVERYDAY</span><h1>หมวดหมู่</h1><p>จัดกลุ่มรายการในแบบที่เหมาะกับคุณ</p></div><button className="button primary" onClick={() => open()}><Plus size={18} /> เพิ่มหมวดหมู่</button></div>
    <div className="two-columns">{(['expense', 'income'] as const).map(kind => <section className="panel" key={kind}><div className="panel-heading"><h2>หมวดหมู่{kind === 'expense' ? 'รายจ่าย' : 'รายรับ'}</h2><span className="tiny-badge">{data.categories.filter(c => c.type === kind).length} หมวดหมู่</span></div>
      {data.categories.filter(c => c.type === kind).map(c => <div className="category-row" key={c.id}><span className={`category-dot category-icon-group ${iconGroup(c.name, c.icon)}`}><CategoryIcon name={c.name} icon={c.icon} /></span><strong>{c.name}</strong><button className="icon-button" aria-label={`แก้ไขหมวดหมู่ ${c.name}`} onClick={() => open(c)}><Pencil size={20} strokeWidth={1.75} /></button><button className="icon-button delete" aria-label={`ลบหมวดหมู่ ${c.name}`} onClick={() => setDeleting(c)}><Trash2 size={20} strokeWidth={1.75} /></button></div>)}
    </section>)}</div>
    {editing && <Modal title={editing === 'new' ? 'เพิ่มหมวดหมู่' : 'แก้ไขหมวดหมู่'} onClose={() => { if (!busy) setEditing(null) }}><form onSubmit={async e => {
      e.preventDefault(); setError('')
      try {
        if (!name.trim()) throw new Error('กรุณาระบุชื่อหมวดหมู่')
        await save('categories', { name: name.trim(), type, color, icon }, editing !== 'new' ? editing.id : undefined); setEditing(null)
      } catch (e) { setError((e as Error).message) }
    }}><label>ชื่อหมวดหมู่<input maxLength={80} required value={name} onChange={e => setName(e.target.value)} /></label><label>ประเภท<select value={type} disabled={editing !== 'new'} onChange={e => setType(e.target.value as Kind)}><option value="expense">รายจ่าย</option><option value="income">รายรับ</option></select></label><fieldset className="icon-choice-grid"><legend>ไอคอน</legend><div>{CATEGORY_ICONS.map(i => <button type="button" key={i.id} className={icon === i.id ? 'selected' : ''} aria-label={`ไอคอน${i.name}`} aria-pressed={icon === i.id} onClick={() => setIcon(i.id)}><span className={`category-icon-group ${i.group}`}><i.component size={20} strokeWidth={1.75} /></span><small>{i.name}</small></button>)}</div></fieldset>{error && <Notice tone="error">{error}</Notice>}<div className="form-actions"><Submit busy={busy}>บันทึกหมวดหมู่</Submit></div></form></Modal>}
    {deleting && <ConfirmDelete title={deleting.name} onClose={() => setDeleting(null)} onConfirm={() => remove('categories', deleting.id)} />}
  </>
}
