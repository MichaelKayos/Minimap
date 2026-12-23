/**
 * Q45: Der Autopilot startet mit einem Profil statt mit einem Wort der CLI. Sein Weg `claude.autopilot` hat eine
 * eigene Abbildung: `read-only` → `plan`, `approval` → `manual`, `workspace` → `auto`; Vorgabe `workspace`, damit der
 * Aufruf ab Werk wie vorher `--permission-mode auto` trägt. `full` bietet er nicht an (always-on-agents Q15: nie
 * „Alles erlauben“). Gespeicherte Wörter lesen sich als Profil.
 */
import { describe, expect, it } from 'vitest'
import {
  AUTOPILOT_PATH,
  DEFAULT_AUTOPILOT_PROFILE,
  autopilotProfile,
  autopilotProfileOfMode,
  autopilotProfiles,
  unattendedMode
} from '@src/shared/autopilot/autopilot-profile'
import { backgroundStartCall } from '@src/shared/cli-calls/claude-runs'
import { composeCall } from '@src/shared/cli-calls/compose'
import { effectiveProfile, profileEntryProblem } from '@src/shared/cli-calls/profile-overrides'
import { permissionModes } from '@src/shared/new-session'

const modeOf = (profile: string, overrides = {}) => {
  const value = effectiveProfile(AUTOPILOT_PATH, { id: profile as never }, overrides)?.['permission-mode']
  return typeof value === 'object' ? value.value : value
}

describe('Abbildung des Autopiloten (Q45)', () => {
  it('bietet nur-lesen, mit Freigabe und Arbeitsordner, nie full', () => {
    expect(autopilotProfiles).toEqual(['read-only', 'approval', 'workspace'])
  })

  it('die Vorgabe workspace setzt auto wie vorher', () => {
    expect(DEFAULT_AUTOPILOT_PROFILE).toBe('workspace')
    expect(modeOf('read-only')).toBe('plan')
    expect(modeOf('approval')).toBe('manual')
    expect(modeOf('workspace')).toBe('auto')
    const call = backgroundStartCall({ folder: '', prompt: 'los', profile: DEFAULT_AUTOPILOT_PROFILE })
    if ('reason' in call) throw new Error(call.reason)
    const plan = composeCall(AUTOPILOT_PATH, {}, call)
    expect('args' in plan && plan.args).toEqual(['--bg', '--permission-mode=auto', '--', 'los '])
  })

  it('die Abbildung ist einstellbar, read-only nicht', () => {
    const dontAsk = { value: 'dontAsk' }
    expect(profileEntryProblem(AUTOPILOT_PATH, 'workspace', 'permission-mode', dontAsk)).toBeUndefined()
    expect(profileEntryProblem(AUTOPILOT_PATH, 'read-only', 'permission-mode', dontAsk)).toBe('flag-locked')
    expect(modeOf('workspace', { profiles: { workspace: { 'permission-mode': dontAsk } } })).toBe('dontAsk')
  })

  it('ohne Wahl oder mit full nimmt er die Vorgabe', () => {
    expect(autopilotProfile(undefined)).toBe('workspace')
    expect(autopilotProfile('full')).toBe('workspace')
    expect(autopilotProfile('approval')).toBe('approval')
  })
})

describe('Gespeicherte Wörter als Profil lesen (Q45)', () => {
  const expected: Record<(typeof permissionModes)[number], string | undefined> = {
    plan: 'read-only',
    manual: 'approval',
    auto: 'workspace',
    // Ohne eigene Zeile: „Änderungen annehmen“ wird Arbeitsordner (auto, lockert; docs/breaking-changes.md),
    // „Nicht fragen“ wird nur lesen (plan, strenger).
    acceptEdits: 'workspace',
    dontAsk: 'read-only',
    bypassPermissions: undefined
  }
  it.each(permissionModes)('%s', (mode) => {
    expect(autopilotProfileOfMode(mode)).toBe(expected[mode])
  })

  it('Fremdes bleibt ohne Profil', () => {
    expect(autopilotProfileOfMode('full')).toBeUndefined()
    expect(autopilotProfileOfMode(3)).toBeUndefined()
  })
})

describe('Modus des Starts ohne Klick (always-on-agents Q15)', () => {
  it('blendet Claude auto aus, nimmt er acceptEdits', () => {
    expect(unattendedMode('auto', true)).toBe('acceptEdits')
    expect(unattendedMode('auto', false)).toBeUndefined()
    expect(unattendedMode('plan', true)).toBeUndefined()
  })

  it('bypassPermissions nie, auch nicht aus einer Abweichung', () => {
    expect(unattendedMode('bypassPermissions', false)).toBe('auto')
    expect(unattendedMode('bypassPermissions', true)).toBe('acceptEdits')
  })
})
