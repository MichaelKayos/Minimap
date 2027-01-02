/**
 * Anwendungsfall 2 durch das Tor (agenten-zugriff/10): Stufe Steuern, nur die eigene Umgebung, eine Nachricht an genau
 * das gemeinte Fenster, und seine Antwort als Ergebnis. Fremde Pfade erreichen das Fenster nie.
 */
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { agentApiHandlers, createAccessRegister, createAgentApiGate } from '@src/main/agent-api'
import { KERNEL_OPERATIONS } from '@src/shared/agent-api/kernel-operations'
import { clientIdSchema, type HeldCaller } from '@src/shared/agent-api/caller'
import type { SteerAction, SteerAnswer } from '@src/shared/agent-api/steering'
import { absolutePath } from '@src/shared/brands'
import { de } from '@src/shared/i18n/de'
import { noServices } from '@tests/fakes/agent-board'
import { noCatalog } from '@tests/fakes/agent-catalog'
import { agentId, owner } from '@tests/support/agent-api-example'
import { noProposals } from '@tests/fakes/autopilot-proposals'
import { noChats } from '@tests/fakes/own-chat'
import { windowlessCore } from '@tests/fakes/core-status'
import { noEcsModel } from '@tests/fakes/ecs-model'
import { recordingEvents } from '@tests/fakes/event-sink'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fakeViewWindows } from '@tests/fakes/views'
import { fakeWindowCapture } from '@tests/fakes/window-capture'

const U = absolutePath('/u')
const V = absolutePath('/v')
const TICKET = '.scratch/alpha/issues/01-a.md'
const agent: HeldCaller = { kind: 'minimap-agent', agentId, environment: U }
const clientId = v.parse(clientIdSchema, 'codex-1')
const codex: HeldCaller = { kind: 'external', client: clientId, connection: 'mcp', environment: U }
const words = { page: de.sidebar.pageContext, status: de.status }

function setup(answer: SteerAnswer | 'no-window' | 'unanswered' = 'shown') {
  const windows = fakeViewWindows()
  const steer = vi.fn(async (_windowId: string, _request: { action: SteerAction }) => answer)
  const access = createAccessRegister({
    now: () => 1_000,
    timer: () => ({ dispose: () => {} }),
    events: recordingEvents(),
    platform: 'posix',
    preGranted: () => ({})
  })
  const memory = memoryFiles({ 'src/a.ts': 'a', [TICKET]: '# A' })
  const files: Pick<typeof memory, 'resolve' | 'kind' | 'readBytes' | 'stat'> = {
    kind: memory.kind,
    readBytes: memory.readBytes,
    stat: memory.stat,
    resolve: async (environment, entry) =>
      entry === 'verweis.md'
        ? { kind: 'link', path: absolutePath('/u/verweis.md'), to: 'outside' }
        : memory.resolve(environment, entry)
  }
  const nameOf = vi.fn(() => 'n'.repeat(300))
  const resolve = vi.spyOn(files, 'resolve')
  const handlers = agentApiHandlers({
    ecsModel: noEcsModel,
    core: windowlessCore(),
    services: noServices,
    catalog: noCatalog,
    autopilots: noProposals,
    chats: noChats,
    views: windows.views,
    capture: fakeWindowCapture().capture,
    words: () => words,
    steering: { steer },
    files,
    nameOf
  })
  const gate = createAgentApiGate({ operations: KERNEL_OPERATIONS, handlers, access })
  const page = windows.open(1, U)
  windows.views.changed(page, { subject: { kind: 'page', page: 'archive' }, included: true })
  access.grant({ kind: 'agent', agentId }, U, 'control')
  const call = (operation: string, input: unknown = {}, caller = agent) => gate.answer({ operation, caller, input })
  const asOwner = (operation: string, input: unknown = {}) => gate.forWindow.answer({ operation, caller: owner, input })
  return { ...windows, access, asOwner, call, gate, nameOf, resolve, steer }
}

const CALLS: [string, object, SteerAction][] = [
  ['open.view', { view: 'board', feature: 'alpha' }, { kind: 'view', view: 'board', feature: 'alpha' }],
  ['open.view', { view: 'review', ticket: TICKET }, { kind: 'view', view: 'review', ticket: TICKET }],
  ['open.file', { file: 'src/a.ts', line: 3 }, { kind: 'file', file: 'src/a.ts', line: 3 }],
  ['open.ticket', { ticket: TICKET }, { kind: 'ticket', ticket: TICKET }],
  ['go.back', {}, { kind: 'back' }],
  ['view.highlight', { file: 'src/a.ts', line: 2 }, { kind: 'highlight', file: 'src/a.ts', line: 2 }],
  ['view.highlight', { ticket: TICKET }, { kind: 'highlight', ticket: TICKET }]
]

