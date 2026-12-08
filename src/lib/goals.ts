import { cents, today, validDate } from './finance'
import type { SavingsGoal } from '../types'

const DAY = 86400000
export function daysBetween(from: string, to: string) {
  if (!validDate(from) || !validDate(to)) throw new Error('วันที่เป้าหมายไม่ถูกต้อง')
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY)
}
export function afterDays(days: number, from = today()) {
  if (!Number.isInteger(days) || days < 0 || days > 36525 || !validDate(from)) throw new Error('ระยะเวลาเกินช่วงที่รองรับ')
  const date = new Date(Date.parse(`${from}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10)
  if (!validDate(date)) throw new Error('แผนนี้เลยปี 2100 ลองเพิ่มยอดเก็บต่อวัน')
  return date
}
export function goalPlan(goal: Pick<SavingsGoal, 'target_amount' | 'saved_amount' | 'plan_mode' | 'target_date' | 'daily_amount'>, now = today()) {
  const remainingCents = Math.max(0, cents(goal.target_amount) - cents(goal.saved_amount))
  const remaining = remainingCents / 100
  if (!remaining) return { remaining: 0, days: 0, daily: 0, weekly: 0, monthly: 0, finish: now, overdue: false, completed: true }
  const overdue = goal.plan_mode === 'date' && daysBetween(now, goal.target_date) < 0
  let days: number, dailyCents: number, finish: string
  if (goal.plan_mode === 'daily') {
    dailyCents = cents(goal.daily_amount)
    if (dailyCents <= 0) throw new Error('ยอดเก็บต่อวันต้องมากกว่า 0')
    days = Math.ceil(remainingCents / dailyCents)
    finish = afterDays(days, now)
  } else {
    days = Math.max(1, daysBetween(now, goal.target_date))
    dailyCents = Math.ceil(remainingCents / days)
    finish = goal.target_date
  }
  return {
    remaining, days, daily: dailyCents / 100, weekly: dailyCents * 7 / 100,
    monthly: dailyCents * 30 / 100, finish, overdue, completed: false,
  }
}
