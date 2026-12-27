import { describe, expect, it } from 'vitest'
import { contextLine } from '@src/renderer/src/sessions/overview-rows'

describe('Kontext einer Zeile in „Alle Sessions“', () => {
  it('nennt Worktree und Model mit Punkt dazwischen', () => {
    expect(contextLine('feature-a', 'opus-4')).toBe('feature-a · opus-4')
  })
  it('lässt weg, was fehlt', () => {
    expect(contextLine('', 'opus-4')).toBe('opus-4')
    expect(contextLine('feature-a', undefined)).toBe('feature-a')
    expect(contextLine('', undefined)).toBe('')
  })
})
