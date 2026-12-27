/**
 * Die Probe `agy --help` (cli-aufrufe/05, Q9) aus der Programmsuche (cli-aufrufe/49, `programs.test.ts`): Ein Zusatzargument, das die
 * Hilfe nicht nennt, startet keinen Turn (`flag-unknown`); ohne lesbare Hilfe ist es nicht prüfbar und startet.
 */
import { expect, it, vi } from 'vitest'
import { geminiTurns, type GeminiPrintRunner } from '@src/main/adapters/gemini-provider/turns'
import { agyCalls } from '@tests/fakes/agy-calls'
import type { TurnEvent, TurnInput } from '@src/shared/agent-provider'
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'

const HELP = 'Usage: agy [options]\n  --model <id>\n  --add-dir <path>\n  --print=<prompt>\n'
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
    calls: agyCalls({ help: askHelp, ...(extra && { stored: () => ({ extra }) }) }, print),
    access: async () => 'signed-in'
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
