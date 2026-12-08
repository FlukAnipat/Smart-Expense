import type { Account, Transaction } from '../types'
import { balance, total } from './finance'

export interface DebitCardView {
  id: string
  name: string
  lastFour: string
  balance: number
  income: number
  expense: number
}

// A debit card represents an existing bank account, not another balance to sum.
// Cash and credit accounts remain included in the overview but are not debit cards.
export function debitCards(accounts: Account[], transactions: Transaction[], month: string, asOf: string): DebitCardView[] {
  return accounts.filter(a => a.kind === 'bank' || (!a.kind && a.name !== 'เงินสด')).map(a => {
    const rows = transactions.filter(t => t.account_id === a.id)
    const monthly = rows.filter(t => t.date.startsWith(month))
    return {
      id: a.id, name: a.name, lastFour: a.last_four ?? '',
      balance: balance(a, rows.filter(t => t.date <= asOf)),
      income: total(monthly, 'income'), expense: total(monthly, 'expense'),
    }
  })
}
