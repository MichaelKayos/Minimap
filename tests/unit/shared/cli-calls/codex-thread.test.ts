/**
 * Der Codex-Thread folgt dem Profil (cli-aufrufe/31, Q43): `thread/start` und `thread/resume` setzen Sandbox und
 * Freigaben aus der Abbildung des gewählten Profils, mit Shell wie der Turn; die Rückmeldung, die `bind` erwartet,
 * kommt aus denselben Werten. Die Vorschau zeigt `thread/start` je Profil.
 */
import { expect, it } from 'vitest'
import { codexThreadAnswer, codexThreadPolicy } from '@src/shared/cli-calls/codex'
import { previewCall } from '@src/shared/cli-calls/preview'
import { previewProfiles } from '@src/shared/cli-calls/profile-preview'
import type { ProfileId } from '@src/shared/cli-calls/types'

it.each([
  ['read-only', false, 'read-only', 'never'],
  ['read-only', true, 'read-only', 'untrusted'],
  ['approval', false, 'read-only', 'never'],
  ['approval', true, 'read-only', 'untrusted'],
  ['workspace', false, 'workspace-write', 'never'],
  ['workspace', true, 'workspace-write', 'never'],
  ['full', false, 'workspace-write', 'never'],
  ['full', true, 'workspace-write', 'never']
] as const)('Profil %s mit Shell %s: Sandbox %s, Freigaben %s', (profile, shell, sandbox, approvalPolicy) => {
  expect(codexThreadPolicy(profile, shell)).toEqual({ sandbox, approvalPolicy })
})

it('erwartet die Rückmeldung des gewählten Profils', () => {
  expect(codexThreadAnswer(codexThreadPolicy('read-only', false))).toEqual({
    approvalPolicy: 'never',
    sandbox: { type: 'readOnly', networkAccess: false }
  })
  expect(codexThreadAnswer(codexThreadPolicy('workspace', true))).toEqual({
    approvalPolicy: 'never',
    sandbox: { type: 'workspaceWrite', networkAccess: false }
  })
})

it('die Vorschau zeigt thread/start je Profil', () => {
  const thread = (profile: ProfileId) => {
    const preview = previewCall('codex.chat', {}, undefined, { id: profile })
    if ('reason' in preview) throw new Error(preview.reason)
    return [preview.rpc?.['thread/start.sandbox'], preview.rpc?.['thread/start.approvalPolicy']]
  }
  expect(thread('read-only')).toEqual(['"read-only"', '"never"'])
  expect(thread('workspace')).toEqual(['"workspace-write"', '"never"'])
  const rows = previewProfiles('codex.chat', {}).find((item) => item.profile === 'full')!.rows
  expect(rows.find((row) => row.entry === 'thread-sandbox')).toMatchObject({ value: { value: '"workspace-write"' } })
})
