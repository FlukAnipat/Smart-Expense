import { describe, expect, it } from 'vitest'
import { afterDays, daysBetween, goalPlan } from '../src/lib/goals'
describe('savings goal planning', () => {
  const base = { target_amount: 30000, saved_amount: 3000, plan_mode: 'date' as const, target_date: '2027-03-08', daily_amount: 0 }
  it('calculates in satang and rounds up daily targets', () => {
    const plan = goalPlan({ ...base, target_date: '2026-12-11', target_amount: 100, saved_amount: 0 }, '2026-12-08')
    expect(plan.daily).toBe(33.34)
    expect(plan.weekly).toBe(233.38)
    expect(plan.monthly).toBe(1000.2)
  })
  it('calculates a finish date from affordable daily savings', () => {
    const plan = goalPlan({ ...base, plan_mode: 'daily', daily_amount: 100 }, '2026-12-08')
    expect(plan.days).toBe(270)
    expect(plan.finish).toBe(afterDays(270, '2026-12-08'))
  })
  it('handles complete, overdue, same-day, leap-day and impossible plans', () => {
    expect(goalPlan({ ...base, saved_amount: 30000 }, '2026-12-08').completed).toBe(true)
    expect(goalPlan({ ...base, saved_amount: 31000 }, '2026-12-08').remaining).toBe(0)
    expect(goalPlan({ ...base, target_date: '2026-12-01' }, '2026-12-08').overdue).toBe(true)
    expect(goalPlan({ ...base, target_date: '2026-12-08' }, '2026-12-08').days).toBe(1)
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2)
    expect(() => goalPlan({ ...base, plan_mode: 'daily', daily_amount: 0 }, '2026-12-08')).toThrow()
    expect(() => goalPlan({ ...base, plan_mode: 'daily', daily_amount: .01 }, '2026-12-08')).toThrow()
  })
})
