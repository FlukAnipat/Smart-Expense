import { describe, expect, it } from 'vitest'
import { monthCalendar } from '../src/lib/calendar'
import { makeDemo } from '../src/lib/demo'
describe('monthly calendar', () => {
  it('uses Monday-first offsets and leap years', () => {
    expect(monthCalendar('2026-12', []).offset).toBe(1)
    expect(monthCalendar('2028-02', []).days).toHaveLength(29)
    expect(monthCalendar('2027-02', []).days).toHaveLength(28)
    expect(monthCalendar('2026-11', []).offset).toBe(6)
  })
  it('sums only the exact date and keeps empty days', () => {
    const row = makeDemo().transactions[0]
    const calendar = monthCalendar('2026-12', [
      { ...row, date: '2026-12-01', type: 'income', amount: 100 },
      { ...row, date: '2026-12-01', type: 'expense', amount: 25.5 },
      { ...row, date: '2026-11-01', amount: 999 },
    ])
    expect(calendar.days[0]).toMatchObject({ income: 100, expense: 25.5, net: 74.5 })
    expect(calendar.days[0].transactions).toHaveLength(2)
    expect(calendar.days[1].transactions).toHaveLength(0)
  })
})
