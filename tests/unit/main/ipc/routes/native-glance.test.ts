import { sessionsStart } from '@src/shared/agent-api/operations/manage-sessions'
import { sessionCommands } from '@src/main/agent-api/sessions/commands'
/**
 * Verweis „Bild“ (agenten-zugriff/11): Erst beim Senden nimmt der Hauptprozess den Blick des Fensters auf, aus dem
 * die Nachricht kommt, und gibt ihn als Bild an den Anbieter; ohne Verweis fragt er die Aufnahme nicht.
 */
import { describe, expect, it, vi } from 'vitest'
import { createAgentApiGate } from '@src/main/agent-api'
import { turnHandlers } from '@src/main/agent-api/sessions/turns'
import { createSessionRegister } from '@src/main/sessions'
import {
  sessionsSend,
  sessionsInterrupt,
  sessionsSteer,
  sessionsAnswer
} from '@src/shared/agent-api/operations/native-turns'
import { windowGlance } from '@src/main/ipc/routes/agent-operations'
import { viewCapture } from '@src/shared/agent-api/operations/see-what-the-human-sees'
import { absolutePath } from '@src/shared/brands'
import { native, type NativeDraft } from '@src/shared/contract/native'
import { fakePage } from '@tests/fakes/connection'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { nativeComputer } from '../../remote-control/native-computer'
import { allRoutes } from './all-routes'
import { setup } from './native-harness'

const png = 'data:image/png;base64,iVBORw0KGgo='

/** Ein Anbieter, dessen Modelle Bilder annehmen. */
function seeingProvider() {
  const provider = fakeNativeProvider('wait')
  const capabilities = provider.capabilities.bind(provider)
  vi.spyOn(provider, 'capabilities').mockImplementation(async () => {
    const reply = await capabilities()
    if ('reason' in reply) return reply
    const { value } = reply
    return {
      value: {
        ...value,
        models: value.models.map((model) => ({ ...model, images: true })),
        features: { ...value.features, attachments: 'confirmed' as const }
      }
    }
  })
  return provider
}

function withGlance(shot: { value: string } | { reason: string }) {
  const provider = seeingProvider()
  const glance = vi.fn(async () => shot)
  const parts = setup(
    'wait',
    nativeAppData(),
    undefined,
    undefined,
    undefined,
    fakeNativeFolders(),
    undefined,
    provider,
    undefined,
    glance
  )
  return { ...parts, glance, start: vi.spyOn(provider, 'start') }
}

