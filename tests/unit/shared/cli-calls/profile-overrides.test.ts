/**
 * Abweichungen der Profilabbildung (cli-aufrufe/29, Q16): einstellbar nur, was ein Profil außer `read-only` setzt und
 * das Protokoll nicht prüft; wirksam in der Zusammensetzung nach den Abweichungen der Einträge und vor den Werten je
 * Aufruf. Eine Abweichung, die lockert, nennt ihre Folge.
 */
import { describe, expect, it } from 'vitest'
import { composeCall } from '@src/shared/cli-calls/compose'
import { profileLoosening } from '@src/shared/cli-calls/profile-loosening'
import { effectiveProfile, OLLAMA_TABLE, profileEntryProblem } from '@src/shared/cli-calls/profile-overrides'
import type { CallPlan, CallValue, PathOverrides, ProfileId } from '@src/shared/cli-calls/types'

const text = (value: string): CallValue => ({ value })
const json = (value: unknown): CallValue => ({ value: JSON.stringify(value) })

describe('read-only ist nicht einstellbar (Q16)', () => {
  it.each([
    ['Schreibwerkzeug in --tools', 'claude.chat', 'tools', text('Read,Glob,Grep,AskUserQuestion,Edit,Write,Bash')],
    ['allow ohne eigene Zeile', 'claude.chat', 'permissions-allow', json(['Bash'])],
    ['anderer Modus als default', 'claude.chat', 'permission-mode', text('acceptEdits')],
    ['gesperrte Werkzeuge entfernt', 'claude.chat', 'disallowed-tools', 'absent'],
    ['anderer Modus als plan im Turn', 'claude.turn', 'permission-mode', text('dontAsk')],
    ['Ordnergrenze im Turn', 'claude.turn', 'permissions', json({})],
    ['anderer Modus als plan in --bg', 'claude.background', 'permission-mode', text('bypassPermissions')],
    ['anderer Modus als plan bei agy', 'antigravity.turn', 'mode', text('auto')],
    ['Sandbox von Codex', 'codex.chat', 'turn-sandbox-policy', json({ type: 'dangerFullAccess' })],
    ['dieselbe Vorgabe', 'claude.chat', 'permission-mode', text('default')]
  ] as const)('%s ergibt flag-locked', (_case, path, entry, value) => {
    expect(profileEntryProblem(path, 'read-only', entry, value)).toBe('flag-locked')
  })
})

describe('was das Protokoll prüft, bleibt fest', () => {
  it('Codex-RPC in jedem Profil', () => {
    for (const profile of ['approval', 'workspace', 'full'] as const) {
      expect(profileEntryProblem('codex.chat', profile, 'turn-approval-policy', json('never'))).toBe('flag-locked')
      expect(profileEntryProblem('codex.chat', profile, 'turn-sandbox-policy', json({}))).toBe('flag-locked')
    }
  })

  it('das Werkzeugangebot von Ollama ist nur lesend', () => {
    expect(profileEntryProblem(OLLAMA_TABLE, 'approval', 'tools', { value: ['none'] })).toBe('flag-locked')
    expect(profileEntryProblem(OLLAMA_TABLE, 'read-only', 'tools', { value: ['none', 'required'] })).toBe('flag-locked')
  })
})

