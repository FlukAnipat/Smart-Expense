import { currentMonth, today } from './finance'
import type { Data, Kind } from '../types'
export const DEMO_USER = 'local-demo'
export function makeDemo(): Data {
  const user_id = DEMO_USER
  const categories = [
    ['food', 'อาหารและเครื่องดื่ม', 'expense', '#edaa69'],
    ['travel', 'การเดินทาง', 'expense', '#729fdb'],
    ['shopping', 'ช้อปปิ้ง', 'expense', '#ba92cc'],
    ['bills', 'บิลและที่พัก', 'expense', '#e18791'],
    ['health', 'สุขภาพ', 'expense', '#60b2a1'],
    ['other', 'รายจ่ายอื่น ๆ', 'expense', '#a4abb7'],
    ['salary', 'เงินเดือน', 'income', '#2e9977'],
    ['freelance', 'งานเสริม', 'income', '#6e93c1'],
    ['income-other', 'รายรับอื่น ๆ', 'income', '#b3a261'],
  ].map(([id, name, type, color]) => ({
    id, name, type: type as Kind, color, user_id,
    icon: ({ food: 'utensils', travel: 'bus', shopping: 'shopping-bag', bills: 'house', health: 'heart-pulse', salary: 'banknote', freelance: 'briefcase' } as Record<string, string>)[id] ?? 'more-horizontal',
  }))
  const accounts = [
    { id: 'bank', name: 'บัญชีธนาคาร', initial_balance: 12500, color: '#176b52', user_id, kind: 'bank' as const, last_four: '' },
    { id: 'cash', name: 'เงินสด', initial_balance: 2000, color: '#d79950', user_id, kind: 'cash' as const, last_four: '' },
  ]
  const month = currentMonth()
  const day = Number(today().slice(8))
  const rows: [Kind, number, string, string, string, number][] = [
    ['income', 32000, 'salary', 'bank', 'เงินเดือนเดือนนี้', 1],
    ['expense', 6500, 'bills', 'bank', 'ค่าเช่าห้อง', 1],
    ['expense', 890, 'shopping', 'bank', 'ของใช้ประจำเดือน', Math.min(day, 2)],
    ['expense', 75, 'food', 'cash', 'กาแฟแก้วโปรด', day],
    ['expense', 120, 'food', 'cash', 'มื้อกลางวัน', day],
    ['expense', 62, 'travel', 'bank', 'รถไฟฟ้าไปทำงาน', day],
    ['income', 2500, 'freelance', 'bank', 'งานออกแบบ', Math.min(day, 5)],
    ['expense', 350, 'health', 'bank', 'วิตามิน', Math.min(day, 4)],
    ['expense', 249, 'food', 'bank', 'มื้อเย็นกับเพื่อน', Math.min(day, 3)],
    ['expense', 299, 'bills', 'bank', 'ค่าสมาชิกเพลง', Math.min(day, 6)],
  ]
  return {
    accounts, categories,
    transactions: rows.map(([type, amount, category_id, account_id, note, d]) => ({
      id: crypto.randomUUID(), user_id, type, amount, category_id, account_id, note,
      date: `${month}-${String(d).padStart(2, '0')}`, source: 'manual', import_key: null, created_at: new Date().toISOString(),
    })),
    budgets: [
      { id: crypto.randomUUID(), user_id, category_id: 'food', month: `${month}-01`, amount: 6000 },
      { id: crypto.randomUUID(), user_id, category_id: 'shopping', month: `${month}-01`, amount: 3000 },
      { id: crypto.randomUUID(), user_id, category_id: 'travel', month: `${month}-01`, amount: 2000 },
    ],
    recurring_transactions: [], import_logs: [], savings_goals: [],
  }
}
