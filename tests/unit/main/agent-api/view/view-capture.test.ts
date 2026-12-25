/**
 * `view.capture` durch das Tor (agenten-zugriff/09): der Blick mit der echten Ansicht je Fenster, dem echten Register
 * der Zugriffe und dem Ersatz der Aufnahme. Nur mit „Sehen“, `window-hidden` ohne Aufnahme, Gäste des Studios
 * zusammengesetzt oder `partial`, längste Kante 1568 px auch bei HiDPI, Grenze der Antwort, Werkzeug als nur lesend.
 */
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { agentApiHandlers, createAccessRegister, createAgentApiGate } from '@src/main/agent-api'
import { pngSize } from '@src/main/adapters/electron/guest-cdp'
import { KERNEL_OPERATIONS } from '@src/shared/agent-api/kernel-operations'
import { clientIdSchema, type Caller } from '@src/shared/agent-api/caller'
import { glanceSchema } from '@src/shared/agent-api/glance'
import { agentApiReply, agentApiTools } from '@src/shared/agent-api/mcp-face'
import type { ViewReport } from '@src/shared/agent-api/view'
import { absolutePath } from '@src/shared/brands'
import { de } from '@src/shared/i18n/de'
import { MCP_REPLY_MAX_BYTES } from '@src/shared/mcp/tool-content'
import { noProposals } from '@tests/fakes/autopilot-proposals'
import { agentId } from '@tests/support/agent-api-example'
import { noEcsModel } from '@tests/fakes/ecs-model'
import { recordingEvents } from '@tests/fakes/event-sink'
import { fakeViewWindows, noShow } from '@tests/fakes/views'
import { fakeWindowCapture, solidBitmap, type FakeWindow } from '@tests/fakes/window-capture'

const U = absolutePath('/u')
const V = absolutePath('/v')
const clientId = v.parse(clientIdSchema, 'codex-1')
const ownAgent: Caller = { kind: 'minimap-agent', agentId, environment: U }
const codex: Caller = { kind: 'external', client: clientId, connection: 'mcp', environment: U }
const words = { page: de.sidebar.pageContext, status: de.status }
const file: ViewReport = { subject: { kind: 'file', entry: 'src/a.ts', line: 3 }, included: true }
const hiDpi: FakeWindow = { width: 3262, height: 1958, scale: 2 }

function setup(windows: Record<number, FakeWindow> = { 1: hiDpi }) {
  const view = fakeViewWindows()
  const shots = fakeWindowCapture(windows)
  const access = createAccessRegister({
    now: () => 1_000,
    timer: () => ({ dispose: () => {} }),
    events: recordingEvents(),
    platform: 'posix',
    preGranted: () => ({})
  })
  const handlers = agentApiHandlers({
    ...noShow,
    views: view.views,
    autopilots: noProposals,
    capture: shots.capture,
    ecsModel: noEcsModel,
    words: () => words,
    now: () => new Date('2026-12-20T10:12:04Z')
  })
  const gate = createAgentApiGate({ operations: KERNEL_OPERATIONS, handlers, access })
  const glance = (caller: Caller = codex, input: unknown = {}) =>
    gate.answer({ operation: 'view.capture', caller, input })
  const see = () => access.grant({ kind: 'client', clientId }, U, 'see')
  return { ...view, ...shots, access, glance, see }
}

const decoded = (data: string) => new Uint8Array(Buffer.from(data, 'base64'))

