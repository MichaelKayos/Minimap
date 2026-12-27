/**
 * Q44: Der Dialogstart folgt dem Terminalprofil. Jeder Start aus „Neue Session“ nimmt den Teil der Berechtigung aus
 * dem gewählten Profil mit den Abweichungen von `claude.terminal`, auch über Pipes (`claude.background`). Auf
 * `claude.background` selbst bleibt der Modus fest (Q28): eine eigene Abweichung dort ist weiter `flag-locked`.
 */
import { describe, expect, it } from 'vitest'
import { backgroundStartCall } from '@src/shared/cli-calls/claude-runs'
import { cliCallPath } from '@src/shared/cli-calls/catalog'
import { composeCall } from '@src/shared/cli-calls/compose'
import { effectiveProfile, profileEntryProblem, withProfileSource } from '@src/shared/cli-calls/profile-overrides'
import { previewProfiles } from '@src/shared/cli-calls/profile-preview'
import type { CallPlan, CallValue, PathOverrides } from '@src/shared/cli-calls/types'

const text = (value: string): CallValue => ({ value })
const args = (plan: CallPlan | { reason: string }) => {
  if ('reason' in plan) throw new Error(plan.reason)
  return plan.args
}
const start = () => {
  const call = backgroundStartCall({ folder: '', prompt: 'los', profile: 'workspace' })
  if ('reason' in call) throw new Error(call.reason)
  return call
}

describe('Dialogstart über Pipes mit dem Terminalprofil (Q44)', () => {
  const terminal: PathOverrides = { profiles: { workspace: { 'permission-mode': text('dontAsk') } } }
  const stored: Record<string, PathOverrides> = {
    'claude.terminal': terminal,
    'claude.background': { extra: ['--verbose'] }
  }
  const of = (path: string): PathOverrides => stored[path] ?? {}

  it('claude.background nimmt seine Profilwerte aus claude.terminal', () => {
    expect(cliCallPath('claude.background')?.profilesFrom).toBe('claude.terminal')
  })

  it('die Abweichungen der Profile kommen vom Terminal, die übrigen bleiben die des Wegs', () => {
    expect(withProfileSource('claude.background', of)).toEqual({ extra: ['--verbose'], ...terminal })
    expect(withProfileSource('claude.terminal', of)).toBe(terminal)
  })

  it('der Start über Pipes trägt den Modus der Abweichung des Terminals', () => {
    const overrides = withProfileSource('claude.background', of)
    expect(args(composeCall('claude.background', overrides, start()))).toContain('--permission-mode=dontAsk')
  })

  it('ohne Abweichung bleibt der Start über Pipes wie vorher', () => {
    expect(args(composeCall('claude.background', {}, start()))).toContain('--permission-mode=acceptEdits')
  })

  it('die wirksame Abbildung von claude.background ist die des Terminals', () => {
    expect(effectiveProfile('claude.background', { id: 'workspace' }, terminal)).toEqual({
      'permission-mode': text('dontAsk')
    })
  })

  it('eine eigene Abweichung auf claude.background bleibt flag-locked (Q28)', () => {
    expect(profileEntryProblem('claude.background', 'workspace', 'permission-mode', text('auto'))).toBe('flag-locked')
  })

  it('die Vorschau von claude.background zeigt die Werte des Terminals, gesperrt und mit Herkunft', () => {
    const workspace = previewProfiles('claude.background', terminal).find((item) => item.profile === 'workspace')
    expect(workspace).toMatchObject({ locked: true, from: 'claude.terminal' })
    expect(workspace?.rows[0]).toMatchObject({ state: 'locked', value: text('dontAsk') })
    expect(previewProfiles('claude.terminal', terminal).every((item) => item.from === undefined)).toBe(true)
  })
})
