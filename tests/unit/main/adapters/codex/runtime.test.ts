/**
 * Die Rückmeldung des Threads (cli-aufrufe/28, Q43): Codex muss `approvalPolicy` und `sandbox` genau so zurückmelden,
 * wie die Abbildung des Profils sie setzt (`codexThreadAnswer`); eine andere Antwort bricht ab wie vor dem Umzug.
 */
import { expect, it } from 'vitest'
import { bind } from '@src/main/adapters/codex/runtime'
import { absolutePath } from '@src/shared/brands'
import type { Rpc } from '@src/main/adapters/codex/rpc'
import { CODEX_THREAD_POLICY, codexThreadAnswer, codexThreadPolicy } from '@src/shared/cli-calls/codex'

const CODEX_THREAD_ANSWER = codexThreadAnswer(CODEX_THREAD_POLICY)

const cwd = absolutePath('C:/code')
const thread = { id: 'thread', modelProvider: 'openai_chatgpt_plan' }

function rpcAnswering(answer: object, sent: unknown[] = [], minimap?: Rpc['minimap']): Rpc {
  const fake: Pick<Rpc, 'call' | 'claim' | 'minimap'> = {
    minimap,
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

it.each([undefined, 'alt'])(
  'nennt minimap im config des Threads, neu wie fortgesetzt (%s); ohne Server kein config',
  async (id) => {
    const answer = { cwd, ...CODEX_THREAD_ANSWER, thread: { ...thread, id: id ?? 'thread' } }
    const minimap = {
      server: { command: 'minimap', args: ['--minimap-mcp-server=minimap'] },
      variables: { MINIMAP_AGENT_TOKEN: 'mma_x', MINIMAP_AGENT_DOOR: 'tuer' }
    }
    const sent: object[] = []
    await bind(rpcAnswering(answer, sent, minimap), cwd, id)
    expect(sent[0]).toMatchObject({
      config: {
        mcp_servers: {
          minimap: {
            ...minimap.server,
            ...{ env: minimap.variables, cwd, enabled: true, default_tools_approval_mode: 'approve' }
          }
        }
      }
    })
    await bind(rpcAnswering(answer, sent), cwd, id)
    expect(sent[1]).not.toHaveProperty('config')
  }
)
