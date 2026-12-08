import { describe, expect, it } from 'vitest'
import { displayName, loginName, validLoginName } from '../src/lib/login-name'
describe('one display/login name', () => {
  it('uses the signup name without a separate alias', () => {
    expect(loginName(' Fluk ')).toBe('fluk')
    expect(displayName(' My  Travel ')).toBe('My Travel')
    expect(loginName('ฟลุค  ค่าเดินทาง')).toBe('ฟลุค ค่าเดินทาง')
  })
  it('allows short names, Thai names and spaces, but not email-like names or controls', () => {
    for (const name of ['A', 'Fluk', 'ฟลุค', 'My Travel']) expect(validLoginName(name)).toBe(true)
    for (const name of ['', '   ', 'x'.repeat(81), 'x@y.com', 'x\u0000']) expect(validLoginName(name)).toBe(false)
  })
})