describe('view.capture (agenten-zugriff/09)', () => {
  it('nur mit „Sehen“: ohne Erteilung fragt das Register an, mit nur „Ansicht“ no-access, aufgenommen wird nichts', async () => {
    const { views, open, glance, shots, access } = setup()
    views.changed(open(1, U), file)
    await expect(glance()).resolves.toEqual({ reason: 'access-pending' })
    access.grant({ kind: 'client', clientId }, U, 'view')
    await expect(glance()).resolves.toEqual({ reason: 'no-access' })
    await expect(glance(ownAgent)).resolves.toEqual({ reason: 'access-pending' })
    expect(shots).toEqual([])
  })

  it('gibt Ansicht, Zeit und Maße; HiDPI 3262 × 1958 wird 1568 × 941, das Bild als PNG daneben', async () => {
    const { views, open, glance, see, encoded } = setup()
    views.changed(open(1, U, { focused: true }), file)
    see()
    const answer = await glance()
    if (!('ok' in answer)) throw new Error(answer.reason)
    const text = 'Was ich gerade sehe:\nDatei · src/a.ts\nZeile 3'
    expect(answer.value).toEqual({
      window: { kind: 'window', windowId: 'window-1' },
      environment: U,
      visibility: 'shown',
      observedAt: '2026-12-20T10:12:03.000Z',
      subject: file.subject,
      text,
      capturedAt: '2026-12-20T10:12:04.000Z',
      image: { mimeType: 'image/png', width: 1568, height: 941 }
    })
    expect(v.safeParse(glanceSchema, answer.value).success).toBe(true)
    expect(answer.text).toBe(text)
    expect(encoded.map(({ size }) => size)).toEqual([{ width: 1568, height: 941 }])
    const [image] = answer.images ?? []
    expect(image?.mimeType).toBe('image/png')
    expect(pngSize(decoded(image?.data ?? ''))).toEqual({ width: 1568, height: 941 })
  })

  it('ein kleines Fenster bleibt in seiner Größe', async () => {
    const { views, open, glance, see } = setup({ 1: { width: 1200, height: 800, scale: 1 } })
    views.changed(open(1, U), file)
    see()
    await expect(glance()).resolves.toMatchObject({ value: { image: { width: 1200, height: 800 } } })
  })

  it.each([
    ['minimiert', { minimized: true }],
    ['im Tray', { visible: false }]
  ] as const)('%s: window-hidden, ohne die Aufnahme zu fragen', async (_case, state) => {
    const { views, open, glance, see, shots } = setup()
    views.changed(open(1, U, state), file)
    see()
    await expect(glance()).resolves.toEqual({ reason: 'window-hidden' })
    expect(shots).toEqual([])
  })

  it('setzt einen Gast des Studios an seine Stelle; fehlt sein Bild, nennt der Wert partial: [studio]', async () => {
    const guest = { bounds: { x: 2, y: 1, width: 3, height: 2 }, bitmap: solidBitmap(6, 4, [7, 7, 7, 255]) }
    const { views, open, glance, see, encoded, windows } = setup({
      1: { width: 20, height: 10, scale: 2, guests: [guest] }
    })
    views.changed(open(1, U), file)
    see()
    const whole = await glance()
    expect(whole).toMatchObject({ ok: true })
    expect(whole).not.toMatchObject({ value: { partial: expect.anything() } })
    const bitmap = encoded[0]?.bitmap
    const at = (x: number, y: number) => [...(bitmap?.data.subarray((y * 20 + x) * 4, (y * 20 + x) * 4 + 4) ?? [])]
    expect(at(4, 2)).toEqual([7, 7, 7, 255])
    expect(at(3, 2)).toEqual([1, 2, 3, 255])
    windows[1] = { width: 20, height: 10, scale: 2, guests: [{ ...guest, bitmap: undefined }] }
    await expect(glance()).resolves.toMatchObject({ ok: true, value: { partial: ['studio'] } })
  })

  it('scheitert die Aufnahme oder das Kodieren: capture-failed', async () => {
    const { views, open, glance, see, windows } = setup({ 1: { ...hiDpi, fails: true } })
    views.changed(open(1, U), file)
    see()
    await expect(glance()).resolves.toEqual({ reason: 'capture-failed' })
    windows[1] = hiDpi
    await expect(glance()).resolves.toMatchObject({ ok: true })
  })

  it('ein Bild über der Grenze der Antwort ist reply-too-large, im Tor und im Gesicht', async () => {
    const { views, open, glance, see, growPng } = setup()
    views.changed(open(1, U), file)
    see()
    growPng(MCP_REPLY_MAX_BYTES)
    await expect(glance()).resolves.toEqual({ reason: 'reply-too-large' })
    growPng(Math.floor((MCP_REPLY_MAX_BYTES * 3) / 4) - 100)
    const near = await glance()
    expect(near).toMatchObject({ ok: true })
    expect(agentApiReply(near)).toMatchObject({ isError: true, structured: { ok: false, reason: 'reply-too-large' } })
  })

  it('ohne Fenster no-window, ein Fenster einer anderen Umgebung outside-scope', async () => {
    const { views, open, glance, see } = setup()
    see()
    await expect(glance()).resolves.toEqual({ reason: 'no-window' })
    views.changed(open(1, V), file)
    await expect(glance(codex, { window: 'window-1' })).resolves.toEqual({ reason: 'outside-scope' })
  })

  it('„Seite mitsenden“ aus: der eigene Agent bekommt no-access, auch mit „Sehen“', async () => {
    const { views, open, glance, access } = setup()
    views.changed(open(1, U), { ...file, included: false })
    access.grant({ kind: 'agent', agentId }, U, 'see')
    await expect(glance(ownAgent)).resolves.toEqual({ reason: 'no-access' })
  })

  it('das Werkzeug view_capture ist nur lesend und hat Bild und Maße im Ausgabeschema', () => {
    const tool = agentApiTools(KERNEL_OPERATIONS).find((entry) => entry.name === 'view_capture')
    expect(tool?.annotations).toEqual({
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false
    })
    expect(JSON.stringify(tool?.outputSchema)).toContain('capturedAt')
  })
})
