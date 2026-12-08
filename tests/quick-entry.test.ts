import { afterEach, describe, expect, it, vi } from 'vitest'
import { entryDefaults, entryMemoryKey, keypadValue, readEntryMemory, rememberEntry } from '../src/lib/quick-entry'
import { makeDemo } from '../src/lib/demo'

describe('money keypad', () => {
  it('supports decimals, backspace, zero normalization and satang precision', () => {
    let value = ''
    for (const key of ['1', '8', '5', '.', '2', '5', '9']) value = keypadValue(value, key)
    expect(value).toBe('185.25')
    expect(keypadValue(value, '.')).toBe('185.25')
    expect(keypadValue(value, 'backspace')).toBe('185.2')
    expect(keypadValue('0', '5')).toBe('5')
    expect(keypadValue('', '.')).toBe('0.')
    expect(keypadValue('1', 'clear')).toBe('')
    expect(keypadValue('999999999', '9')).toBe('999999999')
  })
})
describe('last-used defaults', () => {
  afterEach(() => vi.unstubAllGlobals())
  function mockStorage() {
    const values = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    })
    return values
  }
  it('remembers categories per type, account and user separately', () => {
    mockStorage()
    rememberEntry('alice', 'expense', 'food', 'cash')
    rememberEntry('alice', 'income', 'salary', 'bank')
    const memory = readEntryMemory('alice')
    expect(memory.categories).toEqual({ expense: 'food', income: 'salary' })
    expect(memory.account_id).toBe('bank')
    expect(readEntryMemory('bob').account_id).toBe('')
  })
  it('rejects stale IDs and category type mismatches', () => {
    const storage = mockStorage(), d = makeDemo()
    storage.set(entryMemoryKey('alice'), JSON.stringify({ type: 'expense', account_id: 'deleted', categories: { expense: 'salary' } }))
    const defaults = entryDefaults('alice', d.accounts, d.categories, d.transactions)
    expect(d.accounts.some(a => a.id === defaults.account_id)).toBe(true)
    expect(d.categories.find(c => c.id === defaults.category_id)?.type).toBe('expense')
  })
  it('does not fail a financial save when preferences cannot be stored', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => { throw new Error('Blocked') },
      setItem: () => { throw new Error('Quota') },
    })
    expect(() => rememberEntry('alice', 'expense', 'food', 'cash')).not.toThrow()
    expect(readEntryMemory('alice').type).toBe('expense')
  })
})
