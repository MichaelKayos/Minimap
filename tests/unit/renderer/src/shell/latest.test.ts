import { describe, expect, it } from 'vitest'
import { latest } from '../../../../../src/renderer/src/shell/latest'

describe('latest', () => {
  it('der erste Auftrag ist der letzte, solange keiner folgt', () => {
    const next = latest()
    expect(next()()).toBe(true)
  })

  it('ein späterer Auftrag macht den früheren ungültig, der späte bleibt es', () => {
    const next = latest()
    const first = next()
    const second = next()
    expect(first()).toBe(false)
    expect(second()).toBe(true)
  })

  it('ein Aufruf ohne gelesene Prüfung macht laufende Aufträge ungültig', () => {
    const next = latest()
    const running = next()
    next()
    expect(running()).toBe(false)
  })

  it('getrennte Zähler stören einander nicht', () => {
    const one = latest()
    const other = latest()
    const first = one()
    other()
    expect(first()).toBe(true)
  })
})
