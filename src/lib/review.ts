import type { Transaction } from '../types'
export const pendingReview = (rows: Transaction[]) => rows.filter(t => t.needs_review === true)
  .sort((a,b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at))
