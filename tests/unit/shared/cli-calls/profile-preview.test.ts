/**
 * Die Vorschau der Profilabbildung (cli-aufrufe/29): je Profil die Werte mit Zustand, die Folge einer Lockerung und die
 * Warnung bei `full`, die keine Abweichung wegnimmt; der Aufruf eines Profils mit seinen Abweichungen.
 */
import { describe, expect, it } from 'vitest'
import { cliCallMessages } from '@src/shared/i18n/cli-calls'
import { PROFILE_CONSEQUENCES } from '@src/shared/cli-calls/profile-loosening'
import { OLLAMA_TABLE } from '@src/shared/cli-calls/profile-overrides'
import { previewProfiles } from '@src/shared/cli-calls/profile-preview'
import { previewCall } from '@src/shared/cli-calls/preview'
import type { PathOverrides } from '@src/shared/cli-calls/types'

const loosened: PathOverrides = {
  profiles: {
    workspace: { 'permission-mode': { value: 'bypassPermissions' }, 'disallowed-tools': { value: 'Bash,Edit' } },
    full: { 'permission-mode': { value: 'plan' }, 'permissions-deny': { value: '["Bash"]' } }
  }
}

describe('Profile in der Vorschau (cli-aufrufe/29)', () => {
  it('nennt je Profil die Werte mit Zustand als Wort; read-only fest', () => {
    const profiles = previewProfiles('claude.chat', loosened)
    expect(profiles.map((item) => item.profile)).toEqual(['read-only', 'approval', 'workspace', 'full'])
    const readOnly = profiles[0]!
    expect(readOnly.locked).toBe(true)
    expect(readOnly.rows.every((row) => row.state === 'locked')).toBe(true)
    const workspace = profiles.find((item) => item.profile === 'workspace')!
    expect(workspace.locked).toBe(false)
    expect(workspace.rows.find((row) => row.entry === 'permission-mode')).toMatchObject({
      label: 'permission-mode',
      default: { value: 'acceptEdits' },
      value: { value: 'bypassPermissions' },
      state: 'changed',
      loosens: 'mode'
    })
    expect(workspace.rows.find((row) => row.entry === 'disallowed-tools')).toMatchObject({ state: 'changed' })
    expect(workspace.rows.find((row) => row.entry === 'disallowed-tools')).not.toHaveProperty('loosens')
    expect(workspace.rows.find((row) => row.entry === 'permissions-deny')).toMatchObject({ state: 'default' })
    // Q47: `--tools` prüft der `init`, die Zeile ist fest.
    expect(workspace.rows.find((row) => row.entry === 'tools')).toMatchObject({ state: 'locked' })
  })

  it('die Warnung bei full bleibt, gleich welche Abweichung; nur full warnt', () => {
    for (const overrides of [{}, loosened]) {
      const profiles = previewProfiles('claude.chat', overrides)
      expect(profiles.filter((item) => item.warns).map((item) => item.profile)).toEqual(['full'])
    }
    expect(previewProfiles('claude.turn', {}).find((item) => item.profile === 'full')?.warns).toBe(true)
  })

  it('Codex-RPC und das Angebot von Ollama sind in jedem Profil fest', () => {
    for (const id of ['codex.chat', OLLAMA_TABLE])
      for (const profile of previewProfiles(id, {})) {
        expect(profile.locked, id + ' ' + profile.profile).toBe(true)
        expect(profile.rows.every((row) => row.state === 'locked')).toBe(true)
      }
    expect(previewProfiles('claude.sealed-review', {})).toEqual([])
  })

  it('zeigt für „Ohne Rückfragen“ im Codex-Chat den Schreibzugriff im Arbeitsordner (Q31)', () => {
    const sandbox = (profile: string) =>
      previewProfiles('codex.chat', {})
        .find((item) => item.profile === profile)!
        .rows.filter((row) => row.entry === 'turn-sandbox-policy')
        .map((row) => row.value)
    expect(sandbox('full')).toEqual(sandbox('workspace'))
    expect(JSON.stringify(sandbox('full'))).toContain('workspaceWrite')
  })

  it('zeigt Turn-full mit den Nutzerregeln als Quelle', () => {
    const full = previewProfiles('claude.turn', {}).find((item) => item.profile === 'full')!
    expect(full.rows.find((row) => row.entry === 'permissions')).toMatchObject({
      default: { source: 'user-rules' },
      value: { source: 'user-rules' },
      state: 'default'
    })
  })

  it('der Aufruf eines Profils trägt die Abweichung; ohne Profil bleibt er wie bisher', () => {
    const preview = previewCall('claude.chat', loosened, undefined, { id: 'workspace' })
    if ('reason' in preview) throw new Error(preview.reason)
    expect(preview.args[preview.args.indexOf('--permission-mode') + 1]).toBe('bypassPermissions')
    expect(preview.args).not.toContain('--restricted')
    const turn = previewCall('claude.turn', {}, undefined, { id: 'full' })
    if ('reason' in turn) throw new Error(turn.reason)
    expect(turn.args[turn.args.indexOf('--permission-mode') + 1]).toBe('dontAsk')
    expect(turn.args.join(' ')).toContain('"permissions":"<permissions>"')
    expect(previewCall('claude.chat', loosened)).toMatchObject({ args: expect.arrayContaining(['<permission-mode>']) })
    expect(previewCall('claude.turn', {}, undefined, { id: 'approval' })).toEqual({ reason: 'value-invalid' })
  })

  it('jede Folge hat einen Text in de und en', () => {
    for (const consequence of PROFILE_CONSEQUENCES) {
      expect(cliCallMessages.de.cliCalls.loosens[consequence]).toBeTruthy()
      expect(cliCallMessages.en.cliCalls.loosens[consequence]).toBeTruthy()
    }
  })
})