describe('Prüfung einer Abweichung', () => {
  it('nimmt einen Wert, den das Profil setzt, in der Form seiner Vorgabe', () => {
    expect(profileEntryProblem('claude.chat', 'workspace', 'permission-mode', text('dontAsk'))).toBeUndefined()
    expect(profileEntryProblem('claude.chat', 'approval', 'permissions-ask', json(['Edit']))).toBeUndefined()
    expect(profileEntryProblem('claude.chat', 'full', 'allow-dangerously-skip-permissions', 'absent')).toBeUndefined()
    expect(profileEntryProblem('claude.terminal', 'approval', 'permission-mode', text('auto'))).toBeUndefined()
    expect(profileEntryProblem('antigravity.terminal', 'workspace', 'mode', text('plan'))).toBeUndefined()
    expect(profileEntryProblem('claude.turn', 'full', 'permissions', json({ allow: ['Bash(git:*)'] }))).toBeUndefined()
  })

  it('weist falsche Formen ab: Liste statt Text, kein JSON in --settings, NUL, Schalter statt Wert', () => {
    expect(profileEntryProblem('claude.chat', 'workspace', 'disallowed-tools', { value: ['Bash'] })).toBe(
      'value-invalid'
    )
    expect(profileEntryProblem('claude.chat', 'workspace', 'permissions-allow', text('Edit'))).toBe('value-invalid')
    expect(profileEntryProblem('claude.chat', 'workspace', 'permission-mode', text('a\0b'))).toBe('value-invalid')
    expect(profileEntryProblem('claude.chat', 'workspace', 'permission-mode', 'present')).toBe('value-invalid')
    expect(profileEntryProblem('claude.turn', 'full', 'permissions', text('{'))).toBe('value-invalid')
  })

  it('kennt keinen Eintrag ohne Zeile im Profil, kein Profil, das der Weg nicht anbietet, und keinen fremden Weg', () => {
    expect(profileEntryProblem('claude.chat', 'workspace', 'model', text('opus'))).toBe('unknown')
    expect(profileEntryProblem('claude.chat', 'full', 'disallowed-tools', text('Bash'))).toBe('unknown')
    expect(profileEntryProblem('claude.turn', 'approval', 'permission-mode', text('default'))).toBe('unknown')
    expect(profileEntryProblem('claude.sealed-review', 'workspace', 'tools', text('Read'))).toBe('unknown')
    expect(profileEntryProblem('claude.unbekannt', 'workspace', 'tools', text('Read'))).toBe('unknown')
  })
})

const args = (plan: CallPlan | { reason: string }) => {
  if ('reason' in plan) throw new Error(plan.reason)
  return plan.args
}
const flag = (list: readonly string[], name: string) => list[list.indexOf(name) + 1]
const chat = (profile: ProfileId, overrides: PathOverrides, shell?: boolean) =>
  composeCall('claude.chat', overrides, {
    values: {},
    profile: { id: profile, shell },
    input: { kind: 'stream-json', value: '' }
  })

describe('Zusammensetzung mit Abweichungen der Abbildung', () => {
  it('legt die Abweichung über die Abbildung, nur für das gewählte Profil', () => {
    const overrides = { profiles: { workspace: { 'permission-mode': text('dontAsk') } } }
    expect(flag(args(chat('workspace', overrides)), '--permission-mode')).toBe('dontAsk')
    expect(flag(args(chat('approval', overrides)), '--permission-mode')).toBe('default')
  })

  it('gilt je Zeile: approval ohne Shell unter approval, mit Shell unter approval+shell (Q42)', () => {
    const overrides = { profiles: { approval: { 'disallowed-tools': text('Bash,Edit') } } }
    expect(flag(args(chat('approval', overrides)), '--disallowedTools')).toBe('Bash,Edit')
    expect(args(chat('approval', overrides, true))).not.toContain('--disallowedTools')
    const shell = { profiles: { 'approval+shell': { 'disallowed-tools': text('Edit') } } }
    expect(flag(args(chat('approval', shell, true)), '--disallowedTools')).toBe('Edit')
  })

  it('weist eine Abweichung auf read-only oder Codex-RPC ab, statt sie still zu nehmen', () => {
    expect(chat('read-only', { profiles: { 'read-only': { tools: text('Bash') } } })).toEqual({
      reason: 'flag-locked'
    })
    const codex = composeCall(
      'codex.chat',
      { profiles: { workspace: { 'turn-sandbox-policy': json({ type: 'dangerFullAccess' }) } } },
      { values: {}, profile: { id: 'workspace' }, system: 'win32-x64', input: { kind: 'rpc-items', value: '' } }
    )
    expect(codex).toEqual({ reason: 'flag-locked' })
  })

  it('eine Abweichung für einen Eintrag, den das Profil nicht mehr setzt, wirkt nicht', () => {
    const overrides = { profiles: { workspace: { verschwunden: text('x') } } }
    expect(args(chat('workspace', overrides))).toEqual(args(chat('workspace', {})))
  })

  it('Turn-full braucht ohne Nutzerregeln eine Abweichung von permissions', () => {
    const turn = (overrides: PathOverrides) =>
      composeCall('claude.turn', overrides, {
        values: {},
        profile: { id: 'full' },
        input: { kind: 'stdin-text', value: '' }
      })
    expect(turn({})).toEqual({ reason: 'value-invalid' })
    const own = turn({ profiles: { full: { permissions: json({ allow: ['Bash(npm:*)'] }) } } })
    expect(JSON.parse(flag(args(own), '--settings')!)).toMatchObject({ permissions: { allow: ['Bash(npm:*)'] } })
  })

  it('die wirksamen Werte eines Profils für die Prüfungen der Adapter', () => {
    const overrides = { profiles: { workspace: { 'permission-mode': text('dontAsk') } } }
    expect(effectiveProfile('claude.chat', { id: 'workspace' }, overrides)?.['permission-mode']).toEqual(
      text('dontAsk')
    )
    expect(effectiveProfile('claude.chat', { id: 'workspace' }, {})?.['permission-mode']).toEqual(text('acceptEdits'))
    expect(effectiveProfile('claude.turn', { id: 'approval' }, {})).toBeUndefined()
  })
})

