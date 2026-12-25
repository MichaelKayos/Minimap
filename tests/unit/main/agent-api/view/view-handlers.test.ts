/**
 * Anwendungsfall 1 durch das Tor (agenten-zugriff/08): `view.windows` und `view.show` mit der echten Ansicht je Fenster
 * (`createViews`) und dem echten Register der Zugriffe. Welches Fenster gilt (Q11), jede Sichtbarkeit bis `tray`,
 * `no-window`, `outside-scope` und der Schalter „Seite mitsenden“ je Fenster (Q2).
 */
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { agentApiHandlers, createAccessRegister, createAgentApiGate } from '@src/main/agent-api'
import { KERNEL_OPERATIONS } from '@src/shared/agent-api/kernel-operations'
import { clientIdSchema, type Caller } from '@src/shared/agent-api/caller'
import { viewSnapshotSchema, type ViewReport, type ViewSubject } from '@src/shared/agent-api/view'
import { absolutePath, sessionIdSchema } from '@src/shared/brands'
import { de } from '@src/shared/i18n/de'
import { viewText } from '@src/shared/agent-api/view-text'
import { agentId } from '@tests/support/agent-api-example'
import { noEcsModel } from '@tests/fakes/ecs-model'
import { recordingEvents } from '@tests/fakes/event-sink'
import { fakeViewWindows, noShow } from '@tests/fakes/views'
import { noProposals } from '@tests/fakes/autopilot-proposals'
import { fakeWindowCapture } from '@tests/fakes/window-capture'

const U = absolutePath('/u')
const V = absolutePath('/v')
const clientId = v.parse(clientIdSchema, 'codex-1')
const ownAgent: Caller = { kind: 'minimap-agent', agentId, environment: U }
const codex: Caller = { kind: 'external', client: clientId, connection: 'mcp', environment: U }
const words = { page: de.sidebar.pageContext, status: de.status }
const file: ViewReport = { subject: { kind: 'file', entry: 'src/a.ts', line: 3 }, included: true }

function setup() {
  const windows = fakeViewWindows()
  const access = createAccessRegister({
    now: () => 1_000,
    timer: () => ({ dispose: () => {} }),
    events: recordingEvents(),
    platform: 'posix',
    preGranted: () => ({})
  })
  const handlers = agentApiHandlers({
    ...noShow,
    autopilots: noProposals,
    views: windows.views,
    capture: fakeWindowCapture().capture,
    ecsModel: noEcsModel,
    words: () => words
  })
  const gate = createAgentApiGate({ operations: KERNEL_OPERATIONS, handlers, access })
  const show = (caller: Caller, input: unknown = {}) => gate.answer({ operation: 'view.show', caller, input })
  return { ...windows, access, gate, show }
}

describe('view.show (agenten-zugriff/08)', () => {
  it('gibt die Ansicht des zuletzt fokussierten Fensters der Umgebung, strukturiert und als Text', async () => {
    const { views, open, show } = setup()
    const first = open(1, U)
    const second = open(2, U)
    views.changed(first, { subject: { kind: 'page', page: 'archive' }, included: true })
    views.changed(second, file)
    views.focused(first)
    views.focused(second)
    const text = 'Was ich gerade sehe:\nDatei · src/a.ts\nZeile 3'
    await expect(show(ownAgent)).resolves.toEqual({
      ok: true,
      value: {
        window: { kind: 'window', windowId: 'window-2' },
        environment: U,
        visibility: 'unfocused',
        observedAt: '2026-12-20T10:12:03.000Z',
        subject: file.subject,
        text
      },
      text
    })
    await expect(show(ownAgent, { window: 'window-1' })).resolves.toMatchObject({
      value: { window: { windowId: 'window-1' }, subject: { kind: 'page', page: 'archive' } }
    })
  })

  it.each([
    ['mit Fokus', { focused: true }, 'shown'],
    ['ohne Fokus', {}, 'unfocused'],
    ['minimiert', { minimized: true }, 'minimized'],
    ['im Tray', { visible: false }, 'tray']
  ] as const)('Sichtbarkeit %s: %s', async (_case, state, visibility) => {
    const { views, open, show } = setup()
    views.changed(open(1, U, state), file)
    await expect(show(ownAgent)).resolves.toMatchObject({ ok: true, value: { visibility } })
  })

  it('ohne Fenster der Umgebung und mit unbekannter Kennung no-window, ein Fenster einer anderen outside-scope', async () => {
    const { views, open, show } = setup()
    await expect(show(ownAgent)).resolves.toEqual({ reason: 'no-window' })
    views.changed(open(1, V), file)
    await expect(show(ownAgent)).resolves.toEqual({ reason: 'no-window' })
    await expect(show(ownAgent, { window: 'window-9' })).resolves.toEqual({ reason: 'no-window' })
    await expect(show(ownAgent, { window: 'window-1' })).resolves.toEqual({ reason: 'outside-scope' })
  })

  it('„Seite mitsenden“ aus: der eigene Agent bekommt no-access für dieses Fenster, ein anderes Fenster bleibt lesbar', async () => {
    const { views, open, show } = setup()
    views.changed(open(1, U), { ...file, included: false })
    views.changed(open(2, U), file)
    await expect(show(ownAgent, { window: 'window-1' })).resolves.toEqual({ reason: 'no-access' })
    await expect(show(ownAgent, { window: 'window-2' })).resolves.toMatchObject({ ok: true })
  })

  it('„Seite mitsenden“ aus: view.capture des eigenen Agenten ist no-access, ohne Anfrage; ohne Fenster fragt er an', async () => {
    const { views, open, gate, access } = setup()
    views.changed(open(1, U), { ...file, included: false })
    const capture = (window: string) => gate.answer({ operation: 'view.capture', caller: ownAgent, input: { window } })
    await expect(capture('window-1')).resolves.toEqual({ reason: 'no-access' })
    expect(access.overview(U).requests).toEqual([])
    await expect(capture('window-9')).resolves.toEqual({ reason: 'access-pending' })
  })

  it('ein fremder Client fragt erst an, mit erteiltem Zugriff liest er auch bei „Seite mitsenden“ aus', async () => {
    const { views, open, show, access } = setup()
    views.changed(open(1, U), { ...file, included: false })
    await expect(show(codex)).resolves.toEqual({ reason: 'access-pending' })
    access.grant({ kind: 'client', clientId }, U, 'view')
    await expect(show(codex)).resolves.toMatchObject({ ok: true, value: { subject: file.subject } })
  })

  it('das Schema der Antwort hat kein Feld für Inhalte und nimmt keins an', () => {
    expect(Object.keys(viewSnapshotSchema.entries).sort()).toEqual(
      ['environment', 'observedAt', 'panes', 'subject', 'text', 'visibility', 'window'].sort()
    )
    const value = {
      window: { kind: 'window', windowId: 'w' },
      environment: U,
      visibility: 'shown',
      observedAt: '2026-12-20T10:12:03.000Z',
      subject: { kind: 'file', entry: 'a.ts', content: 'geheim' },
      text: ''
    }
    expect(v.safeParse(viewSnapshotSchema, value).success).toBe(false)
  })
})

