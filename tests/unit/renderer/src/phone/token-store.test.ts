import { afterEach, expect, it, vi } from 'vitest'
import { storedToken, storeToken } from '@src/renderer/src/phone/token-store'

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

it('merkt den Zugang unter dem Schlüssel, den gekoppelte Handys schon haben', () => {
  localStorage.setItem('minimap-abc', 'alt')
  expect(storedToken('abc')).toBe('alt')
  expect(storeToken('abc', 'neu')).toBe(true)
  expect(localStorage.getItem('minimap-abc')).toBe('neu')
  expect(storedToken('anders')).toBe('')
})

it('kommt ohne Speicher aus und sagt, dass der Zugang nicht bleibt', () => {
  vi.stubGlobal('localStorage', {
    getItem() {
      throw new Error('gesperrt')
    },
    setItem() {
      throw new Error('gesperrt')
    }
  })
  expect(storedToken('abc')).toBe('')
  expect(storeToken('abc', 'neu')).toBe(false)
})
