/**
 * Unter Windows ist `Path` dieselbe Variable wie `PATH` (cli-aufrufe/52): Bekommt ein Prozess beide, nimmt Node die
 * nach dem Alphabet erste, also nicht die der spätesten Schicht. Echte Kindprozesse zeigen, welcher Wert ankommt: für
 * den vorbereiteten Aufruf (Codex, `agy`) und für Claude, dessen Umgebung die Plattform beim Start darunterlegt.
 */
import { execFileSync } from 'node:child_process'
import { afterEach, expect, it, vi } from 'vitest'
import { claudeAgentCli } from '@src/main/adapters/platform/agent-cli'
import { windowsPlatform } from '@src/main/adapters/platform/win32'
import { callPreparation, createCliCalls, noPrograms } from '@src/main/cli-calls'
import type { PathOverrides } from '@src/shared/cli-calls/types'

afterEach(() => void vi.unstubAllEnvs())

const windowsOnly = 'nur unter Windows: dort zählt die Schreibung einer Variable nicht'
const show = "process.stdout.write([process.env.HTTPS_PROXY, process.env.ORT].join(' '))"
const stored = (): PathOverrides => ({
  env: [
    { name: 'https_proxy', value: 'nutzer' },
    { name: 'Ort', value: 'nutzer' }
  ]
})
const worktree = { ORT: 'worktree' }
const base = { HTTPS_PROXY: 'plattform', SystemRoot: process.env['SystemRoot'] ?? '' }
const input = { kind: 'argument', value: 'x' } as const

it('ein vorbereiteter Aufruf gibt dem Prozess die Werte des Nutzers', async ({ skip }) => {
  skip(process.platform !== 'win32', windowsOnly)
  const { prepare } = callPreparation({
    stored,
    programs: { ...noPrograms, locate: async () => ({ file: process.execPath }) },
    platform: { id: 'win32', agentEnvironment: async () => base }
  })
  const plan = await prepare('antigravity.terminal', { values: {}, input, worktree })
  if ('reason' in plan) throw new Error(plan.reason)
  expect(String(execFileSync(process.execPath, ['-e', show], { env: plan.environment }))).toBe('nutzer nutzer')
})

it('claude -p bekommt die Werte des Nutzers über der Allowlist der Plattform', async ({ skip }) => {
  skip(process.platform !== 'win32', windowsOnly)
  vi.stubEnv('HTTPS_PROXY', 'plattform')
  let output = ''
  const env = { ORT: 'worktree', https_proxy: 'nutzer', Ort: 'nutzer' }
  const signal = new AbortController().signal
  const options = { stdin: '', signal, deadline: Date.now() + 10_000, env, program: process.execPath }
  const result = await windowsPlatform.printClaude!(['-e', show], options, (text) => (output += text))
  expect(result).toMatchObject({ exitCode: 0 })
  expect(output).toBe('nutzer nutzer')
})

it('claude --bg und das Terminal legen den Nutzer über die Umgebung der Plattform', async ({ skip }) => {
  skip(process.platform !== 'win32', windowsOnly)
  const env = { ORT: 'worktree', term: 'nutzer', Ort: 'nutzer' }
  const print = ['-p', '[process.env.TERM, process.env.ORT].join(" ")']
  const { stdout } = await windowsPlatform.runClaude(print, { env, program: process.execPath })
  expect(stdout.trim()).toBe('nutzer nutzer')

  const term = () => ({ env: [{ name: 'term', value: 'nutzer' }] })
  const programs = { ...noPrograms, chosen: () => process.execPath, locate: async () => ({ file: process.execPath }) }
  const calls = createCliCalls(claudeAgentCli(windowsPlatform), term, undefined, programs, windowsPlatform)
  const plan = await calls.prepare('claude.terminal', { values: {}, input })
  const command = 'reason' in plan ? plan : calls.terminal(plan)
  if ('reason' in command) throw new Error(command.reason)
  const terms = Object.entries(command.env ?? {}).filter(([name]) => name.toUpperCase() === 'TERM')
  expect(terms).toEqual([['TERM', 'nutzer']])
})
