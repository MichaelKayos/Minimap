/** Der Port `AgentCli` über `printClaude` (cli-aufrufe/02): Argumente, stdin und Variablen des Aufrufs, sonst nichts. */
import { expect, it, vi } from 'vitest'
import { claudeAgentCli } from '@src/main/adapters/platform/agent-cli'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import type { CallPlan } from '@src/shared/cli-calls/types'
import { CLAUDE_PRINT_ENVIRONMENT } from '@src/shared/cli-calls/claude'
import { printEnvironment } from '@src/main/adapters/platform/claude-print-process'

type PrintClaude = NonNullable<ClaudeProcess['printClaude']>
const plan: CallPlan = {
  path: 'claude.chat',
  provider: 'claude',
  mode: 'pipe',
  args: ['-p'],
  env: {},
  stdin: 'x\n'
}
const options = { cwd: '/repo', deadline: 1, signal: new AbortController().signal }

it('gibt Argumente und stdin an printClaude, Variablen nur, wenn der Aufruf welche nennt', async () => {
  const print = vi.fn<PrintClaude>(async () => ({ exitCode: 0, stderr: '' }))
  const stdout = () => {}
  const cli = claudeAgentCli({ printClaude: print })
  expect(await cli.spawn(plan, options, stdout)).toEqual({ exitCode: 0, stderr: '' })
  expect(print).toHaveBeenLastCalledWith(['-p'], { ...options, stdin: 'x\n' }, stdout)
  await cli.spawn({ ...plan, env: { HTTPS_PROXY: 'p' } }, options, stdout)
  expect(print).toHaveBeenLastCalledWith(['-p'], { ...options, env: { HTTPS_PROXY: 'p' }, stdin: 'x\n' }, stdout)
})

it('meldet ohne printClaude, dass Claude Code fehlt', async () => {
  expect(await claudeAgentCli({}).spawn(plan, options, () => {})).toEqual({ reason: 'not-installed' })
})

it('filtert die Umgebung genau mit der Allowlist des Katalogs, dazu LC_*', () => {
  const names = [...CLAUDE_PRINT_ENVIRONMENT, 'LC_ALL', 'MINIMAP_AGENT_TOKEN', 'GITHUB_TOKEN']
  const base = Object.fromEntries(names.map((name) => [name, 'x']))
  expect(Object.keys(printEnvironment(base))).toEqual([...CLAUDE_PRINT_ENVIRONMENT, 'LC_ALL'])
})

it('lässt run und terminal weg, wenn die Plattform sie nicht kann; der Startdienst nennt dann path-unsupported', () => {
  const cli = claudeAgentCli({ printClaude: vi.fn<PrintClaude>() })
  expect(cli.run).toBeUndefined()
  expect(cli.terminal).toBeUndefined()
})
