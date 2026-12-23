/**
 * Die Pflichtliste für `claude --help` aus der wirksamen Zusammensetzung mit den gespeicherten Abweichungen
 * (cli-aufrufe/02, 08): Ein entferntes `--no-chrome` verlangt die Probe nicht mehr; `safe-mode` der versiegelten
 * Prüfung verlangt `--safe-mode` (Q29).
 */
import { expect, it, vi } from 'vitest'
import { help, probe } from './test-protocol'
import { inspectClaude } from '@src/main/adapters/claude-native/protocol'
import type { PathOverrides } from '@src/shared/cli-calls/types'
import { cliCallsOn } from '@tests/fakes/cli-calls'
import type { Print } from '@src/main/adapters/claude-native/access'

function calls(text: string, stored: (path: string) => PathOverrides) {
  const printClaude = vi.fn<Print>(async (args, _options, stdout) => {
    probe(args, stdout, '2.1.346', text)
    return { exitCode: 0, stderr: '' }
  })
  return cliCallsOn({ printClaude }, stored)
}
const signal = new AbortController().signal
const available = async () => true

it('ein entferntes Flag wird in --help nicht verlangt', async () => {
  const without = help.replace('--no-chrome', '--irgendwas')
  const removed = (path: string): PathOverrides =>
    path === 'claude.chat' ? { entries: { 'no-chrome': 'absent' } } : {}
  expect(
    await inspectClaude(
      calls(without, () => ({})),
      available,
      signal
    )
  ).toMatchObject({ protocol: 'blocked' })
  expect(await inspectClaude(calls(without, removed), available, signal)).toMatchObject({ protocol: 'approval' })
})

it('safe-mode der Prüfung verlangt --safe-mode in --help', async () => {
  const without = help.replace('--safe-mode ', '') + ' --no-session-persistence'
  const sealed = (path: string): PathOverrides =>
    path === 'claude.sealed-review' ? { entries: { 'safe-mode': 'present' } } : {}
  expect(
    await inspectClaude(
      calls(without, () => ({})),
      available,
      signal,
      true
    )
  ).toMatchObject({
    protocol: 'approval'
  })
  expect(await inspectClaude(calls(without, sealed), available, signal, true)).toMatchObject({ protocol: 'blocked' })
})
