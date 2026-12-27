/** Die Züge der Assistenten im Standardkonto des Ordners (mehrere-konten/08). */
import { parse } from 'valibot'
import { expect, it, vi } from 'vitest'
import type { AgentTurns } from '@src/main/ports/agent-provider'
import { accountTurns } from '@src/main/providers'
import type { TurnEvent, TurnInput } from '@src/shared/agent-provider'
import { absolutePath } from '@src/shared/brands'
import { instanceId, type InstanceId } from '@src/shared/sessions/provider-target'

const arbeit = parse(instanceId, 'claude:arbeit')

function setup(standard: InstanceId | undefined) {
  const started: string[] = []
  const known = ['claude', arbeit]
  const agentOf = (id: string) =>
    known.includes(id)
      ? {
          turns: {
            async *startTurn(): AsyncGenerator<TurnEvent> {
              started.push(id)
              yield { kind: 'result', decision: { kind: 'no_reply' } }
            }
          }
        }
      : undefined
  const of = vi.fn(() => standard)
  const policy = {
    turns: vi.fn((turns: AgentTurns) => turns),
    accountStop: vi.fn<() => 'account-off' | undefined>(() => undefined)
  }
  const turns = accountTurns({ of }, agentOf, policy)
  async function run() {
    const events: TurnEvent[] = []
    const input = { cwd: absolutePath('/projekt') } as TurnInput
    for await (const event of turns.startTurn(input, new AbortController().signal)) events.push(event)
    return events
  }
  return { run, started, of, policy }
}

it('beginnt nicht in einem Konto, das im Projekt aus ist (mehrere-konten/18)', async () => {
  const { run, started, policy } = setup(arbeit)
  policy.accountStop.mockReturnValue('account-off')
  expect(await run()).toEqual([{ kind: 'failure', reason: 'account-off' }])
  expect(started).toEqual([])
})

it('läuft im Standardkonto und prüft die Regel für dieses', async () => {
  const { run, started, of, policy } = setup(arbeit)
  expect(await run()).toEqual([{ kind: 'result', decision: { kind: 'no_reply' } }])
  expect(started).toEqual([arbeit])
  expect(of).toHaveBeenCalledWith('/projekt')
  expect(policy.turns).toHaveBeenCalledWith(expect.anything(), arbeit)
})

it.each([
  ['entfernt', parse(instanceId, 'claude:weg')],
  ['nicht lesbar', undefined]
])('beginnt nicht, wenn es %s ist, und weicht nicht aus', async (_name, standard) => {
  const { run, started } = setup(standard)
  expect(await run()).toEqual([{ kind: 'failure', reason: 'account-missing' }])
  expect(started).toEqual([])
})
