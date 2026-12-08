// Strict automation parser. Unlike the manual import helper, this NEVER guesses a date/type/amount.
export interface KrungthaiEvent {
  type: 'income' | 'expense'
  amount: number
  date: string
  time: string
  last_four: string
  canonical: string
}
export function parseKrungthaiNotification(input: unknown): KrungthaiEvent {
  if (typeof input !== 'string' || !input.trim() || input.length > 4000) throw new Error('ข้อความต้องมี 1–4,000 ตัวอักษร')
  const text = input.normalize('NFKC').replace(/[\u200b-\u200d\ufeff]/g, '').replace(/\s+/g, ' ').trim()
  // Only the bank's explicit transaction notification format, not OTP, balance inquiry or marketing.
  const match = text.match(/^(เงินเข้า|เงินออก)\s*[:：]\s*([+\-−]?)\s*((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)\s*บาท\s*(?:จากบัญชี|เข้าบัญชี|บัญชี)\s*[xX*•●]{2,}\s*(\d{4})\s*เมื่อ\s*(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})\s+([01]?\d|2[0-3]):([0-5]\d)\s*$/u)
  if (!match) throw new Error('ไม่บันทึก: รูปแบบไม่ตรงแจ้งเตือนเงินเข้า/ออกของกรุงไทยที่รองรับ')
  const [, direction, sign, raw, last_four, dd, mm, yy, hour, minute] = match
  const type = direction === 'เงินเข้า' ? 'income' : 'expense'
  if ((type === 'expense' && sign === '+') || (type === 'income' && /[-−]/.test(sign))) throw new Error('ไม่บันทึก: เครื่องหมายยอดเงินขัดกับประเภทรายการ')
  const amount = Number(raw.replaceAll(',', ''))
  if (!Number.isFinite(amount) || amount <= 0 || amount > 999999999) throw new Error('ไม่บันทึก: จำนวนเงินไม่ถูกต้อง')
  let year = Number(yy)
  // Krungthai Connext's two-digit year is Buddhist era: 69 => 2569 => 2026.
  if (yy.length === 2) year += 1957
  else if (year >= 2400) year -= 543
  const date = `${year}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`
  const parsed = new Date(`${date}T00:00:00Z`)
  if (year < 2000 || year > 2100 || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date)
    throw new Error('ไม่บันทึก: วันที่ในข้อความไม่ถูกต้อง')
  const time = `${hour.padStart(2, '0')}:${minute}`
  return { type, amount, date, time, last_four, canonical: `ktb-v1|${last_four}|${type}|${amount.toFixed(2)}|${date}|${time}` }
}
