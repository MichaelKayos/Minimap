import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import {
  checkCapability,
  checkInputSchemas,
  checkRef,
  isCheckTool,
  readCheckRef,
  scopeAllows
} from '@src/shared/studio/check-tab'

describe('Prüftab: Umfang, Werkzeuge, Fähigkeit (design-studio/20)', () => {
  it('„Lesen und testen“ schließt „Nur beobachten“ ein, nicht umgekehrt', () => {
    expect(scopeAllows('observe', 'check_snapshot')).toBe(true)
    expect(scopeAllows('observe', 'check_click')).toBe(false)
    expect(scopeAllows('observe', 'check_open')).toBe(false)
    expect(scopeAllows('test', 'check_click')).toBe(true)
    expect(scopeAllows('test', 'check_expect')).toBe(true)
  })

  it('nur die eigenen Werkzeuge gelten als Prüftab-Werkzeug', () => {
    expect(isCheckTool('check_capture')).toBe(true)
    expect(isCheckTool('report_result')).toBe(false)
    expect(isCheckTool('toString')).toBe(false)
  })

  it('Referenz aus Dokumentgeneration und Knoten', () => {
    expect(readCheckRef(checkRef(3, 42))).toEqual({ documentEpoch: 3, node: 42 })
    expect(readCheckRef('3:x')).toBeUndefined()
  })

  it('Route nur mit einem Schrägstrich vorn, nie eine fremde Herkunft', () => {
    expect(v.is(checkInputSchemas.check_open, { route: '/kunden?x=1' })).toBe(true)
    expect(v.is(checkInputSchemas.check_open, { route: '//evil.test/' })).toBe(false)
    expect(v.is(checkInputSchemas.check_open, { route: 'https://evil.test/' })).toBe(false)
  })

  it('Fähigkeit je Anbieter: Terminal nur vom Studio gestartet, die übrigen aus mit Grund', () => {
    expect(checkCapability('claude-terminal', { kind: 'tool' })).toEqual({ on: true })
    expect(checkCapability('claude-terminal', { kind: 'file', reason: 'not-studio-started' })).toEqual({
      on: false,
      reason: 'not-studio-started'
    })
    expect(checkCapability('claude-terminal', { kind: 'file', reason: 'unavailable' })).toEqual({
      on: false,
      reason: 'unavailable'
    })
    expect(checkCapability('claude-terminal', undefined)).toEqual({ on: false, reason: 'not-studio-started' })
    expect(checkCapability('claude-native', { kind: 'tool' })).toEqual({ on: false, reason: 'provider-pending' })
    expect(checkCapability('codex', { kind: 'tool' })).toEqual({ on: false, reason: 'provider-pending' })
    expect(checkCapability('antigravity', { kind: 'tool' })).toEqual({ on: false, reason: 'no-mcp' })
  })
})