describe('text von view.show ist das Zitat des Composers (`viewText`, auch hinter `pageQuote`)', () => {
  const sessionId = v.parse(sessionIdSchema, 's1')
  const subjects: ViewSubject[] = [
    { kind: 'grid', counts: { running: 2, 'needs-you': 1 } },
    { kind: 'file', entry: 'src/a.ts', line: 3, selection: { from: 3, to: 5 } },
    { kind: 'diff', entry: 'src/a.ts', base: 'head' },
    { kind: 'session', sessionId, title: 'Suche bauen', status: 'needs-you' },
    { kind: 'shell', terminalId: 't1', title: 'Shell 1' },
    { kind: 'run', title: 'Review' },
    { kind: 'board', feature: 'suche', ticket: '03.md', filter: 'offen' },
    { kind: 'features', epic: 'Epic A' },
    { kind: 'review', path: 'feature/x' },
    { kind: 'worktree', path: null },
    { kind: 'page', page: 'workflows' }
  ]

  it.each(subjects.map((subject) => [subject.kind, subject] as const))('%s', async (_kind, subject) => {
    const { views, open, show } = setup()
    const panes: ViewSubject[] = [{ kind: 'run', title: 'Nebenan' }]
    views.changed(open(1, U), { subject, panes, included: true })
    const answer = await show(ownAgent)
    if (!('ok' in answer)) throw new Error(answer.reason)
    expect(answer.value).toMatchObject({ text: viewText(subject, panes, words) })
    expect(answer.text).toBe(viewText(subject, panes, words))
  })
})

describe('view.windows (agenten-zugriff/08)', () => {
  it('nennt die Fenster der Umgebung, das zuletzt fokussierte zuerst, ohne was sie zeigen', async () => {
    const { views, open, gate } = setup()
    const first = open(1, U)
    const second = open(2, U, { visible: false })
    views.changed(first, file)
    views.changed(second, file)
    views.changed(open(3, V), file)
    views.focused(second)
    views.focused(first)
    await expect(gate.answer({ operation: 'view.windows', caller: ownAgent, input: {} })).resolves.toEqual({
      ok: true,
      value: {
        windows: [
          {
            window: { kind: 'window', windowId: 'window-1' },
            visibility: 'unfocused',
            observedAt: '2026-12-20T10:12:03.000Z'
          },
          {
            window: { kind: 'window', windowId: 'window-2' },
            visibility: 'tray',
            observedAt: '2026-12-20T10:12:03.000Z'
          }
        ]
      }
    })
  })

  it('„Seite mitsenden“ aus: der eigene Agent sieht das Fenster nicht in der Liste, ein fremder Client mit Zugriff schon', async () => {
    const { views, open, gate, access } = setup()
    views.changed(open(1, U), file)
    views.changed(open(2, U), { ...file, included: false })
    const ids = async (caller: Caller) => {
      const answer = await gate.answer({ operation: 'view.windows', caller, input: {} })
      return 'ok' in answer
        ? (answer.value as { windows: { window: { windowId: string } }[] }).windows
            .map((one) => one.window.windowId)
            .sort()
        : answer
    }
    expect(await ids(ownAgent)).toEqual(['window-1'])
    access.grant({ kind: 'client', clientId }, U, 'view')
    expect(await ids(codex)).toEqual(['window-1', 'window-2'])
  })
})
