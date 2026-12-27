import { expect, it, vi } from 'vitest'
import type { Print } from '@src/main/adapters/claude-native/access'
import { inspectClaude } from '@src/main/adapters/claude-native/protocol'
import { help } from './test-protocol'
import { cliCallsOver } from '@tests/fakes/cli-calls'
import { safeStored } from '@tests/fakes/safe-mode'
function fixture(text: string, version = '2.1.346 (Claude Code)') {
  const print = vi.fn<Print>(async (args, options, stdout) => {
    expect(options.stdin).toBe('')
    stdout(args.includes('--version') ? version : text)
    return { exitCode: 0, stderr: '' }
  })
  return {
    print,
    inspect: (allowed = true) => inspectClaude(cliCallsOver(print), async () => allowed, new AbortController().signal)
  }
}
it.each(['--strict-mcp-config', '--permission-prompt-tool', 'stream-json'])(
  'sperrt bei fehlendem %s selbst die bekannte Version',
  async (flag) => {
    const { inspect } = fixture(help.replace(flag, ''))
    expect(await inspect()).toEqual({ version: '2.1.346', reason: 'incompatible', protocol: 'blocked' })
  }
)
it('übernimmt bei einer unerwarteten Ausgabe keine fremden Daten und achtet auf die Ordnerregel', async () => {
  const { print, inspect } = fixture(help, 'secret')
  expect(await inspect(false)).toMatchObject({ protocol: 'blocked', reason: 'permission-required' })
  expect(print).not.toHaveBeenCalled()
  expect(await inspect()).toEqual({ protocol: 'blocked', version: null, reason: 'incompatible' })
  expect(print).toHaveBeenCalledOnce()
})
it.each([
  ['2.1.346', 'approval'],
  ['2.1.400', 'approval'],
  ['2.2.0', 'approval'],
  ['2.1.345', 'blocked'],
  ['3.0.0', 'blocked']
])('ordnet Claude Code %s dem Protokoll %s zu', async (version, protocol) => {
  const { inspect } = fixture(help, `${version} (Claude Code)`)
  expect(await inspect()).toMatchObject({ version, protocol })
})
it('verlangt --safe-mode nur für den abgesicherten Modus der Turns (agenten-zugriff/11)', async () => {
  const { print } = fixture(help.replace('--safe-mode', ''))
  const inspect = (safeMode: boolean) =>
    inspectClaude(
      cliCallsOver(print, undefined, safeMode ? safeStored : undefined),
      async () => true,
      new AbortController().signal
    )
  expect(await inspect(false)).toMatchObject({ protocol: 'approval', reason: null })
  expect(await inspect(true)).toEqual({ version: '2.1.346', reason: 'incompatible', protocol: 'blocked' })
})
