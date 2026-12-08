export type Kind = 'income' | 'expense'
export interface Account {
  id: string
  user_id: string
  name: string
  initial_balance: number
  color: string
}
export interface Category {
  id: string
  user_id: string
  name: string
  type: Kind
  color: string
}
export interface Transaction {
  id: string
  user_id: string
  type: Kind
  amount: number
  category_id: string
  account_id: string
  date: string
  note: string
  source: 'manual' | 'text' | 'csv' | 'recurring'
  import_key: string | null
  created_at: string
}
export interface Budget {
  id: string
  user_id: string
  category_id: string
  month: string
  amount: number
}
export interface Recurring {
  id: string
  user_id: string
  type: Kind
  amount: number
  category_id: string
  account_id: string
  note: string
  start_date: string
  next_due: string
  active: boolean
}
export interface ImportLog {
  id: string
  user_id: string
  source: 'text' | 'csv'
  count: number
  created_at: string
}
export interface Data {
  accounts: Account[]
  categories: Category[]
  transactions: Transaction[]
  budgets: Budget[]
  recurring_transactions: Recurring[]
  import_logs: ImportLog[]
}
export type Table = keyof Data
export type Row<T extends Table> = Data[T][number]
export type Draft = Omit<Transaction, 'id' | 'user_id' | 'created_at'>
export const emptyData = (): Data => ({
  accounts: [], categories: [], transactions: [], budgets: [],
  recurring_transactions: [], import_logs: [],
})
