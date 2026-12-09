import { Download, Smartphone, ShieldCheck, Cloud, Database, ExternalLink } from 'lucide-react'
import { useStore } from '../store'
import { download, exportCSV, today } from '../lib/finance'
import { Notice } from '../components/ui'
import { AppearanceSettings } from '../components/AppearanceControls'
import ShortcutSettings from '../components/ShortcutSettings'
import UsernameSettings from '../components/UsernameSettings'
import { useNotifications } from '../components/notifications/Notifications'

export default function Settings() {
  const { reportDownload } = useNotifications()
  const { data, demo, session } = useStore()
  return <>
    <div className="page-heading"><div><h1>ตั้งค่าและสำรองข้อมูล</h1></div></div>
    <AppearanceSettings />
    <UsernameSettings />
    <ShortcutSettings />
    <div className="two-columns settings-grid">
      <section className="panel"><div className="panel-heading"><h2><Cloud size={19} /> สถานะการเชื่อมต่อ</h2></div><dl className="settings-details"><div><dt>โหมดการใช้งาน</dt><dd>{demo ? 'ทดลองในเครื่อง' : 'Supabase Cloud'}</dd></div><div><dt>บัญชีผู้ใช้</dt><dd>{demo ? 'ไม่ต้องเข้าสู่ระบบ' : session?.user.email}</dd></div><div><dt>การซิงก์</dt><dd>{demo ? 'ไม่ซิงก์ข้ามอุปกรณ์' : 'Realtime + รีเฟรชเมื่อกลับเข้าเว็บ'}</dd></div><div><dt>สกุลเงิน</dt><dd>บาทไทย (THB)</dd></div></dl>
        {demo && <Notice>ข้อมูลทดลองอาจสูญหายเมื่อล้างข้อมูลเบราว์เซอร์ กรุณาส่งออกก่อน และเข้าสู่ระบบ Supabase เพื่อใช้ข้อมูลจริง ข้อมูลทดลองไม่ถูกอัปโหลดอัตโนมัติ</Notice>}
      </section>
      <section className="panel"><div className="panel-heading"><h2><Database size={19} /> สำรองข้อมูล</h2></div><p className="muted">แนะนำสำรองข้อมูลทุกเดือนและก่อนเปลี่ยนอุปกรณ์ ไฟล์ที่ดาวน์โหลดมีข้อมูลการเงินส่วนตัว กรุณาจัดเก็บอย่างปลอดภัย</p><div className="backup-actions"><button className="button secondary" onClick={() => reportDownload(() => download(`smart-expense-all-${today()}.csv`, exportCSV(data.transactions, data.categories, data.accounts), 'text/csv;charset=utf-8'))}><Download size={17} /> ส่งออกรายการทั้งหมด (CSV)</button><button className="button secondary" onClick={() => reportDownload(() => download(`smart-expense-backup-${today()}.json`, JSON.stringify({ version: 1, exported_at: new Date().toISOString(), data }, null, 2), 'application/json'))}><Download size={17} /> สำรองข้อมูลทุกตาราง (JSON)</button></div><p className="fine-print">CSV นำกลับเข้าได้ในหน้านำเข้า หลังสร้างบัญชีและหมวดหมู่ชื่อเดิม ส่วน JSON เป็นสำเนาครบทุกตารางสำหรับเก็บรักษา/กู้คืนด้วยมือ ยังไม่มีปุ่มนำเข้า JSON และไฟล์นี้ไม่รวมบัญชี Authentication</p></section>
      <section className="panel"><div className="panel-heading"><h2><Smartphone size={19} /> ติดตั้งบน iPhone</h2></div><ol className="install-steps"><li>เปิดเว็บนี้ด้วย <strong>Safari</strong> ผ่าน HTTPS</li><li>แตะปุ่ม <strong>แชร์</strong> ของ Safari</li><li>เลือก <strong>เพิ่มไปยังหน้าจอโฮม</strong></li><li>แตะ “เพิ่ม” แล้วเปิดจากไอคอน Smart Expense</li></ol><Notice>แอปเปิดหน้าจอแบบออฟไลน์ได้หลังเข้าเว็บสำเร็จครั้งแรก โหมดคลาวด์ต้องออนไลน์เพื่อโหลดและบันทึกข้อมูล ไม่เก็บสำเนาการเงินคลาวด์แบบออฟไลน์</Notice></section>
      <section className="panel"><div className="panel-heading"><h2><ShieldCheck size={19} /> ความเป็นส่วนตัวและ Free Plan</h2></div><ul className="privacy-list"><li>ไม่ขอรหัสธนาคาร และไม่เชื่อมบัญชีธนาคาร</li><li>Supabase ใช้ RLS แยกข้อมูลตาม user_id</li><li>ไม่มีโฆษณาหรือระบบวิเคราะห์ติดตามผู้ใช้ภายนอก</li><li>อย่าใช้เครื่องสาธารณะ หรือบันทึกเลขบัญชีเต็มในหมายเหตุ</li><li>Free Plan มีโควตา และอาจพักโปรเจกต์เมื่อไม่ใช้งาน</li><li>ไม่รับประกันค่าใช้จ่าย 0 บาทหากเปิดแผนเสียเงินหรือใช้บริการเสริม</li></ul><a className="text-button" href="https://supabase.com/pricing" target="_blank" rel="noreferrer">ตรวจสอบข้อจำกัด Supabase <ExternalLink size={14} /></a></section>
    </div>
  </>
}
