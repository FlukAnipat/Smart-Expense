import type { Transaction } from '../types'
import { sum, total } from './finance'

export function monthCalendar(month: string, rows: Transaction[]) {
  const [year, number] = month.split('-').map(Number)
  const length = new Date(year, number, 0).getDate()
  const offset = (new Date(year, number - 1, 1).getDay() + 6) % 7
  const days = Array.from({ length }, (_, index) => {
    const date = `${month}-${String(index + 1).padStart(2, '0')}`
    const transactions = rows.filter(t => t.date === date)
    const income = total(transactions, 'income'), expense = total(transactions, 'expense')
    return { date, day: index + 1, income, expense, net: sum([income, -expense]), transactions }
  })
  return { offset, days }
}
