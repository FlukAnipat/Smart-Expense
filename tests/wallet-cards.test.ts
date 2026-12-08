import { describe, expect, it } from 'vitest'
import { debitCards } from '../src/lib/wallet-cards'
import type { Account, Transaction } from '../src/types'

const accounts: Account[] = [
  { id: 'daily', user_id: 'u', name: 'บัญชีหลัก', initial_balance: 1000, color: '#123456', kind: 'bank', last_four: '1234' },
  { id: 'travel', user_id: 'u', name: 'ค่าเดินทาง', initial_balance: 500, color: '#123456', kind: 'bank', last_four: '5678' },
  { id: 'cash', user_id: 'u', name: 'เงินสด', initial_balance: 100, color: '#123456', kind: 'cash' },
  { id: 'credit', user_id: 'u', name: 'เครดิต', initial_balance: -300, color: '#123456', kind: 'credit' },
]
const row = (account_id: string, type: 'expense' | 'income', amount: number, date: string): Transaction => ({
  id: `${account_id}-${date}`, user_id: 'u', type, amount, account_id, date, note: '', source: 'manual',
  import_key: null, created_at: `${date}T00:00:00Z`, category_id: 'c',
})
describe('debit card account views', () => {
  it('keeps each bank balance separate and excludes credit/cash from debit cards', () => {
    const transactions = [
      row('daily', 'expense', 100, '2026-12-08'), row('travel', 'expense', 35.5, '2026-12-08'),
      row('daily', 'income', 200, '2026-12-08'), row('cash', 'expense', 10, '2026-12-08'),
      row('credit', 'expense', 20, '2026-12-08'), row('daily', 'expense', 50, '2027-01-01'),
    ]
    expect(debitCards(accounts, transactions, '2026-12', '2026-12-08')).toEqual([
      { id: 'daily', name: 'บัญชีหลัก', lastFour: '1234', balance: 1100, income: 200, expense: 100 },
      { id: 'travel', name: 'ค่าเดินทาง', lastFour: '5678', balance: 464.5, income: 0, expense: 35.5 },
    ])
    expect(accounts[0].initial_balance).toBe(1000)
    expect(transactions).toHaveLength(6)
  })
  it('uses the selected month for totals but all past activity for balance', () => {
    const cards = debitCards(accounts, [row('travel', 'expense', 100, '2026-11-01'), row('travel', 'expense', 20, '2026-12-01')], '2026-12', '2026-12-08')
    expect(cards[1]).toMatchObject({ balance: 380, expense: 20 })
  })
  it('supports legacy accounts without a kind without treating cash as debit', () => {
    expect(debitCards(accounts.slice(0, 3).map(({ kind: _, ...a }) => a), [], '2026-12', '2026-12-08').map(c => c.id)).toEqual(['daily', 'travel'])
  })
})
