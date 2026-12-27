/**
 * Die Sicherheitsregel für unbeaufsichtigte Wege (cli-aufrufe/54, always-on-agents Q15): Der Start ohne Klick läuft nie
 * mit `bypassPermissions`. Sie steht am Weg (`CallPath.unattended`) und wirkt in der Zusammensetzung, also in der
 * Vorschau (Q49) wie im echten Start; Zusätze bleiben Pro-Modus.
 */
import { describe, expect, it, vi } from 'vitest'
import { claudeCli } from '@src/main/adapters/claude-cli'
import { CLI_CALL_PATHS } from '@src/shared/cli-calls/catalog'
import { composeCall } from '@src/shared/cli-calls/compose'
import { previewCall } from '@src/shared/cli-calls/preview'
import type { PathOverrides } from '@src/shared/cli-calls/types'
import { cliCallsOn } from '@tests/fakes/cli-calls'

const changed = (mode: string): PathOverrides => ({ profiles: { workspace: { 'permission-mode': { value: mode } } } })
const modeIn = (args: readonly string[]) => args.find((arg) => arg.startsWith('--permission-mode'))?.split('=')[1]

function previewed(overrides: PathOverrides) {
  const preview = previewCall('claude.autopilot', overrides, { id: 'workspace' })
  if ('reason' in preview) throw new Error(preview.reason)
  return modeIn(preview.args)
}

/** Der Modus im gestarteten Prozess, über Adapter und Startdienst. */
async function started(overrides: PathOverrides, autoHidden: boolean) {
  const runClaude = vi.fn(async (_args: readonly string[]) => ({ stdout: '', stderr: '', exitCode: 1 }))
  const cli = claudeCli(cliCallsOn({ runClaude }, () => overrides))
  await cli.startInBackground({ folder: '', unattended: { autoHidden } }, '/w')
  expect(runClaude).toHaveBeenCalledOnce()
  return modeIn(runClaude.mock.calls[0]![0])
}

describe('Unbeaufsichtigt nie ohne Rückfragen', () => {
  it.each([
    [undefined, 'auto', 'acceptEdits'],
    ['auto', 'auto', 'acceptEdits'],
    ['bypassPermissions', 'auto', 'acceptEdits'],
    ['acceptEdits', 'acceptEdits', 'acceptEdits'],
    ['dontAsk', 'dontAsk', 'dontAsk'],
    ['plan', 'plan', 'plan'],
    ['manual', 'manual', 'manual'],
    ['default', 'default', 'default']
  ])('gespeichert %s: Vorschau und Start %s, ohne „auto“ %s', async (stored, mode, hidden) => {
    const overrides = stored ? changed(stored) : {}
    expect(previewed(overrides)).toBe(mode)
    expect(await started(overrides, false)).toBe(mode)
    expect(await started(overrides, true)).toBe(hidden)
  })

  it('ein entfernter Modus bleibt in Vorschau und Start entfernt', async () => {
    const overrides: PathOverrides = { profiles: { workspace: { 'permission-mode': 'absent' } } }
    expect(previewed(overrides)).toBeUndefined()
    expect(await started(overrides, true)).toBeUndefined()
  })

  it('gilt auch für einen Wert je Aufruf, den kein Adapter geprüft hat', () => {
    const call = {
      values: { 'permission-mode': { value: 'bypassPermissions' } },
      input: { kind: 'argument', value: '' }
    } as const
    const plan = composeCall('claude.autopilot', {}, call)
    expect('args' in plan && plan.args).toEqual(['--bg', '--permission-mode=auto'])
    // Der Start mit Klick hat die Regel nicht: „Alles erlauben“ hat der Nutzer dort bestätigt.
    const clicked = composeCall('claude.background', {}, call)
    expect('args' in clicked && clicked.args).toEqual(['--bg', '--permission-mode=bypassPermissions'])
  })

  it('kein Ersatz setzt einen verbotenen Modus, und jeder steht zur Wahl des Wegs', () => {
    const rules = CLI_CALL_PATHS.flatMap(({ unattended, modes = [] }) => (unattended ? [{ ...unattended, modes }] : []))
    expect(rules).not.toHaveLength(0)
    for (const { never, hidden, modes } of rules)
      for (const mode of [...Object.values(never), ...Object.values(hidden)]) {
        expect(Object.keys(never)).not.toContain(mode)
        expect(modes).toContain(mode)
      }
  })
})

it('nimmt --dangerously-skip-permissions als Zusatz (Pro-Modus)', () => {
  const preview = previewCall(
    'claude.autopilot',
    { extra: ['--dangerously-skip-permissions'] },
    {
      id: 'workspace'
    }
  )
  expect('reason' in preview ? [] : preview.args).toContain('--dangerously-skip-permissions')
})
