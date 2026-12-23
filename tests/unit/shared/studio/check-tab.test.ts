import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import {
  CHECK_TOOL_NAMES,
  checkCapability,
  checkInputSchemas,
  checkRef,
  checkToolList,
  isCheckTool,
  readCheckRef,
  scopeAllows
} from '@src/shared/studio/check-tab'
import { isDevTool } from '@src/shared/studio/dev-browser'

/** Die Eingaben aus 62 mit ihren dokumentierten Grenzen (Werkzeugmatrix in dev-browser.md). */
const LIMITS: { tool: 'check_fill' | 'check_select' | 'check_scroll' | 'dev_resize'; input: object; ok: boolean }[] = [
  { tool: 'check_fill', input: { ref: '1:2', text: '' }, ok: true },
  { tool: 'check_fill', input: { ref: '1:2', text: 'x'.repeat(2000) }, ok: true },
  { tool: 'check_fill', input: { ref: '1:2', text: 'x'.repeat(2001) }, ok: false },
  { tool: 'check_fill', input: { ref: '1:2' }, ok: false },
  { tool: 'check_fill', input: { ref: 'input[name=q]', text: 'a' }, ok: false },
  { tool: 'check_fill', input: { ref: '1:2', text: 'a', selector: '#q' }, ok: false },
  { tool: 'check_select', input: { ref: '1:3', label: 'B' }, ok: true },
  { tool: 'check_select', input: { ref: '1:3', label: 'x'.repeat(200) }, ok: true },
  { tool: 'check_select', input: { ref: '1:3', label: 'x'.repeat(201) }, ok: false },
  { tool: 'check_select', input: { ref: '1:3', label: '' }, ok: false },
  { tool: 'check_select', input: { ref: '1:3', label: 'B', value: 'b' }, ok: false },
  { tool: 'check_scroll', input: { ref: '1:1', pixels: -2000 }, ok: true },
  { tool: 'check_scroll', input: { ref: '1:1', pixels: 2000 }, ok: true },
  { tool: 'check_scroll', input: { ref: '1:1', pixels: 2001 }, ok: false },
  { tool: 'check_scroll', input: { ref: '1:1', pixels: -2001 }, ok: false },
  { tool: 'check_scroll', input: { ref: '1:1', pixels: 10.5 }, ok: false },
  { tool: 'check_scroll', input: { ref: '1:1', pixels: '100' }, ok: false },
  { tool: 'dev_resize', input: { width: 320 }, ok: true },
  { tool: 'dev_resize', input: { width: 1920 }, ok: true },
  { tool: 'dev_resize', input: { width: 319 }, ok: false },
  { tool: 'dev_resize', input: { width: 1921 }, ok: false },
  { tool: 'dev_resize', input: { width: 400.5 }, ok: false },
  { tool: 'dev_resize', input: { width: 400, height: 800 }, ok: false },
  { tool: 'dev_resize', input: { width: 400, tabId: 'u1' }, ok: false },
  // Keine echte Entscheidung: Eine Interaktion oder Antwort lässt sich nicht ansprechen.
  { tool: 'check_select', input: { ref: '1:4', label: 'Ja', interactionId: 'q-1' }, ok: false },
  { tool: 'check_fill', input: { ref: '1:2', text: 'Ja', answer: true }, ok: false }
]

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

  it('Textfeld, Auswahl, Scrollen und Breite brauchen „Lesen und testen“ (agent-driven-interactions/62)', () => {
    for (const tool of ['check_fill', 'check_select', 'check_scroll', 'dev_resize'] as const) {
      expect(isCheckTool(tool)).toBe(true)
      expect(scopeAllows('observe', tool)).toBe(false)
      expect(scopeAllows('test', tool)).toBe(true)
    }
    // dev_resize geht über die Freigabe, nicht über den Weg des Dev-Browsers ohne Freigabe.
    expect(isDevTool('dev_resize')).toBe(false)
    expect(checkToolList.map(({ name }) => name)).toEqual(CHECK_TOOL_NAMES)
  })

  it.each(LIMITS)('Eingabegrenze $tool $input → $ok', ({ tool, input, ok }) => {
    expect(v.is(checkInputSchemas[tool], input)).toBe(ok)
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
