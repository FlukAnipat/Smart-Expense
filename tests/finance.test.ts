import { describe, it, expect } from 'vitest'
import { balance, exportCSV, nextMonthly, parseBankText, parseCSV, sameTransaction, sum, validAmount, validDate, validateDraft } from '../src/lib/finance'
import { makeDemo } from '../src/lib/demo'
import type { Draft } from '../src/types'

describe('money and validation', () => {
  it('sums in satang without floating point drift', () => {
    expect(sum([0.1, 0.2])).toBe(0.3)
    expect(sum([100, -99.99])).toBe(0.01)
  })
  it('rejects negative, zero, malformed, excessive and sub-satang transaction amounts', () => {
    for (const v of ['0', '-1', 'NaN', 'Infinity', '1.001', '1e3', '', '9999999999']) expect(() => validAmount(v)).toThrow()
    expect(validAmount('0.01')).toBe(0.01)
    expect(validAmount('-200', true)).toBe(-200)
  })
  it('rejects calendar overflow and invalid formats', () => {
    expect(validDate('2026-02-30')).toBe(false)
    expect(validDate('2028-02-29')).toBe(true)
    expect(validDate('2026-2-01')).toBe(false)
    expect(validDate('1999-12-31')).toBe(false)
  })
  it('uses opening balance + income - expense', () => {
    const d = makeDemo(), a = d.accounts[0]
    expect(balance(a, [])).toBe(12500)
    expect(balance(a, [{ ...d.transactions[0], amount: 100 }, { ...d.transactions[1], amount: 60 }])).toBe(12540)
  })
  it('requires category type and existing account', () => {
    const d = makeDemo()
    const draft: Draft = { ...d.transactions[0], type: 'expense' }
    expect(() => validateDraft(draft, d.categories, d.accounts)).toThrow()
    expect(() => validateDraft({ ...d.transactions[0], account_id: 'foreign' }, d.categories, d.accounts)).toThrow()
  })
})
describe('bank text parser', () => {
  it('prefers actual amount over remaining balance and normalizes Thai Buddhist year', () => {
    const r = parseBankText('ชำระเงิน จำนวน 1,250.50 บาท วันที่ 08/12/2569 ยอดคงเหลือ 20,000.00 บาท')
    expect(r.amount).toBe(1250.5); expect(r.type).toBe('expense'); expect(r.date).toBe('2026-12-08')
  })
  it('detects incoming transfer', () => {
    expect(parseBankText('รับโอน 500.00 บาท วันที่ 01/11/2026').type).toBe('income')
    expect(parseBankText('โอนเงินเข้า 500.00 บาท วันที่ 01/11/2026').type).toBe('income')
  })
  it('does not guess money from account number', () => {
    expect(() => parseBankText('บัญชี 1234567890 ได้รับแจ้งเตือน')).toThrow()
    expect(() => parseBankText('ยอดคงเหลือ 5,000.00 บาท')).toThrow()
    expect(() => parseBankText('ชำระ 1.234 บาท')).toThrow()
    expect(() => parseBankText('ชำระ 1,2,3 บาท')).toThrow()
  })
  it('warns when type is ambiguous and rejects bad date', () => {
    expect(parseBankText('จำนวน 100 บาท').warnings.length).toBeGreaterThan(1)
    expect(() => parseBankText('จ่าย 100 บาท วันที่ 31/02/2569')).toThrow()
  })
})
describe('CSV interoperability and injection protection', () => {
  it('round trips Thai, newlines, quotes, commas and spreadsheet formula escaping', () => {
    const d = makeDemo()
    const row = { ...d.transactions[0], note: '=HYPERLINK("evil"),\nภาษาไทย' }
    const csv = exportCSV([row], d.categories, d.accounts)
    expect(csv).toContain("'=HYPERLINK")
    const imported = parseCSV(csv, d.categories, d.accounts)
    expect(imported[0].note).toBe(row.note)
    expect(imported[0].amount).toBe(row.amount)
  })
  it('accepts empty exports with headers but rejects empty imports', () => {
    const d = makeDemo(), csv = exportCSV([], d.categories, d.accounts)
    expect(csv).toContain('date,type,amount,category,account,note')
    expect(() => parseCSV(csv, d.categories, d.accounts)).toThrow()
  })
  it('rejects missing headers, unknown category and invalid amount', () => {
    const d = makeDemo()
    expect(() => parseCSV('foo,bar\n1,2', d.categories, d.accounts)).toThrow()
    expect(() => parseCSV('date,type,amount,category,account,note\n2026-12-08,expense,100,unknown,เงินสด,test', d.categories, d.accounts)).toThrow(/แถว 2/)
  })
})
describe('monthly recurrence and duplicates', () => {
  it('clamps a 31st-day rule then returns to its original day', () => {
    expect(nextMonthly('2026-01-31', '2026-01-31')).toBe('2026-02-28')
    expect(nextMonthly('2026-02-28', '2026-01-31')).toBe('2026-03-31')
    expect(nextMonthly('2026-12-31', '2026-01-31')).toBe('2027-01-31')
    expect(nextMonthly('2028-01-31', '2028-01-31')).toBe('2028-02-29')
  })
  it('compares duplicate amounts in satang and includes account and direction', () => {
    const d = makeDemo(), a = d.transactions[0]
    expect(sameTransaction(a, { ...a })).toBe(true)
    expect(sameTransaction(a, { ...a, account_id: 'cash' })).toBe(false)
    expect(sameTransaction(a, { ...a, type: 'expense' })).toBe(false)
  })
})
