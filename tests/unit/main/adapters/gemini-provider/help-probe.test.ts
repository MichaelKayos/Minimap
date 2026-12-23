/**
 * Die Probe `agy --help` (cli-aufrufe/05, Q9): je Programm und Version einmal gefragt; ein Zusatzargument, das die
 * Hilfe nicht nennt, startet keinen Turn (`flag-unknown`); ohne lesbare Hilfe ist es nicht prüfbar und startet.
 */
import { expect, it, vi } from 'vitest'
import { createGeminiCli, type GeminiCliRunOutput } from '@src/main/adapters/gemini-provider/cli'
import { geminiTurns, type GeminiPrintRunner } from '@src/main/adapters/gemini-provider/turns'
import { launchCliCalls } from '@tests/fakes/cli-calls'
import type { TurnEvent, TurnInput } from '@src/shared/agent-provider'
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'

const HELP = 'Usage: agy [options]\n  --model <id>\n  --add-dir <path>\n  --print=<prompt>\n'
const ok = (stdout: string): GeminiCliRunOutput => ({ ok: true, stdout, stderr: '', exitCode: 0 })

it('fragt --help je Programm und Version einmal und liest die Hilfe ohne ANSI', async () => {
  let version = '1.5.30'
  const run = vi.fn(async (_binary: string, args: readonly string[]) =>
    ok(args[0] === '--version' ? version : '\u001b[1m' + HELP + '\u001b[0m')
  )
  const cli = createGeminiCli({ findBinary: async () => '/agy', run })
  expect(await cli.help()).toBe(HELP.trim())
  expect(await cli.help()).toBe(HELP.trim())
  const helpCalls = () => run.mock.calls.filter(([, args]) => args[0] === '--help')
  expect(helpCalls()).toEqual([['/agy', ['--help'], { timeoutMs: 10_000 }]])
  version = '1.6.0'
  await cli.help()
  expect(helpCalls()).toHaveLength(2)
})

it('liefert ohne lesbare Hilfe nichts (nicht prüfbar)', async () => {
  const failing = createGeminiCli({
    findBinary: async () => '/agy',
    run: async () => ({ ok: true, stdout: '', stderr: 'nope', exitCode: 2 })
  })
  expect(await failing.help()).toBeUndefined()
  const missing = createGeminiCli({ findBinary: async () => undefined })
  expect(await missing.help()).toBeUndefined()
})

const input: TurnInput = {
  cwd: absolutePath('/projekt'),
  threadId: 'faden',
  agentId: 'pruefer',
  deliveryId: 'zustellung',
  runId: 'lauf',
  session: { kind: 'new', id: sid('11111111-1111-4111-8111-111111111111') },
  prompt: 'Text',
  capabilityProfile: 'read-only',
  deadline: Date.now() + 60_000
}

async function turnWith(extra: readonly string[] | undefined, help: string | undefined) {
  const print = vi.fn<GeminiPrintRunner>(async () => ({ exitCode: 0, stderr: '' }))
  const askHelp = vi.fn(async () => help)
  const turns = geminiTurns({
    launch: launchCliCalls,
    findBinary: async () => '/agy',
    authStatus: async () => 'signed-in',
    print,
    help: askHelp,
    ...(extra && { overrides: () => ({ extra }) })
  })
  const events: TurnEvent[] = []
  for await (const event of turns.startTurn(input, new AbortController().signal)) events.push(event)
  return { print, askHelp, events }
}

it('startet ein Zusatzargument, das die Hilfe nennt, vor dem Prompt', async () => {
  const { print } = await turnWith(['--add-dir', '../docs'], HELP)
  const args = print.mock.calls[0]?.[1] ?? []
  expect(args.slice(-3, -1)).toEqual(['--add-dir', '../docs'])
  expect(args.at(-1)).toMatch(/^--print=/)
})

it('startet nicht mit einem Zusatzargument, das die Hilfe nicht nennt (flag-unknown)', async () => {
  const { print, events } = await turnWith(['--unbekannt'], HELP)
  expect(print).not.toHaveBeenCalled()
  // Der Grund steht als Wort am Lauf (cli-aufrufe/08), nicht als bloßes Scheitern.
  expect(events.at(-1)).toEqual({ kind: 'failure', reason: 'flag-unknown' })
})

it('prüft ohne lesbare Hilfe nicht und startet', async () => {
  const { print } = await turnWith(['--unbekannt'], undefined)
  expect(print.mock.calls[0]?.[1]).toContain('--unbekannt')
})

it('fragt die Hilfe nicht ohne Zusatzargumente', async () => {
  const { askHelp, print } = await turnWith(undefined, HELP)
  expect(askHelp).not.toHaveBeenCalled()
  expect(print).toHaveBeenCalledOnce()
})
