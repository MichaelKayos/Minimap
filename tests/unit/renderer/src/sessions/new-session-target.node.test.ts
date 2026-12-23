import { describe, expect, it } from 'vitest'
import {
  confirmLabelOf,
  startMode,
  targetStatusOf,
  templateIncompatible
} from '@src/renderer/src/sessions/new-session-target'
import type { ProviderTarget } from '@src/shared/sessions/provider-target'
import type { TemplateAgent } from '@src/shared/workflow/template-agent'

const terminal = { instanceId: 'claude', kind: 'terminal' } as ProviderTarget
const native = { instanceId: 'claude', kind: 'native' } as ProviderTarget
const configured = {
  mode: 'configured',
  target: terminal,
  model: 'opus',
  effort: null,
  profile: 'default'
} as TemplateAgent
const asTerminal = { native: false, direct: false, model: 'opus', effort: '' } as const

describe('Dialog „Neue Session“: Ziel und Vorlage', () => {
  it('ohne Vorlage oder Ziel passt alles; ein Ziel, das die Vorlage nicht annimmt, nicht', () => {
    expect(templateIncompatible(undefined, terminal, asTerminal)).toBe(false)
    expect(templateIncompatible(configured, undefined, asTerminal)).toBe(false)
    expect(templateIncompatible(configured, native, asTerminal)).toBe(true)
  })

  it('eine eingestellte Vorlage verlangt im Terminal ihr Modell und ihren Aufwand, direkt geht nicht', () => {
    expect(templateIncompatible(configured, terminal, asTerminal)).toBe(false)
    expect(templateIncompatible(configured, terminal, { ...asTerminal, model: 'sonnet' })).toBe(true)
    expect(templateIncompatible(configured, terminal, { ...asTerminal, effort: 'high' })).toBe(true)
    expect(templateIncompatible(configured, terminal, { ...asTerminal, direct: true })).toBe(true)
  })

  it('eine Vorlage ohne feste Einstellung lässt Modell und Aufwand frei', () => {
    const portable = { mode: 'portable', requires: ['terminal'] } as TemplateAgent
    expect(templateIncompatible(portable, terminal, { ...asTerminal, model: 'sonnet' })).toBe(false)
  })

  it('der Haken bestätigt im Terminal das Terminal, im Chat Schreiben oder nur Lesen', () => {
    const labels = { confirmTerminal: 'T', confirmCoding: 'S', confirmRead: 'L' }
    expect(confirmLabelOf(undefined, true, labels)).toBe('')
    expect(confirmLabelOf(configured, false, labels)).toBe('T')
    expect(confirmLabelOf({ mode: 'portable', requires: ['native', 'approval'] }, true, labels)).toBe('S')
    expect(confirmLabelOf({ mode: 'portable', requires: ['native'] }, true, labels)).toBe('L')
  })

  it('der Zustand unter der Wahl: Studio-Sperre vor Hinweis vor Zustand', () => {
    const texts = { unsupported: 'Studio nicht', alternative: 'oder Chat' }
    expect(targetStatusOf({ studioBlocked: true, startHint: 'abgemeldet', status: 'bereit' }, texts)).toBe(
      'Studio nicht'
    )
    expect(targetStatusOf({ studioBlocked: false, startHint: 'abgemeldet', status: 'bereit' }, texts)).toBe(
      'abgemeldet · oder Chat'
    )
    expect(targetStatusOf({ studioBlocked: false, startHint: undefined, status: 'bereit' }, texts)).toBe('bereit')
  })
})

describe('startMode: wie der Start läuft (infrastructure/27)', () => {
  it('im Chat, direkt in einer Shell oder im Terminal', () => {
    expect(startMode({ native: true, direct: false })).toBe('native')
    expect(startMode({ native: false, direct: true })).toBe('direct')
    expect(startMode({ native: false, direct: false })).toBe('terminal')
  })
})
