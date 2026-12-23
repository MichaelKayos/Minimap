/**
 * Die Rückmeldung des Threads (cli-aufrufe/28, Q43): Codex muss `approvalPolicy` und `sandbox` genau so zurückmelden,
 * wie die Abbildung des Profils sie setzt (`codexThreadAnswer`); eine andere Antwort bricht ab wie vor dem Umzug.
 */
import { expect, it } from 'vitest'
import { bind } from '@src/main/adapters/codex/runtime'
import type { Rpc } from '@src/main/adapters/codex/rpc'
import { CODEX_THREAD_POLICY, codexThreadAnswer, codexThreadPolicy } from '@src/shared/cli-calls/codex'

const CODEX_THREAD_ANSWER = codexThreadAnswer(CODEX_THREAD_POLICY)

const cwd = 'C:/code'
const thread = { id: 'thread', modelProvider: 'openai_chatgpt_plan' }

function rpcAnswering(answer: object, sent: unknown[] = []): Rpc {
  const fake: Pick<Rpc, 'call' | 'claim'> = {
    call: async (_method, params) => {
      sent.push(params)
      return { value: answer }
    },
    claim: async () => true
  }
  return fake as Rpc
}

it('bindet den Thread nur mit der Rückmeldung aus dem Katalog', async () => {
  expect(await bind(rpcAnswering({ cwd, ...CODEX_THREAD_ANSWER, thread }), cwd)).toEqual({ value: 'thread' })
})

it.each([
  { approvalPolicy: 'on-request' },
  { sandbox: { type: 'workspaceWrite', networkAccess: false } },
  { sandbox: { type: 'readOnly', networkAccess: true } }
])('bricht mit einer anderen Rückmeldung ab: %j', async (other) => {
  expect(await bind(rpcAnswering({ cwd, ...CODEX_THREAD_ANSWER, ...other, thread }), cwd)).toEqual({
    reason: 'invalid-result'
  })
})

it('bindet den Thread mit Sandbox und Freigaben des Profils und prüft deren Rückmeldung (Q43)', async () => {
  const workspace = codexThreadPolicy('workspace', false)
  const sent: unknown[] = []
  const answer = { cwd, approvalPolicy: 'never', sandbox: { type: 'workspaceWrite', networkAccess: false }, thread }
  expect(await bind(rpcAnswering(answer, sent), cwd, undefined, false, workspace)).toEqual({ value: 'thread' })
  expect(sent[0]).toMatchObject({ sandbox: 'workspace-write', approvalPolicy: 'never' })
  expect(await bind(rpcAnswering({ cwd, ...CODEX_THREAD_ANSWER, thread }), cwd, undefined, false, workspace)).toEqual({
    reason: 'invalid-result'
  })
})