describe('Dem Menschen etwas zeigen (agenten-zugriff/10)', () => {
  it.each(CALLS)('%s %j geht als eine Aktion an das Fenster der Umgebung', async (operation, input, action) => {
    const { call, steer } = setup()
    await expect(call(operation, input)).resolves.toMatchObject({
      ok: true,
      value: { outcome: 'shown', window: { windowId: 'window-1' } }
    })
    expect(steer).toHaveBeenCalledTimes(1)
    expect(steer).toHaveBeenCalledWith('window-1', {
      action,
      caller: { holder: { kind: 'agent', agentId }, name: 'n'.repeat(200) }
    })
  })

  it('ein Vorschlag ist ein Ergebnis, kein Fehler', async () => {
    const { call } = setup('suggested')
    await expect(call('go.back')).resolves.toMatchObject({ ok: true, value: { outcome: 'suggested' } })
  })

  it('ohne die Stufe Steuern erreicht nichts das Fenster', async () => {
    const { call, steer, access } = setup()
    access.grant({ kind: 'client', clientId }, U, 'see')
    const answer = await call('open.file', { file: 'src/a.ts' }, codex)
    expect(answer).toHaveProperty('reason')
    expect(steer).not.toHaveBeenCalled()
  })

  it.each(['open.file', 'open.ticket', 'view.highlight', 'open.view'])(
    '%s: absoluter Pfad, `..` und ein Verweis nach außen sind outside-scope',
    async (operation) => {
      const { call, steer } = setup()
      const input = (path: string) => {
        if (operation === 'open.ticket') return { ticket: path }
        return operation === 'open.view' ? { view: 'review', ticket: path } : { file: path }
      }
      for (const path of ['/etc/passwd', 'C:\\Windows\\win.ini', '../v/a.ts', 'src/../../v/a.ts', 'verweis.md'])
        await expect(call(operation, input(path)), path).resolves.toMatchObject({ reason: 'outside-scope' })
      expect(steer).not.toHaveBeenCalled()
    }
  )

  it('eine fehlende Datei und ein Ordner sind not-found', async () => {
    const { call, steer } = setup()
    for (const file of ['src/fehlt.ts', 'src'])
      await expect(call('open.file', { file })).resolves.toMatchObject({ reason: 'not-found' })
    expect(steer).not.toHaveBeenCalled()
  })

  it('ein Fenster einer anderen Umgebung ist outside-scope, ohne Fenster no-window', async () => {
    const { call, open, views, steer } = setup()
    const other = open(2, V)
    views.changed(other, { subject: { kind: 'page', page: 'archive' }, included: true })
    await expect(call('go.back', { window: 'window-2' })).resolves.toMatchObject({ reason: 'outside-scope' })
    expect(steer).not.toHaveBeenCalled()
    await expect(setup('no-window').call('go.back')).resolves.toMatchObject({ reason: 'no-window' })
  })

  it('nennt nur Gründe der eigenen Operation; ohne Antwort operation-failed', async () => {
    await expect(setup('no-previous-view').call('go.back')).resolves.toMatchObject({ reason: 'no-previous-view' })
    await expect(setup('not-visible').call('view.highlight', { file: 'src/a.ts' })).resolves.toMatchObject({
      reason: 'not-visible'
    })
    await expect(setup('not-visible').call('go.back')).resolves.toMatchObject({ reason: 'operation-failed' })
    await expect(setup('unanswered').call('go.back')).resolves.toMatchObject({ reason: 'operation-failed' })
  })

  describe('Das Fenster (owner) bekommt no-access, vor Ziel und Zugriff und ohne Halter (agenten-zugriff/43, E268)', () => {
    it.each([
      ['open.view', { view: 'archive' }],
      ['open.view', { view: 'review', ticket: TICKET }],
      ['open.file', { file: 'src/a.ts' }],
      ['open.file', { file: 'src/fehlt.ts' }],
      ['open.file', { file: '../v/a.ts' }],
      ['open.session', { session: '11111111-1111-4111-8111-111111111111' }],
      ['open.ticket', { ticket: 'src/a.ts' }],
      ['go.back', {}],
      ['view.highlight', { ticket: TICKET }],
      ['view.highlight', { file: 'src/a.ts', line: 3 }]
    ])('%s %j', async (operation, input) => {
      const { access, asOwner, nameOf, open, resolve, steer, views } = setup()
      views.changed(open(2, V), { subject: { kind: 'page', page: 'archive' }, included: true })
      // Ein Fenster, das es nicht gibt, und eins einer anderen Umgebung verrieten sonst no-window und outside-scope.
      for (const window of [undefined, 'window-9', 'window-2'])
        await expect(asOwner(operation, { ...input, window })).resolves.toEqual({ reason: 'no-access' })
      for (const spy of [nameOf, resolve, steer]) expect(spy).not.toHaveBeenCalled()
      expect(access.overview(U).requests).toEqual([])
    })
  })

  it('unvollständige Eingaben erreichen das Fenster nicht', async () => {
    const { call, steer } = setup()
    const wrong: [string, object][] = [
      ['open.view', { view: 'board' }],
      ['open.view', { view: 'review' }],
      ['open.view', { view: 'page' }],
      ['open.view', { view: 'settings' }],
      ['view.highlight', {}],
      ['view.highlight', { file: 'src/a.ts', ticket: TICKET }],
      ['view.highlight', { ticket: TICKET, line: 2 }],
      ['view.highlight', { selector: '.button' }]
    ]
    for (const [operation, input] of wrong)
      await expect(call(operation, input), JSON.stringify(input)).resolves.toMatchObject({ reason: 'invalid-input' })
    expect(steer).not.toHaveBeenCalled()
  })
})
