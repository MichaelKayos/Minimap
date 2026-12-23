/**
 * Die Prüfung des Modus im `init` nimmt die wirksame Abbildung des Profils (cli-aufrufe/29): Mit einer Abweichung
 * startet der Chat mit dem geänderten Modus und gilt nur, wenn die CLI genau diesen meldet; ohne bleibt es wie bisher.
 */
import { help, probe } from './test-protocol'
import { expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { nativeClaudeProvider } from '@src/main/adapters/claude-native'
import type { Print } from '@src/main/adapters/claude-native/access'
import { nativeOpen, nativeStart } from '@src/shared/sessions/native-provider'
import type { PathOverrides } from '@src/shared/cli-calls/types'
import { cliCallsOn } from '@tests/fakes/cli-calls'

const sessionId = 'e27bedb3-e7c3-49ad-b11b-a1a8435f1072'
const auth = {
  loggedIn: true,
  email: 'user@example.org',
  orgId: 'org',
  authMethod: 'claude.ai',
  apiProvider: 'firstParty',
  subscriptionType: 'pro'
}
const tools = ['Read', 'Glob', 'Grep', 'AskUserQuestion', 'Edit', 'Write']
const result = { type: 'result', session_id: sessionId, is_error: false, subtype: 'success', result: 'Antwort' }
const exit = { exitCode: 0, stderr: '' }
const cwd = '/repo'
const line = (data: unknown) => JSON.stringify(data) + '\n'
const request = v.parse(nativeStart, {
  sessionId,
  runId: 'one',
  config: { cwd, model: 'sonnet', effort: null, profile: 'workspace' },
  prompt: 'Text',
  references: []
})
const modes = `${help} --allow-dangerously-skip-permissions --permission-mode (choices: "acceptEdits", "bypassPermissions", "dontAsk")`

async function chat(stored: PathOverrides, reported: string) {
  const turns: string[][] = []
  const print = vi.fn<Print>(async (args, _options, stdout) => {
    if (probe(args, stdout, '2.1.353', modes)) return exit
    if (args.includes('auth')) {
      stdout(JSON.stringify(auth))
      return exit
    }
    turns.push([...args])
    const init = { type: 'system', subtype: 'init', session_id: sessionId, tools, mcp_servers: [] }
    stdout(line({ ...init, permissionMode: reported }) + line(result))
    return exit
  })
  const process = {
    id: 'linux' as const,
    printClaude: print,
    claudeDir: () => '',
    managedSettingsDir: () => '',
    shellVariables: async () => ({})
  }
  const calls = cliCallsOn({ printClaude: print }, (path) => (path === 'claude.chat' ? stored : {}))
  const provider = nativeClaudeProvider(
    process,
    { available: async () => true, permissions: async () => ({}) },
    undefined,
    undefined,
    undefined,
    undefined,
    () => false,
    calls
  )
  const connected = await provider.connection()
  if (connected.state !== 'ready') throw new Error(connected.state)
  await provider.open(v.parse(nativeOpen, { sessionId, accountId: connected.accountId, cwd }), () => {})
  // Ohne bestätigtes init gilt der Start als unklar.
  const started = await provider.start(request)
  provider.dispose()
  const args = turns[0]!
  return { mode: args[args.indexOf('--permission-mode') + 1], started: 'value' in started }
}

const dontAsk: PathOverrides = { profiles: { workspace: { 'permission-mode': { value: 'dontAsk' } } } }

it('ohne Abweichung gilt der Modus der Vorgabe', async () => {
  expect(await chat({}, 'acceptEdits')).toEqual({ mode: 'acceptEdits', started: true })
})

it('mit Abweichung startet der Chat mit ihr und gilt nur, wenn die CLI sie meldet', async () => {
  expect(await chat(dontAsk, 'dontAsk')).toEqual({ mode: 'dontAsk', started: true })
  expect(await chat(dontAsk, 'acceptEdits')).toEqual({ mode: 'dontAsk', started: false })
})
