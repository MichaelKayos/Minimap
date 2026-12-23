/**
 * Q49, Review P2-5: Die Vorschau des Autopiloten zeigt den Modus, mit dem er wirklich startet. Eine Abweichung auf
 * `bypassPermissions` setzt der Start ohne Klick als `auto` (`unattendedMode`); Zusätze bleiben Pro-Modus.
 */
import { expect, it } from 'vitest'
import { previewCall } from '@src/shared/cli-calls/preview'
import type { PathOverrides } from '@src/shared/cli-calls/types'

const mode = (overrides: PathOverrides) => {
  const preview = previewCall('claude.autopilot', overrides, undefined, { id: 'workspace' })
  if ('reason' in preview) throw new Error(preview.reason)
  return preview.args.find((arg) => arg.startsWith('--permission-mode'))
}

it('zeigt bypassPermissions als auto, wie der Start ohne Klick', () => {
  expect(mode({})).toBe('--permission-mode=auto')
  expect(mode({ profiles: { workspace: { 'permission-mode': { value: 'bypassPermissions' } } } })).toBe(
    '--permission-mode=auto'
  )
  expect(mode({ profiles: { workspace: { 'permission-mode': { value: 'dontAsk' } } } })).toBe(
    '--permission-mode=dontAsk'
  )
})

it('nimmt --dangerously-skip-permissions als Zusatz (Pro-Modus)', () => {
  const preview = previewCall('claude.autopilot', { extra: ['--dangerously-skip-permissions'] }, undefined, {
    id: 'workspace'
  })
  expect('reason' in preview ? [] : preview.args).toContain('--dangerously-skip-permissions')
})
