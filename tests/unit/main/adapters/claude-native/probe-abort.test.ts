/**
 * Ein Abbruch während der ersten Versionsprobe (cli-aufrufe/49, 52): Die Probe gehört allen Wartenden und läuft weiter;
 * wer abbricht, bekommt seine Antwort sofort.
 */
import { expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { nativeClaudeProvider } from '@src/main/adapters/claude-native'
import type { Print } from '@src/main/adapters/claude-native/access'
import { probeClaude } from '@src/main/adapters/claude-native/protocol'
import { nativeOpen, nativeStart } from '@src/shared/sessions/native-provider'
import { cliCallsOver } from '@tests/fakes/cli-calls'
import { help, probe } from './test-protocol'

/** Eine Probe, die auf `answer` wartet; die Hilfe antwortet sofort. */
function slowVersion() {
  let answer = () => {}
  const released = new Promise<void>((resolve) => (answer = resolve))
  const print = vi.fn<Print>(async (args, _options, stdout) => {
    if (args.includes('--version')) await released
    probe(args, stdout, '2.1.353', help)
    return { exitCode: 0, stderr: '' }
  })
  const versions = () => print.mock.calls.filter(([args]) => args.includes('--version')).length
  return { print, versions, answer: () => answer() }
}
const available = async () => true

it('wer abbricht, wartet nicht auf die gemeinsame Probe; für die anderen läuft sie weiter', async () => {
  const cli = slowVersion()
  const calls = cliCallsOver(cli.print)
  const stop = new AbortController()
  const canceled = probeClaude(calls, available, stop.signal)
  const waiting = probeClaude(calls, available, new AbortController().signal)
  await vi.waitFor(() => expect(cli.versions()).toBe(1))
  stop.abort()
  expect(await canceled).toMatchObject({ protocol: 'blocked', reason: 'canceled' })
  cli.answer()
  expect(await waiting).toMatchObject({ protocol: 'approval', version: '2.1.353' })
  expect(cli.versions()).toBe(1)
})

it('das Schließen der Session beendet einen Start, der noch auf die Probe wartet', async () => {
  const sessionId = 'e27bedb3-e7c3-49ad-b11b-a1a8435f1072'
  const cwd = '/repo'
  const auth = {
    loggedIn: true,
    email: 'user@example.org',
    orgId: 'org',
    authMethod: 'claude.ai',
    apiProvider: 'firstParty',
    subscriptionType: 'pro'
  }
  const cli = slowVersion()
  let program = 'eins'
  const print: Print = async (args, options, stdout) => {
    if (!args.includes('auth')) return cli.print(args, options, stdout)
    stdout(JSON.stringify(auth))
    return { exitCode: 0, stderr: '' }
  }
  const place = {
    id: 'linux' as const,
    printClaude: print,
    claudeDir: () => '',
    managedSettingsDir: () => '',
    shellVariables: async () => ({})
  }
  const policy = { available, permissions: async () => ({}) }
  const calls = cliCallsOver(print, () => program)
  const none = undefined
  const provider = nativeClaudeProvider(place, policy, none, none, none, calls)
  const connected = await provider.connection()
  if (connected.state !== 'ready') throw new Error(connected.state)
  const { accountId } = connected
  const opening = provider.open(v.parse(nativeOpen, { sessionId, accountId, cwd }), () => {})
  cli.answer()
  await opening
  // Ein ausgetauschtes Programm fragt neu; diese Probe antwortet nicht mehr.
  program = 'zwei'
  cli.print.mockImplementation(() => new Promise(() => {}))
  const before = cli.versions()
  const config = { cwd, model: 'sonnet', effort: null, profile: 'read-only' }
  const message = v.parse(nativeStart, { sessionId, runId: 'eins', config, prompt: 'Text', references: [] })
  const started = provider.start(message)
  await vi.waitFor(() => expect(cli.versions()).toBe(before + 1))
  expect(await provider.close(message.sessionId)).toEqual({ value: true })
  expect(await started).toEqual({ reason: 'canceled' })
  provider.dispose()
})
