/**
 * Ein unbeaufsichtigter Workflowschritt darf nicht mergen (workflows/74): `--disallowedTools` nur für diesen Start, neben
 * den Regeln des Nutzers, und ohne Zusatz, der jede Prüfung abschaltet.
 */
import { describe, expect, it } from 'vitest'
import { backgroundStartCall, UNATTENDED_DENIED } from '@src/shared/cli-calls/claude-runs'
import { composeCall } from '@src/shared/cli-calls/compose'
import type { StartInput } from '@src/shared/sessions/provider-io'

type Unattended = NonNullable<StartInput['unattended']>

function composed(
  unattended: Unattended,
  extra: readonly string[] = [],
  profile: 'workspace' | 'read-only' = 'workspace'
) {
  const start = backgroundStartCall({ folder: '', prompt: 'los', profile, unattended })
  if ('reason' in start) throw new Error(start.reason)
  return composeCall('claude.autopilot', { extra }, start)
}
const args = (...input: Parameters<typeof composed>) => {
  const plan = composed(...input)
  if ('reason' in plan) throw new Error(plan.reason)
  return plan.args
}
const denied: Unattended = { autoHidden: false, denied: UNATTENDED_DENIED }

describe('Verweigerung beim unbeaufsichtigten Start', () => {
  it('nennt jeden Weg zum Mergen, aber nicht das Holen der Basis', () => {
    const plan = args(denied)
    for (const rule of UNATTENDED_DENIED) expect(plan.join('\n')).toContain(rule)
    expect(plan.join('\n')).not.toContain('git merge')
    expect(plan).toContain('--permission-mode=auto')
    expect(plan.at(-1)?.trim()).toBe('los')
  })

  it('fehlt beim Ticket-Autopiloten', () => {
    expect(args({ autoHidden: false }).join(' ')).not.toContain('--disallowedTools')
  })

  it('lässt dem Nutzer eigene Verweigerungen', () => {
    expect(args(denied, ['--disallowedTools=WebFetch']).join(' ')).toContain('--disallowedTools=WebFetch')
  })

  it.each([
    ['--dangerously-skip-permissions'],
    ['--allow-dangerously-skip-permissions'],
    ['--permission-mode=bypassPermissions'],
    ['--permission-mode', 'bypassPermissions']
  ])('startet nicht mit dem Zusatz %s %s', (...extra) => {
    expect(composed(denied, extra)).toMatchObject({ reason: 'flag-locked' })
  })
})
