import type { Account, Category, Kind, Transaction } from '../types'

export interface EntryMemory {
  type: Kind
  account_id: string
  categories: Partial<Record<Kind, string>>
}
export const entryMemoryKey = (userId: string) => `smart-expense-entry-v1:${userId}`
export function readEntryMemory(userId: string): EntryMemory {
  const fallback: EntryMemory = { type: 'expense', account_id: '', categories: {} }
  try {
    const value = JSON.parse(localStorage.getItem(entryMemoryKey(userId)) ?? 'null')
    if (!value || typeof value !== 'object') return fallback
    return {
      type: value.type === 'income' ? 'income' : 'expense',
      account_id: typeof value.account_id === 'string' ? value.account_id : '',
      categories: {
        income: typeof value.categories?.income === 'string' ? value.categories.income : '',
        expense: typeof value.categories?.expense === 'string' ? value.categories.expense : '',
      },
    }
  } catch { return fallback }
}
export function entryDefaults(userId: string, accounts: Account[], categories: Category[], rows: Transaction[], preferredType?: Kind) {
  const memory = readEntryMemory(userId)
  const latest = [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at))[0]
  const type = preferredType ?? memory.type
  const categoryId = memory.categories[type]
  const latestOfType = [...rows].filter(t => t.type === type).sort((a, b) => b.created_at.localeCompare(a.created_at))[0]
  return {
    type,
    account_id: accounts.find(a => a.id === memory.account_id)?.id ??
      accounts.find(a => a.id === latest?.account_id)?.id ?? accounts[0]?.id ?? '',
    category_id: categories.find(c => c.id === categoryId && c.type === type)?.id ??
      categories.find(c => c.id === latestOfType?.category_id && c.type === type)?.id ??
      categories.find(c => c.type === type)?.id ?? '',
  }
}
export function rememberEntry(userId: string, type: Kind, categoryId: string, accountId: string) {
  const memory = readEntryMemory(userId)
  try {
    localStorage.setItem(entryMemoryKey(userId), JSON.stringify({
      type, account_id: accountId, categories: { ...memory.categories, [type]: categoryId },
    }))
  } catch { /* Saving preferences must never turn a successful financial save into an error. */ }
}
export function keypadValue(current: string, key: string): string {
  if (key === 'backspace') return current.slice(0, -1)
  if (key === 'clear') return ''
  if (key === '.') return current.includes('.') ? current : `${current || '0'}.`
  if (!/^\d$/.test(key)) return current
  if (current.includes('.') && current.split('.')[1].length >= 2) return current
  if (!current.includes('.') && current.replace(/^0+/, '').length >= 9) return current
  return current === '0' ? key : current + key
}
