import Papa from 'papaparse'
import type { Account, Category, Draft, Transaction, Kind } from '../types'

export const money = (value: number) => new Intl.NumberFormat('th-TH', {
  style: 'currency', currency: 'THB', minimumFractionDigits: 2,
}).format(value)
export const shortMoney = (value: number) => new Intl.NumberFormat('th-TH', {
  notation: 'compact', maximumFractionDigits: 1,
}).format(value)
export function today() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const currentMonth = () => today().slice(0, 7)
export const monthLabel = (month: string) => new Date(`${month}-01T12:00:00`).toLocaleDateString('th-TH', { month: 'long', year: 'numeric' })
export const dateLabel = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })
export const cents = (n: number) => Math.round(n * 100)
export const sum = (values: number[]) => values.reduce((s, v) => s + cents(v), 0) / 100
export const total = (rows: Transaction[], type: Kind) => sum(rows.filter(t => t.type === type).map(t => t.amount))
export const balance = (account: Account, rows: Transaction[]) =>
  sum([account.initial_balance, ...rows.filter(t => t.account_id === account.id).map(t => t.type === 'income' ? t.amount : -t.amount)])
export function validAmount(value: unknown, allowZero = false): number {
  const raw = String(value).trim()
  if (!/^-?\d+(\.\d{1,2})?$/.test(raw)) throw new Error('กรุณาระบุจำนวนเงินเป็นตัวเลข ทศนิยมไม่เกิน 2 ตำแหน่ง')
  const n = Number(raw)
  if (!Number.isFinite(n) || Math.abs(n) > 999999999 || (!allowZero && n <= 0))
    throw new Error('จำนวนเงินต้องมากกว่า 0 และไม่เกิน 999,999,999 บาท')
  return n
}
export function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const d = new Date(`${value}T12:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value && value >= '2000-01-01' && value <= '2100-12-31'
}
export function validateDraft(d: Draft, categories: Category[], accounts: Account[]) {
  validAmount(d.amount)
  if (!validDate(d.date)) throw new Error('วันที่ไม่ถูกต้อง (รองรับปี ค.ศ. 2000–2100)')
  if (!categories.some(c => c.id === d.category_id && c.type === d.type)) throw new Error('กรุณาเลือกหมวดหมู่ให้ตรงกับประเภทรายการ')
  if (!accounts.some(a => a.id === d.account_id)) throw new Error('กรุณาเลือกบัญชี')
  if (d.note.length > 500) throw new Error('หมายเหตุต้องไม่เกิน 500 ตัวอักษร')
}
export function suggestCategory(text: string, type: Kind, categories: Category[]) {
  const rules = [
    [/กาแฟ|อาหาร|ข้าว|ร้าน|cafe|coffee|food/i, 'อาหาร'],
    [/รถ|น้ำมัน|bts|mrt|grab|เดินทาง/i, 'เดินทาง'],
    [/ช้อป|ซื้อของ|shopee|lazada|shopping/i, 'ช้อปปิ้ง'],
    [/ไฟฟ้า|ประปา|อินเทอร์เน็ต|ค่าเช่า|netflix/i, 'บิล'],
    [/เงินเดือน|salary/i, 'เงินเดือน'],
  ] as const
  const match = rules.find(([re]) => re.test(text))
  return categories.find(c => c.type === type && match && c.name.includes(match[1]))?.id ??
    categories.find(c => c.type === type && c.name.includes('อื่น'))?.id ??
    categories.find(c => c.type === type)?.id ?? ''
}
export interface ParsedText {
  type: Kind
  amount: number
  date: string
  note: string
  warnings: string[]
}
export function parseBankText(text: string): ParsedText {
  if (text.length > 10000) throw new Error('ข้อความยาวเกินไป (สูงสุด 10,000 ตัวอักษร)')
  const incoming = /รับโอน|เงินเข้า|เงินโอนเข้า|รับเงิน|เงินเดือน|credited|received/i.test(text)
  const outgoing = /โอนออก|โอนเงิน(?!เข้า)|จ่าย|ชำระ|ถอน|หักบัญชี|debited|paid/i.test(text)
  const warnings: string[] = []
  if (incoming === outgoing) warnings.push('ไม่แน่ใจประเภทรายการ กรุณาตรวจสอบรายรับ/รายจ่าย')
  // Anchor to amount labels; never use arbitrary account numbers or remaining balance.
  const withoutBalance = text.replace(/(?:ยอด(?:เงิน)?คงเหลือ|คงเหลือ|available balance|balance)\s*[:：]?\s*(?:THB|฿)?\s*[\d,]+(?:\.\d+)?\s*(?:บาท|THB)?/gi, '')
  const amountMatch = withoutBalance.match(/(?:จำนวน(?:เงิน)?|ยอดโอน|ยอดชำระ|รับโอน(?:เงิน)?|โอนออก|เงินเข้า|ชำระ|จ่าย|amount|THB|฿)\s*[:：]?\s*([\d,]+(?:\.\d+)?)/i) ??
    withoutBalance.match(/([\d,]+(?:\.\d+)?)\s*(?:บาท|THB)/i)
  if (!amountMatch) throw new Error('ไม่พบยอดเงินที่ชัดเจน ลองระบุ “จำนวน 150.00 บาท” หรือเพิ่มรายการด้วยตนเอง')
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(amountMatch[1]))
    throw new Error('รูปแบบยอดเงินไม่ถูกต้อง กรุณาตรวจสอบเครื่องหมายคั่นหลักพันและทศนิยม')
  const amount = validAmount(amountMatch[1].replaceAll(',', ''))
  let date = today()
  const dateMatch = text.match(/(\d{1,2})[/-](\d{1,2})[/-](\d{4}|\d{2})(?!\d)/)
  if (dateMatch) {
    let year = Number(dateMatch[3])
    if (year < 100) {
      year += 2000
      warnings.push('ปีแบบ 2 หลักถูกตีความเป็น ค.ศ. 20xx หากเป็นปี พ.ศ. กรุณาแก้ไขวันที่')
    }
    if (year > 2400) year -= 543
    const found = `${year}-${dateMatch[2].padStart(2, '0')}-${dateMatch[1].padStart(2, '0')}`
    if (!validDate(found)) throw new Error('วันที่ในข้อความไม่ถูกต้อง กรุณาแก้ไขก่อนนำเข้า')
    date = found
  } else warnings.push('ไม่พบวันที่ ใช้วันที่วันนี้ กรุณาตรวจสอบ')
  warnings.push('ระบบเป็นตัวช่วยแยกข้อความ ไม่ใช่การยืนยันข้อมูลจากธนาคาร')
  return { type: incoming && !outgoing ? 'income' : 'expense', amount, date, note: text.trim().slice(0, 500), warnings }
}
export const sameTransaction = (a: Pick<Draft, 'amount' | 'date' | 'type' | 'account_id'>, b: Pick<Draft, 'amount' | 'date' | 'type' | 'account_id'>) =>
  cents(a.amount) === cents(b.amount) && a.date === b.date && a.type === b.type && a.account_id === b.account_id
export async function fingerprint(source: string) {
  const bytes = new TextEncoder().encode(source.trim().replace(/\s+/g, ' '))
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
}
const formulaLike = (text: string) => /^[\t\r\n]|^\s*[=+\-@]/.test(text)
const safeCell = (text: string) => formulaLike(text) ? `'${text}` : text
export function exportCSV(rows: Transaction[], categories: Category[], accounts: Account[]) {
  return '\uFEFF' + Papa.unparse(rows.map(t => ({
    date: t.date, type: t.type, amount: t.amount.toFixed(2),
    category: safeCell(categories.find(c => c.id === t.category_id)?.name ?? ''),
    account: safeCell(accounts.find(a => a.id === t.account_id)?.name ?? ''),
    note: safeCell(t.note),
  })), { columns: ['date', 'type', 'amount', 'category', 'account', 'note'] })
}
export function parseCSV(text: string, categories: Category[], accounts: Account[]): Draft[] {
  const parsed = Papa.parse<Record<string, string>>(text.replace(/^\uFEFF/, ''), { header: true, skipEmptyLines: 'greedy' })
  if (parsed.errors.length) throw new Error(`รูปแบบ CSV ไม่ถูกต้อง: ${parsed.errors[0].message}`)
  if (!['date', 'type', 'amount', 'category', 'account', 'note'].every(k => parsed.meta.fields?.includes(k)))
    throw new Error('CSV ต้องมีหัวคอลัมน์ date,type,amount,category,account,note')
  if (!parsed.data.length || parsed.data.length > 500) throw new Error('นำเข้าได้ครั้งละ 1–500 รายการ')
  const restoreCell = (s = '') => s.startsWith("'") && formulaLike(s.slice(1)) ? s.slice(1) : s
  return parsed.data.map((r, i) => {
    try {
      if (r.type !== 'income' && r.type !== 'expense') throw new Error('type ต้องเป็น income หรือ expense')
      const draft: Draft = {
        date: r.date.trim(), type: r.type, amount: validAmount(r.amount),
        category_id: categories.find(c => c.name === restoreCell(r.category) && c.type === r.type)?.id ?? '',
        account_id: accounts.find(a => a.name === restoreCell(r.account))?.id ?? '',
        note: restoreCell(r.note), source: 'csv', import_key: null,
      }
      validateDraft(draft, categories, accounts)
      return draft
    } catch (e) { throw new Error(`แถว ${i + 2}: ${(e as Error).message}`) }
  })
}
export function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement('a')
  a.href = url; a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export function nextMonthly(date: string, anchor: string) {
  const [y, m] = date.split('-').map(Number)
  const last = new Date(y, m + 1, 0).getDate()
  return `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, '0')}-${String(Math.min(Number(anchor.slice(8)), last)).padStart(2, '0')}`
}
