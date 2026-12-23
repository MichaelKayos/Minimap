/**
 * Zusatzargumente für die PTY (`claude.terminal`) gegen `claude --help` (cli-aufrufe/08, Review): Vor dem Start fragt
 * der Dienst die Hilfe (`terminalHelp`, zwischengespeichert), damit ein vertipptes Flag `flag-unknown` ist, bevor die
 * PTY startet. Ohne lesbare Hilfe gilt „nicht prüfbar“ wie bisher.
 */
import { describe, expect, it, vi } from 'vitest'
import { createCliCalls } from '@src/main/cli-calls'
import type { AgentCli } from '@src/main/ports/agent-cli'
import type { PathOverrides } from '@src/shared/cli-calls/types'

const attach = { values: { attach: { value: ['0b2bcfa8'] } }, input: { kind: 'argument', value: '' } } as const

function world(extra: readonly string[], help = 'Usage: claude [options]\n  --add-dir <dirs>\n') {
  const spawn = vi.fn<AgentCli['spawn']>(async (plan, _options, stdout) => {
    if (plan.args.includes('--help')) stdout(help)
    return { exitCode: 0, stderr: '' }
  })
  const terminal = vi.fn<NonNullable<AgentCli['terminal']>>((plan) => ({
    file: 'claude',
    args: [...plan.args],
    env: {},
    startMarker: null
  }))
  const stored = (path: string): PathOverrides => (path === 'claude.terminal' ? { extra } : {})
  return { calls: createCliCalls({ spawn, terminal }, stored), spawn, terminal }
}

describe('Zusätze im Terminal gegen claude --help', () => {
  it('ein unbekanntes Flag ist vor dem Start flag-unknown', async () => {
    const { calls, terminal } = world(['--erfunden'])
    await calls.terminalHelp('claude.terminal')
    expect(calls.terminal('claude.terminal', attach)).toEqual({ reason: 'flag-unknown' })
    expect(terminal).not.toHaveBeenCalled()
  })

  it('ein bekanntes startet; die Hilfe wird nicht bei jedem Start neu gefragt', async () => {
    const { calls, spawn } = world(['--add-dir', '../docs'])
    await calls.terminalHelp('claude.terminal')
    await calls.terminalHelp('claude.terminal')
    expect(calls.terminal('claude.terminal', attach)).toMatchObject({ args: expect.arrayContaining(['--add-dir']) })
    expect(spawn).toHaveBeenCalledTimes(1)
  })

  it('ohne Zusätze fragt er keine Hilfe; ohne lesbare Hilfe nicht prüfbar', async () => {
    const plain = world([])
    await plain.calls.terminalHelp('claude.terminal')
    expect(plain.spawn).not.toHaveBeenCalled()
    const unreadable = world(['--erfunden'], '')
    await unreadable.calls.terminalHelp('claude.terminal')
    expect(unreadable.calls.terminal('claude.terminal', attach)).not.toHaveProperty('reason')
  })
})
