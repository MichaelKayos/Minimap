/** Ein unterbrochener nativer Lauf bleibt an allen Zugängen ohne bestätigendes Fenster gesperrt. */
import { expect, it, onTestFinished, vi } from 'vitest'
import { createAgentApiGate, createClientTokens, createSessionTokens } from '@src/main/agent-api'
import { turnHandlers } from '@src/main/agent-api/sessions/turns'
import { nativePrompts } from '@src/main/app/workflow-native-delivery'
import { sessionsSend } from '@src/shared/agent-api/operations/native-turns'
import { memoryClientTokenFile } from '@tests/fakes/client-tokens'
import { fakePage } from '@tests/fakes/connection'
import { confirmedSession } from '@tests/fakes/session-service'
import { facesOver } from '@tests/support/agent-api-faces'
import { root, shareable } from '../remote-control/computer'
import { interrupted, register as open } from '../remote-control/interrupted-native'

async function restarted() {
  const { data, file, sessionId } = await interrupted()
  const register = open(file, 20)
  const { sessions, provider } = shareable({ data, sessionRegister: register })
  const resume = vi.spyOn(provider, 'resume')
  const begin = vi.spyOn(provider, 'start')
  const locked = () => {
    expect(register.read.get(sessionId)?.lifecycle).toBe('unclear')
    expect(resume).not.toHaveBeenCalled()
    expect(begin).not.toHaveBeenCalled()
  }
  locked()
  return { register, sessions, sessionId, locked }
}

async function clientsFor({ register, sessions }: Awaited<ReturnType<typeof restarted>>) {
  const gate = createAgentApiGate({
    operations: [sessionsSend] as const,
    handlers: turnHandlers({
      native: () => sessions,
      register,
      refresh: async () => undefined,
      history: async () => []
    }),
    access: {
      check: () => ({ ok: true, level: 'control' }),
      peek: () => ({ ok: true, level: 'control' }),
      onChange: () => ({ dispose() {} })
    }
  })
  const clients = createClientTokens({ file: memoryClientTokenFile(), endAllOf: vi.fn(), now: Date.now })
  await clients.load()
  const client = await clients.create('Test', root)
  if ('reason' in client) throw Error(client.reason)
  const cleanup: (() => unknown)[] = []
  onTestFinished(async () => {
    for (const end of cleanup.reverse()) await end()
  })
  const { facesOf } = await facesOver(gate, { clients, sessions: createSessionTokens() }, root, cleanup)
  return facesOf({ clientToken: client.token })
}

it('hält den Chat über CLI und beide MCP-Wege trotz Steuerrecht gesperrt', async () => {
  const state = await restarted()
  const faces = await clientsFor(state)
  const input = { session: state.sessionId, prompt: 'Weiter' }
  const deliver = vi.spyOn(state.sessions, 'sendTurn')
  const refused = { ok: false, reason: 'unavailable' }
  expect(await faces.cli('sessions.send', input)).toMatchObject(refused)
  expect(deliver).toHaveBeenCalledOnce()
  state.locked()
  for (const send of [faces.http, faces.stdio]) {
    deliver.mockClear()
    expect(await send('call-operation', { operation: 'sessions.send', input })).toMatchObject(refused)
    expect(deliver).toHaveBeenCalledOnce()
    state.locked()
  }
})

it('lässt einen Workflow den unklaren Auftrag auch mit bestätigter Wiederverwendung nicht fortsetzen', async () => {
  const { sessions, sessionId, locked } = await restarted()
  const workflow = nativePrompts(sessions, 'posix')
  const request = {
    environment: root,
    page: fakePage(1),
    prompt: 'Weiter',
    target: 'selected:' + sessionId,
    readOnly: false,
    reuse: { level: 'full' as const, nodeId: 'task', runId: 'run', invocationId: 1 },
    stillAllowed: async () => true
  }
  const item = workflow.find(request)
  if (!item) throw Error('Chat fehlt')
  expect(
    await workflow.reuse(
      item,
      request,
      request.prompt,
      () => true,
      async () => true
    )
  ).toEqual({ reason: 'fail' })
  locked()
})

it('trennt eine bestätigte Workflow-Nutzung vom Autopiloten und von der Klärung am Rechner', async () => {
  const { register, sessionId, locked } = await restarted()
  const send = (by: 'workflow' | 'autopilot') => register.commands.permits(by, 'sessions.send', sessionId, root, true)
  expect(send('workflow')).toBe(false)
  expect(send('autopilot')).toBe(false)
  locked()
  expect(await register.commands.settle(sessionId, confirmedSession())).toBe('clear')
  expect(send('workflow')).toBe(true)
  // Für native Chats hat der Autopilot auch nach einer Klärung keinen eigenen Fortsetzen-Weg.
  expect(send('autopilot')).toBe(false)
})

it('entfernt nach bestätigter Klärung den Hinweis aus der Sessionliste', async () => {
  const { register, sessions, sessionId } = await restarted()
  const shown = () => sessions.overview.list(root).sessions.find((row) => row.id === sessionId)
  expect(shown()?.unclear).toBe(true)
  expect(await register.commands.settle(sessionId, confirmedSession())).toBe('clear')
  expect(shown()?.status).toBe('ended')
  expect(shown()?.location).toBe('nowhere')
  expect(shown()?.unclear).toBeUndefined()
})
