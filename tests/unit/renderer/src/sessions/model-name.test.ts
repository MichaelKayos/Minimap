import { describe, expect, it } from 'vitest'
import { shortModel } from '../../../../../src/renderer/src/sessions/model-name'

describe('Model-Name auf der Kachel', () => {
  it('lässt „claude-“ weg', () => {
    expect(shortModel('claude-sonnet-5-5')).toBe('sonnet-5-5')
  })

  it('lässt ein Datum am Ende weg', () => {
    expect(shortModel('claude-haiku-4-5-20251001')).toBe('haiku-4-5')
  })

  it('lässt unbekannte Namen, wie sie sind, und nimmt nur ein Datum mit acht Ziffern', () => {
    expect(shortModel('mein-model')).toBe('mein-model')
    expect(shortModel('claude-opus-4-1-2025')).toBe('opus-4-1-2025')
  })

  it('ohne Model bleibt es leer', () => {
    expect(shortModel(undefined)).toBeUndefined()
    expect(shortModel('')).toBe('')
  })
})
