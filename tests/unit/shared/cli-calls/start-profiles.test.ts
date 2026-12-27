/**
 * Profile beim Start im Terminal (cli-aufrufe/31, Q16): Dialog „Neue Session“ und `agy -i` bieten Profile statt der
 * Wörter der CLIs; die Abbildung mit den gespeicherten Abweichungen setzt den Modus. Ohne Abweichung ergibt jedes
 * Profil Argument für Argument den Aufruf, den das alte Wort ergab.
 */
import { describe, expect, it } from 'vitest'
import { antigravityTerminalCall } from '@src/shared/cli-calls/antigravity'
import { backgroundStartCall } from '@src/shared/cli-calls/claude-runs'
import { composeCall } from '@src/shared/cli-calls/compose'
import { offersStartProfile, profileOfMode, startMode, startProfiles } from '@src/shared/cli-calls/start-profiles'
import type { CallPlan, PathOverrides } from '@src/shared/cli-calls/types'

const args = (plan: CallPlan | { reason: string }) => ('reason' in plan ? plan : plan.args)

describe('Profile des Starts im Terminal', () => {
  it('Claude bietet alle vier Profile, agy drei', () => {
    expect(startProfiles('claude')).toEqual(['read-only', 'approval', 'workspace', 'full'])
    expect(startProfiles('gemini')).toEqual(['read-only', 'workspace', 'full'])
    expect(offersStartProfile('gemini', 'approval')).toBe(false)
    expect(offersStartProfile('claude', 'approval')).toBe(true)
  })

  it('liest alte Wörter nach der Vorgabe der Abbildung; auto und dontAsk von Claude haben kein Profil', () => {
    expect(profileOfMode('claude', 'plan')).toBe('read-only')
    expect(profileOfMode('claude', 'manual')).toBe('approval')
    expect(profileOfMode('claude', 'acceptEdits')).toBe('workspace')
    expect(profileOfMode('claude', 'bypassPermissions')).toBe('full')
    expect(profileOfMode('claude', 'auto')).toBeUndefined()
    expect(profileOfMode('claude', 'dontAsk')).toBeUndefined()
    expect(profileOfMode('claude', 'constructor')).toBeUndefined()
    expect(profileOfMode('gemini', 'plan')).toBe('read-only')
    expect(profileOfMode('gemini', 'accept-edits')).toBe('workspace')
    expect(profileOfMode('gemini', 'auto')).toBe('full')
    expect(profileOfMode('gemini', 7)).toBeUndefined()
  })

  it('der Modus eines Profils folgt der gespeicherten Abweichung', () => {
    const overrides: PathOverrides = { profiles: { workspace: { 'permission-mode': { value: 'auto' } } } }
    expect(startMode('claude', 'workspace', {})).toBe('acceptEdits')
    expect(startMode('claude', 'workspace', overrides)).toBe('auto')
    expect(startMode('claude', 'full', overrides)).toBe('bypassPermissions')
    expect(startMode('gemini', 'full', {})).toBe('auto')
    expect(startMode('claude', undefined, overrides)).toBeUndefined()
  })
})

describe('claude --bg mit Profil (claude.terminal)', () => {
  const call = (profile: 'read-only' | 'approval' | 'workspace' | 'full') => {
    const made = backgroundStartCall({ folder: '', profile, prompt: 'Los' })
    if ('reason' in made) throw new Error(made.reason)
    return { ...made, values: { background: 'present' as const, ...made.values } }
  }

  it.each([
    ['read-only', 'plan'],
    ['approval', 'manual'],
    ['workspace', 'acceptEdits'],
    ['full', 'bypassPermissions']
  ] as const)('ohne Abweichung setzt %s den Modus %s wie das alte Wort', (profile, mode) => {
    expect(args(composeCall('claude.terminal', {}, call(profile)))).toEqual([
      '--bg',
      `--permission-mode=${mode}`,
      '--',
      'Los '
    ])
  })

  it('eine gespeicherte Abweichung des Profils wirkt beim Start', () => {
    const overrides: PathOverrides = { profiles: { approval: { 'permission-mode': { value: 'dontAsk' } } } }
    expect(args(composeCall('claude.terminal', overrides, call('approval')))).toEqual([
      '--bg',
      '--permission-mode=dontAsk',
      '--',
      'Los '
    ])
  })

  it('über Pipes (claude.background) bleibt die Abbildung fest', () => {
    const made = backgroundStartCall({ folder: '', profile: 'workspace' })
    if ('reason' in made) throw new Error(made.reason)
    expect(args(composeCall('claude.background', {}, made))).toEqual(['--bg', '--permission-mode=acceptEdits'])
  })
})

describe('agy -i mit Profil (antigravity.terminal)', () => {
  const plan = (overrides: PathOverrides, profile: 'read-only' | 'workspace' | 'full') =>
    composeCall('antigravity.terminal', overrides, {
      ...antigravityTerminalCall({ model: 'gemini-4-neon-high', profile, effort: 'high' }),
      input: { kind: 'argument', value: 'Los' }
    })

  it.each([
    ['read-only', 'plan'],
    ['workspace', 'accept-edits'],
    ['full', 'auto']
  ] as const)('ohne Abweichung setzt %s den Modus %s wie das alte Wort', (profile, mode) => {
    expect(args(plan({}, profile))).toEqual([
      '--model',
      'gemini-4-neon-high',
      '--mode',
      mode,
      '--effort',
      'high',
      '-i',
      'Los'
    ])
  })

  it('eine gespeicherte Abweichung des Profils wirkt beim Start', () => {
    const overrides: PathOverrides = { profiles: { workspace: { mode: { value: 'plan' } } } }
    expect(args(plan(overrides, 'workspace'))).toContain('plan')
    expect(args(plan(overrides, 'workspace'))).not.toContain('accept-edits')
  })
})