describe('Verweis „Bild“ an der Route (agenten-zugriff/11)', () => {
  it('nimmt den Blick des sendenden Fensters auf und gibt ihn dem Anbieter als Inhalt des Verweises', async () => {
    const { a, open, call, glance, start } = withGlance({ value: png })
    const draft = await open()
    const reply = await call(native.start, { ...draft, references: [{ kind: 'glance' }] }, a)
    expect(reply).not.toHaveProperty('reason')
    expect(glance).toHaveBeenCalledWith(a)
    expect(start).toHaveBeenCalledWith(expect.objectContaining({ contents: [{ index: 0, text: png }] }))
  })

  it('ohne Verweis „Bild“ fragt sie die Aufnahme nicht; scheitert die Aufnahme, ist der Start unavailable', async () => {
    const plain = withGlance({ value: png })
    await plain.call(native.start, await plain.open(), plain.a)
    expect(plain.glance).not.toHaveBeenCalled()
    const hidden = withGlance({ reason: 'window-hidden' })
    const draft = await hidden.open()
    expect(await hidden.call(native.start, { ...draft, references: [{ kind: 'glance' }] }, hidden.a)).toEqual({
      reason: 'unavailable'
    })
    expect(hidden.start).not.toHaveBeenCalled()
  })

  it('im Zusammenbau aller Routen kommt der Blick vom Tor, als Aufruf des sendenden Fensters (agenten-zugriff/43)', async () => {
    const provider = seeingProvider()
    const start = vi.spyOn(provider, 'start')
    const { a, sessions, registry } = nativeComputer({ provider })
    const image = { mimeType: 'image/png', data: png.split(',')[1]! }
    const register = createSessionRegister(
      { read: () => ({ ok: true, value: undefined }), update: () => ({ ok: true }) },
      { error: vi.fn() }
    )
    const gate = createAgentApiGate({
      operations: [sessionsStart, sessionsSend, sessionsInterrupt, sessionsSteer, sessionsAnswer] as const,
      handlers: {
        'sessions.start': sessionCommands()['sessions.start'],
        ...turnHandlers({
          register,
          native: () => sessions,
          history: async () => [],
          refresh: async () => {
            throw Error('Claude')
          }
        })
      },
      access: { check: vi.fn() }
    }).forWindow
    const answer = vi.fn(async (request: Parameters<typeof gate.answer>[0]) =>
      request.operation === viewCapture.id ? { ok: true, value: {}, images: [image] } : gate.answer(request)
    )
    const pass = {
      prepare: async (_item: unknown, draft: NativeDraft) => ({ draft, allowed: async () => true, settle: () => {} })
    }
    const settled = () => ({ dispose() {} })
    const { call } = allRoutes({
      nativeSessions: sessions,
      registry,
      agentGate: { answer, subscribe: vi.fn() },
      workContexts: { observe: async () => {}, onFacts: settled, onSettled: settled, gate: pass, sourceGate: pass }
    })
    const opened = await call(native.open, 'fake', a)
    if ('reason' in opened) throw new Error(opened.reason)
    const { sessionId } = opened.value.snapshot
    const root = absolutePath('/root')
    register.start({
      handle: sessionId,
      provider: 'fake',
      kind: 'native',
      holder: 'core',
      place: { environment: root, cwd: root }
    })
    const options = { model: 'm', effort: null, profile: 'read-only' as const }
    const references = [{ kind: 'glance' as const }]
    const reply = await call(native.start, { sessionId, commandId: 'one', options, references, prompt: 'Test' }, a)
    expect(reply).not.toHaveProperty('reason')
    const runId = start.mock.calls[0]![0].runId
    const question = {
      runId,
      actionId: 'a',
      requestId: 'q',
      subject: 'Weiter?',
      decision: 'reply' as const,
      text: 'Ja'
    }
    await call(native.steer, { sessionId, runId, text: 'Korrektur' }, a)
    await call(native.answer, { sessionId, ...question }, a)
    await call(native.interrupt, { sessionId, runId }, a)
    const throughWindow = (operation: string, input: object) => [
      expect.objectContaining({
        operation,
        caller: { kind: 'owner', window: a.id, environment: '/root' },
        input: { session: sessionId, ...input }
      })
    ]
    expect(answer.mock.calls).toEqual([
      [
        expect.objectContaining({
          operation: sessionsStart.id,
          caller: { kind: 'owner', window: a.id, environment: '/root' },
          input: { kind: 'native', provider: 'fake' }
        })
      ],
      [
        expect.objectContaining({
          operation: sessionsSend.id,
          caller: { kind: 'owner', window: a.id, environment: '/root' },
          input: { session: sessionId, commandId: 'one', prompt: 'Test' }
        })
      ],
      [
        {
          operation: viewCapture.id,
          caller: { kind: 'owner', window: a.id, environment: '/root' },
          input: { window: a.id }
        }
      ],
      throughWindow(sessionsSteer.id, { runId, prompt: 'Korrektur', references: [] }),
      throughWindow(sessionsAnswer.id, question),
      throughWindow(sessionsInterrupt.id, { runId })
    ])
    expect(start).toHaveBeenCalledWith(expect.objectContaining({ contents: [{ index: 0, text: png }] }))
  })

  it('eine Antwort des Tors ohne Bild ist capture-failed', async () => {
    const gate = { answer: async () => ({ ok: true, value: {} }) as const, subscribe: vi.fn() }
    const environment = absolutePath('/u')
    const glance = windowGlance({ gate, registry: { environmentOf: () => ({ path: environment, name: environment }) } })
    await expect(glance(fakePage(1))).resolves.toEqual({ reason: 'capture-failed' })
  })
})
