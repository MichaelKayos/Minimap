/**
 * Die Zeile mit Shell getrennt (cli-aufrufe/31, Q42): Eine Abweichung gilt je Zeile der Abbildung. Die Zeile mit
 * `shell: true` (Claude-Chat `approval` mit Bash) steht unter `paths.<weg>.profiles.<profil>+shell`, die ohne unter
 * `<profil>`; eine vorher gespeicherte Abweichung ohne Teil `+shell` gilt beim Lesen weiter für beide Zeilen.
 */
import { describe, expect, it } from 'vitest'
import { composeCall } from '@src/shared/cli-calls/compose'
import { profileLoosening } from '@src/shared/cli-calls/profile-loosening'
import { profileEntryProblem } from '@src/shared/cli-calls/profile-overrides'
import { previewProfiles } from '@src/shared/cli-calls/profile-preview'
import { readCliCallPaths, withPaths, withoutProfile, withProfileEntry } from '@src/shared/cli-calls/stored'
import type { CallPlan, CallValue, PathOverrides } from '@src/shared/cli-calls/types'

const text = (value: string): CallValue => ({ value })
const json = (value: unknown): CallValue => ({ value: JSON.stringify(value) })

const args = (plan: CallPlan | { reason: string }) => {
  if ('reason' in plan) throw new Error(plan.reason)
  return plan.args
}
const flag = (list: readonly string[], name: string) => (list.includes(name) ? list[list.indexOf(name) + 1] : undefined)
/** `--disallowedTools`: ohne Shell `Bash`, mit Shell entfernt; `--tools` ist fest (Q47). */
const disallowed = (overrides: PathOverrides, shell: boolean) =>
  flag(
    args(
      composeCall('claude.chat', overrides, {
        values: {},
        profile: { id: 'approval', shell },
        input: { kind: 'stream-json', value: '' }
      })
    ),
    '--disallowedTools'
  )
const read = (content: unknown) => readCliCallPaths(content).paths['claude.chat'] ?? {}

describe('je Zeile eine eigene Abweichung (Q42)', () => {
  it('die Zeile ohne Shell und die mit Shell wirken getrennt', () => {
    const overrides = {
      profiles: {
        approval: { 'disallowed-tools': text('Read,Edit') },
        'approval+shell': { 'disallowed-tools': text('Bash') }
      }
    }
    expect(disallowed(overrides, false)).toBe('Read,Edit')
    expect(disallowed(overrides, true)).toBe('Bash')
  })

  it('eine neue Abweichung ohne Shell lässt die Zeile mit Shell bei ihrer Vorgabe', () => {
    const next = withPaths({}, (paths) => ({
      'claude.chat': withProfileEntry(paths['claude.chat'], 'approval', 'disallowed-tools', text('Read,Edit'))
    }))
    expect(disallowed(read(next), false)).toBe('Read,Edit')
    expect(disallowed(read(next), true)).toBeUndefined()
  })

  it('eine alte Abweichung ohne Teil für Shell gilt gelesen für beide Zeilen', () => {
    const old = { paths: { 'claude.chat': { profiles: { approval: { 'disallowed-tools': text('Read,Edit') } } } } }
    expect(disallowed(read(old), false)).toBe('Read,Edit')
    expect(disallowed(read(old), true)).toBe('Read,Edit')
  })

  it('nach dem Umschreiben einer alten Datei bleibt die Zeile mit Shell, wenn sich nur die ohne ändert', () => {
    const old = { paths: { 'claude.chat': { profiles: { approval: { 'disallowed-tools': text('Read,Edit') } } } } }
    const next = withPaths(old, (paths) => ({
      'claude.chat': withProfileEntry(paths['claude.chat'], 'approval', 'disallowed-tools', text('Read'))
    }))
    expect(disallowed(read(next), false)).toBe('Read')
    expect(disallowed(read(next), true)).toBe('Read,Edit')
  })

  it('setzt die Zeile mit Shell für sich zurück; die ohne bleibt', () => {
    const both = {
      approval: { 'disallowed-tools': text('Read') },
      'approval+shell': { 'disallowed-tools': text('Bash') }
    }
    const next = withPaths({ paths: { 'claude.chat': { profiles: both } } }, (paths) => ({
      'claude.chat': withProfileEntry(paths['claude.chat'], 'approval', 'disallowed-tools', undefined, true)
    }))
    expect(disallowed(read(next), false)).toBe('Read')
    expect(disallowed(read(next), true)).toBeUndefined()
  })

  it('das Zurücksetzen eines Profils nimmt beide Zeilen', () => {
    const both = {
      approval: { 'disallowed-tools': text('Read') },
      'approval+shell': { 'disallowed-tools': text('Bash') }
    }
    expect(withoutProfile({ profiles: both }, 'approval').profiles).toEqual({})
  })

  it('ein Wert, den die Zeile mit Shell nicht setzt, ist dort unbekannt', () => {
    expect(profileEntryProblem('claude.chat', 'approval', 'permission-mode', text('dontAsk'), true)).toBe('unknown')
    expect(profileEntryProblem('claude.chat', 'workspace', 'tools', text('Read'), true)).toBe('unknown')
  })

  it('die Zeile mit Shell nimmt die Form des Eintrags, auch wo ihre Vorgabe entfernt ist', () => {
    expect(profileEntryProblem('claude.chat', 'approval', 'disallowed-tools', text('Bash'), true)).toBeUndefined()
    expect(profileEntryProblem('claude.chat', 'approval', 'permissions-ask', text('Edit'), true)).toBe('value-invalid')
  })

  it('liest eine ungültige Abweichung der Zeile mit Shell als ungültig, mit dem Profil', () => {
    const content = {
      paths: { 'claude.chat': { profiles: { 'approval+shell': { 'disallowed-tools': { value: ['Bash'] } } } } }
    }
    expect(readCliCallPaths(content).invalid).toEqual([
      {
        path: 'claude.chat',
        part: 'profiles',
        profile: 'approval',
        shell: true,
        entry: 'disallowed-tools',
        reason: 'value-invalid'
      }
    ])
  })
})

describe('Vorschau und Folge je Zeile (Q42)', () => {
  const overrides = { profiles: { 'approval+shell': { 'permissions-ask': json(['Edit', 'Write']) } } }

  it('zeigt die Zeile mit Shell mit eigenem Wert und Zustand; die ohne bleibt bei der Vorgabe', () => {
    const approval = previewProfiles('claude.chat', overrides).find((item) => item.profile === 'approval')!
    const ask = approval.rows.filter((row) => row.entry === 'permissions-ask')
    expect(ask.find((row) => !row.shell)).toMatchObject({ state: 'default', value: json(['Edit', 'Write']) })
    expect(ask.find((row) => row.shell)).toMatchObject({
      state: 'changed',
      default: json(['Edit', 'Write', 'Bash']),
      value: json(['Edit', 'Write']),
      loosens: 'asks'
    })
  })

  it('misst jede Zeile an ihrer eigenen Vorgabe', () => {
    expect(profileLoosening('claude.chat', 'approval', 'permissions-ask', json(['Edit', 'Write']), true)).toBe('asks')
    expect(profileLoosening('claude.chat', 'approval', 'permissions-ask', json(['Edit', 'Write']))).toBeUndefined()
    expect(profileLoosening('claude.chat', 'approval', 'disallowed-tools', text('Bash'), true)).toBeUndefined()
  })
})