describe('Folge einer Lockerung', () => {
  it.each([
    ['claude.chat', 'workspace', 'permission-mode', text('bypassPermissions'), 'mode'],
    ['claude.chat', 'approval', 'permission-mode', text('dontAsk'), 'mode'],
    ['claude.terminal', 'approval', 'permission-mode', text('auto'), 'mode'],
    ['antigravity.turn', 'workspace', 'mode', text('auto'), 'mode'],
    ['claude.chat', 'workspace', 'tools', text('Read,Glob,Grep,AskUserQuestion,Edit,Write,Bash'), 'tools'],
    ['claude.chat', 'workspace', 'tools', 'absent', 'tools'],
    ['claude.chat', 'workspace', 'disallowed-tools', 'absent', 'tools'],
    ['claude.chat', 'workspace', 'permissions-deny', json([]), 'tools'],
    ['claude.chat', 'workspace', 'permissions-allow', json(['Edit', 'Write', 'Bash']), 'asks'],
    ['claude.chat', 'approval', 'permissions-ask', json([]), 'asks'],
    ['claude.turn', 'workspace', 'permissions', json({ blockReadsOutsideWorkingDirectories: true }), 'folder'],
    ['claude.turn', 'full', 'permissions', json({ allow: ['Bash'] }), 'other'],
    ['antigravity.turn', 'workspace', 'mode', text('neu'), 'mode']
  ] as const)('%s %s %s lockert: %s', (path, profile, entry, value, consequence) => {
    expect(profileLoosening(path, profile, entry, value)).toBe(consequence)
  })

  it.each([
    ['claude.chat', 'workspace', 'permission-mode', text('default')],
    ['claude.chat', 'full', 'permission-mode', text('acceptEdits')],
    ['claude.chat', 'workspace', 'tools', text('Read,Glob,Grep')],
    ['claude.chat', 'workspace', 'permissions-deny', json(['Bash', 'Edit'])],
    ['claude.chat', 'workspace', 'permissions-allow', json([])],
    ['claude.chat', 'approval', 'permissions-ask', json(['Edit', 'Write', 'Bash'])],
    ['claude.chat', 'workspace', 'permission-mode', text('acceptEdits')],
    ['antigravity.turn', 'full', 'mode', text('plan')],
    ['claude.chat', 'full', 'allow-dangerously-skip-permissions', 'absent']
  ] as const)('%s %s %s strafft oder bleibt: keine Folge', (path, profile, entry, value) => {
    expect(profileLoosening(path, profile, entry, value)).toBeUndefined()
  })
})
