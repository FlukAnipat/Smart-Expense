import { describe, expect, it } from 'vitest'
import { parseKrungthaiNotification } from '../src/lib/krungthai'
describe('strict Krungthai notification automation', () => {
  it('parses the observed outgoing format and BE two-digit year', () => {
    expect(parseKrungthaiNotification('เงินออก: -10.00 บาท จากบัญชี XX1234 เมื่อ 08/12/69 16:38')).toMatchObject({
      type: 'expense', amount: 10, date: '2026-12-08', time: '16:38', last_four: '1234',
    })
  })
  it('parses income and normalizes whitespace, comma and full Buddhist era', () => {
    expect(parseKrungthaiNotification('เงินเข้า: +35,000.00 บาท เข้าบัญชี xx1234 เมื่อ\n8/12/2569 6:08')).toMatchObject({
      type: 'income', amount: 35000, date: '2026-12-08', time: '06:08',
    })
  })
  it('deduplicates on normalized transaction fields, not typography', () => {
    const a = parseKrungthaiNotification('เงินออก: -10.00 บาท จากบัญชี XX1234 เมื่อ 08/12/69 16:38')
    const b = parseKrungthaiNotification('เงินออก: −10 บาท จากบัญชี xx1234 เมื่อ 8/12/2569 16:38')
    expect(a.canonical).toBe(b.canonical)
  })
  it.each([
    'OTP 123456', 'ยอดคงเหลือ 5000 บาท', '',
    'เงินออก: -10.001 บาท จากบัญชี XX1234 เมื่อ 08/12/69 16:38',
    'เงินออก: +10 บาท จากบัญชี XX1234 เมื่อ 08/12/69 16:38',
    'เงินเข้า: -10 บาท จากบัญชี XX1234 เมื่อ 08/12/69 16:38',
    'เงินออก: -10 บาท จากบัญชี XX1234 เมื่อ 31/02/69 16:38',
    'เงินออก: -10 บาท จากบัญชี XX1234 เมื่อ 08/12/69 24:00',
    'เงินออก: -0 บาท จากบัญชี XX1234 เมื่อ 08/12/69 16:38',
    'เงินออก: -10 บาท จากบัญชี XX1234',
    'เงินออก: -10 บาท จากบัญชี XX1234 เมื่อ 08/12/69 16:38 ข้อความเพิ่มเติม',
  ])('rejects unsafe/unknown input without guessing: %s', text => {
    expect(() => parseKrungthaiNotification(text)).toThrow()
  })
})
