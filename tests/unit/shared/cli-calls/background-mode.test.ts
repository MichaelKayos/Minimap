/**
 * Der Modus auf dem Weg `claude --bg` ist fest (cli-aufrufe/29, Nachtrag Q28): Das Profil legt `--permission-mode`
 * fest, eine Abweichung davon ist `flag-locked`, beim Speichern wie beim Lesen, und die Vorschau zeigt sie gesperrt.
 * Die Werte des Profils kommen seit Q44 aus `claude.terminal` mit dessen Abweichungen.
 * Auf den anderen Wegen bleibt der Modus einstellbar.
 */
import { describe, expect, it } from 'vitest'
import { backgroundStartCall } from '@src/shared/cli-calls/claude-runs'
import { composeCall, entryProblem } from '@src/shared/cli-calls/compose'
import { profileEntryProblem } from '@src/shared/cli-calls/profile-overrides'
import { previewProfiles } from '@src/shared/cli-calls/profile-preview'
import { readCliCallPaths } from '@src/shared/cli-calls/stored'
import type { CallPlan, CallValue, ProfileId } from '@src/shared/cli-calls/types'

const text = (value: string): CallValue => ({ value })
const settable = ['approval', 'workspace', 'full'] as const

describe('Modus auf --bg (Q28)', () => {
  it.each(settable)('eine Abweichung des Modus in %s ergibt flag-locked', (profile) => {
    expect(profileEntryProblem('claude.background', profile, 'permission-mode', text('auto'))).toBe('flag-locked')
  })

  it('auch als Abweichung des Eintrags selbst nicht einstellbar', () => {
    expect(entryProblem('claude.background', 'permission-mode', text('dontAsk'))).toBe('flag-locked')
  })

  it('auf den anderen Wegen bleibt der Modus einstellbar', () => {
    expect(profileEntryProblem('claude.terminal', 'approval', 'permission-mode', text('auto'))).toBeUndefined()
    expect(profileEntryProblem('claude.turn', 'full', 'permission-mode', text('acceptEdits'))).toBeUndefined()
    expect(profileEntryProblem('claude.chat', 'workspace', 'permission-mode', text('dontAsk'))).toBeUndefined()
  })

  // Seit Q44 zeigt --bg die Werte des Terminalprofils, gesperrt (siehe dialog-start-profile.test.ts).
  it('die Vorschau zeigt den Modus auf --bg gesperrt mit dem Wert des Terminals, im Terminal geändert', () => {
    const overrides = { profiles: { workspace: { 'permission-mode': text('auto') } } }
    const rowOf = (path: string, profile: ProfileId) =>
      previewProfiles(path, overrides)
        .find((item) => item.profile === profile)!
        .rows.find((row) => row.entry === 'permission-mode')
    for (const profile of settable) expect(rowOf('claude.background', profile)).toMatchObject({ state: 'locked' })
    expect(rowOf('claude.background', 'workspace')).toMatchObject({ value: { value: 'auto' } })
    expect(previewProfiles('claude.background', overrides).every((item) => item.locked)).toBe(true)
    expect(rowOf('claude.terminal', 'workspace')).toMatchObject({ state: 'changed', value: { value: 'auto' } })
  })
})

const args = (plan: CallPlan | { reason: string }) => {
  if ('reason' in plan) throw new Error(plan.reason)
  return plan.args
}

describe('gespeicherte Abweichung des Modus auf --bg (Q28)', () => {
  const file = {
    paths: { 'claude.background': { profiles: { full: { 'permission-mode': { value: 'dontAsk' } } } } }
  }

  it('fällt beim Lesen weg und steht als flag-locked im Protokoll', () => {
    const { paths, invalid } = readCliCallPaths(file)
    expect(paths).toEqual({})
    expect(invalid).toEqual([
      {
        path: 'claude.background',
        part: 'profiles',
        profile: 'full',
        entry: 'permission-mode',
        reason: 'flag-locked'
      }
    ])
  })

  it('eine gespeicherte Abweichung des Eintrags fällt beim Lesen ebenso weg', () => {
    const entries = { paths: { 'claude.background': { entries: { 'permission-mode': { value: 'dontAsk' } } } } }
    const { paths, invalid } = readCliCallPaths(entries)
    expect(paths).toEqual({})
    expect(invalid).toMatchObject([
      { path: 'claude.background', part: 'entries', entry: 'permission-mode', reason: 'flag-locked' }
    ])
  })

  it('lässt den Modus im zusammengesetzten Start mit --bg unverändert', () => {
    const start = backgroundStartCall({ folder: '', prompt: 'los' })
    if ('reason' in start) throw new Error(start.reason)
    const perCall = { ...start, profile: { id: 'full' as const } }
    const stored = readCliCallPaths(file).paths['claude.background'] ?? {}
    const plain = args(composeCall('claude.background', {}, perCall))
    expect(args(composeCall('claude.background', stored, perCall))).toEqual(plain)
    expect(plain).toContain('--permission-mode=bypassPermissions')
  })
})
