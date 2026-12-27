/**
 * Der Start im Terminal mit Profil (cli-aufrufe/31, Q16): Den Hinweis zu `bypassPermissions` verlangt der Modus, den
 * das Profil mit den gespeicherten Abweichungen von `claude.terminal` setzt, nicht die Kennung des Profils. Seit Q44
 * nimmt auch der Start über Pipes (`claude.background`) diese Abweichungen.
 */
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { startNewSession } from '@src/main/sessions/new-session'
import { composeCall } from '@src/shared/cli-calls/compose'
import type { PathOverrides } from '@src/shared/cli-calls/types'
import type { TerminalCall } from '@src/shared/claude/claude-cli'
import { sid } from '@tests/fakes/session-id'
import { fakePage } from '@tests/fakes/connection'
import { claudeCli } from '@src/main/adapters/claude-cli'
import { cliCallsOn } from '@tests/fakes/cli-calls'
import { dependencies, pageId, releaseNewSessionsOf } from './new-session-fakes'

const backgrounded = { stdout: 'backgrounded · e122b841', stderr: '', exitCode: 0 }
const lookup = async (attachId: string) => (attachId === 'e122b841' ? sid('volle-id') : undefined)

/**
 * Startet mit diesen gespeicherten Abweichungen von `claude.terminal`, im Terminal oder (`pipesOnly`) nur über Pipes;
 * der Startdienst setzt sie wie in der App ein. `pipeAnswer`: die Antwort von `claude --bg` über Pipes.
 */
async function started(
  profile: 'workspace' | 'full',
  overrides: PathOverrides,
  { pipesOnly = false, pipeAnswer = backgrounded } = {}
) {
  const root = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-profile-'))))
  const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
  const runClaude = vi.fn(async (_args: readonly string[]) => pipeAnswer)
  const terminal: string[][] = []
  const viaTerminal = async (call: TerminalCall) => {
    const plan = composeCall('claude.terminal', overrides, call)
    terminal.push('reason' in plan ? [] : [...plan.args])
    return backgrounded
  }
  try {
    const of = (path: string) => (path === 'claude.terminal' ? overrides : {})
    const deps = {
      ...dependencies(runClaude, lookup, root),
      cli: claudeCli(cliCallsOn({ runClaude }, of)),
      callOverrides: { of }
    }
    const result = await startNewSession(
      deps,
      root as AbsolutePath,
      { folder: '', profile },
      owner,
      () => {},
      pipesOnly ? undefined : viaTerminal
    )
    return { result, pipes: runClaude.mock.calls.map(([args]) => args), terminal }
  } finally {
    releaseNewSessionsOf(owner)
    await rm(root, { force: true, recursive: true })
  }
}

describe('Start im Terminal mit Profil', () => {
  it('eine Abweichung von full auf auto startet ohne den Hinweis, mit dem Modus der Abweichung', async () => {
    const { result, pipes, terminal } = await started('full', {
      profiles: { full: { 'permission-mode': { value: 'auto' } } }
    })
    expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
    expect(pipes.filter((args) => args.includes('--bg'))).toEqual([])
    expect(terminal).toEqual([['--bg', '--permission-mode=auto']])
  })

  it('eine Abweichung auf bypassPermissions verlangt den Hinweis auch ohne full', async () => {
    const { result, pipes } = await started('workspace', {
      profiles: { workspace: { 'permission-mode': { value: 'bypassPermissions' } } }
    })
    expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
    // Die Probe über Pipes nimmt das gewählte Profil mit derselben Abweichung (Q44).
    expect(pipes).toContainEqual(['--bg', '--permission-mode=bypassPermissions'])
  })

  it('die Probe über Pipes nimmt das gewählte Profil, nicht full mit dessen Abweichung (Q44)', async () => {
    const disclaimer = { stdout: '', stderr: '--bg with bypassPermissions requires accepting the disclaimer first.' }
    const { pipes } = await started(
      'workspace',
      {
        profiles: {
          workspace: { 'permission-mode': { value: 'bypassPermissions' } },
          full: { 'permission-mode': { value: 'auto' } }
        }
      },
      { pipeAnswer: { ...disclaimer, exitCode: 1 } }
    )
    expect(pipes.filter((args) => args.includes('--bg'))).toEqual([['--bg', '--permission-mode=bypassPermissions']])
  })

  it('der Start über Pipes trägt die Abweichung des Terminalprofils (Q44)', async () => {
    const { result, pipes, terminal } = await started(
      'workspace',
      { profiles: { workspace: { 'permission-mode': { value: 'dontAsk' } } } },
      { pipesOnly: true }
    )
    expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
    expect(pipes.filter((args) => args.includes('--bg'))).toEqual([['--bg', '--permission-mode=dontAsk']])
    expect(terminal).toEqual([])
  })

  it('ohne Abweichung setzt das Profil den Modus der Vorgabe', async () => {
    const { terminal } = await started('workspace', {})
    expect(terminal).toEqual([['--bg', '--permission-mode=acceptEdits']])
  })
})
