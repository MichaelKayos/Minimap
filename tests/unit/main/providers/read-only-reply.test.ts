/**
 * Grenze der Prompts nur lesender Antworten über den Schutzsatz (cli-aufrufe/22): 60 000 UTF-8-Bytes wie bisher; was
 * darüber liegt, geht nicht an den Anbieter und heißt für Studio und Workflow-Assistent `too-large` (Entscheidung P6),
 * ebenso ein Turn, der den Prompt als zu groß ablehnt.
 */
import { CALL_REFUSALS } from '@src/shared/cli-calls/types'
import { expect, it, vi } from 'vitest'
import type { TurnEvent } from '@src/shared/agent-provider'
import { absolutePath } from '@src/shared/brands'
import { readOnlyReply } from '@src/main/providers/read-only-reply'
import { replyCapture } from '@tests/unit/main/prompts/recordings/reply-capture'

const send = async (prompt: string) => {
  const { ports, prompts } = replyCapture()
  const result = await readOnlyReply(
    ports,
    absolutePath('/projekt'),
    'studio-research',
    prompt,
    new AbortController().signal
  )
  return { result, prompts }
}

it('nimmt einen Prompt von genau 60 000 Bytes, gemessen in UTF-8', async () => {
  const prompt = 'ö'.repeat(30_000)
  const { result, prompts } = await send(prompt)
  expect(result).toEqual({ body: '{}' })
  expect(prompts).toEqual([prompt])
})

it('weist einen Prompt über 60 000 Bytes ab, ohne den Anbieter zu fragen', async () => {
  const { result, prompts } = await send('ö'.repeat(30_000) + 'x')
  expect(result).toEqual({ reason: 'too-large' })
  expect(prompts).toEqual([])
})

it('gibt too-large des Turns als eigenen Grund weiter, nicht als failed', async () => {
  const { ports } = replyCapture()
  ports.provider.turns.startTurn = async function* (): AsyncGenerator<TurnEvent> {
    yield { kind: 'failure', reason: 'too-large' }
  }
  const signal = new AbortController().signal
  const result = await readOnlyReply(ports, absolutePath('/projekt'), 'studio-research', 'Frage', signal)
  expect(result).toEqual({ reason: 'too-large' })
})

it('lässt Steuerzeichen, die JSON stehen lässt, wie bisher durch: geprüft wird nur die Grenze', async () => {
  const prompt = JSON.stringify({ idea: 'Notiz\u0085ablegen' })
  const { result, prompts } = await send(prompt)
  expect(result).toEqual({ body: '{}' })
  expect(prompts).toEqual([prompt])
})

it.each([
  ...CALL_REFUSALS.map((reason) => [reason, reason] as const),
  ['signed-out', 'auth'],
  ['timeout', 'failed']
] as const)(
  'gibt %s des Turns als %s an Studio und Assistent weiter, ohne die Anmeldung vorher zu prüfen (cli-aufrufe/53)',
  async (failure, reason) => {
    const { ports } = replyCapture()
    const authStatus = vi.fn(async () => 'signed-out' as const)
    const turns = {
      async *startTurn(): AsyncGenerator<TurnEvent> {
        yield { kind: 'failure', reason: failure }
      }
    }
    const signal = new AbortController().signal
    const own = { ...ports, provider: { authStatus, turns } }
    expect(await readOnlyReply(own, absolutePath('/projekt'), 'studio-research', 'Frage', signal)).toEqual({ reason })
    expect(authStatus).not.toHaveBeenCalled()
  }
)
