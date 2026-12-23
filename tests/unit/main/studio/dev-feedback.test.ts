/**
 * `dev_feedback` (agent-driven-interactions/63) am echten Gateway mit echtem Dev-Browser: nur gesendete Hinweise an
 * die eigene Session, über den Cursor der Bindung, mit festen Nummern; eine fremde Bindung sieht keinen. Journal und
 * Rückmeldungen sind Testdaten, keine echte Session.
 */
import { describe, expect, it } from 'vitest'
import { createDevBrowser } from '@src/main/studio/dev-browser'
import { createDevFeedback } from '@src/main/studio/dev-feedback'
import { createDevVersions, versionKey } from '@src/main/studio/dev-versions'
import { createToolGateway } from '@src/main/studio/tool-gateway'
import type { AbsolutePath, SessionId } from '@src/shared/brands'
import { pathPlatformFor } from '@src/shared/path-containment'
import type { HandoffRecord } from '@src/shared/studio/handoff'
import type { NoteEntry } from '@src/shared/studio/note'
import { sid } from '../../../fakes/session-id'

const env = '/projekt' as AbsolutePath
const proto = 'pr-01m9fht620fjwa6c2v'
const sessionA = sid('aaaaaaaa-1111-4111-8111-111111111111')
const sessionB = sid('bbbbbbbb-2222-4222-8222-222222222222')
const SECRET_DRAFT = 'Entwurf, noch nicht gesendet'

/** Eine Studio-ID mit laufender Nummer (18 Zeichen nach dem Präfix). */
const noteId = (n: number) => `an-01m9j631vryj1t${String(n).padStart(4, '0')}`.replace(/[ilou]/g, '0')

function note(n: number, extra: Partial<NoteEntry> = {}): NoteEntry {
  return {
    kind: 'editable',
    file: `${noteId(n)}.md`,
    version: `v${n}`,
    id: noteId(n),
    prototype: proto,
    createdAt: new Date(10_000 + n * 1000).toISOString(),
    revision: 1,
    route: '/kunden',
    viewport: { width: 390, height: 844 },
    review: 'open',
    targets: [{ role: 'button', name: `Knopf ${n}`, testId: `k${n}` }],
    comment: `Hinweis ${n}`,
    ...extra
  } as NoteEntry
}

const record = (id: string, session: SessionId, notes: string[], state: HandoffRecord['state']): HandoffRecord => ({
  id,
  prototype: proto,
  session,
  notes,
  state,
  path: `.minimap/studio/handoffs/${id}.md`,
  where: 'window',
  updatedAt: '2026-12-12T10:00:00.000Z'
})

function rig() {
  let counter = 0
  let now = 50_000
  const notes: NoteEntry[] = Array.from({ length: 22 }, (_, i) => note(i + 1))
  notes[21] = note(22, { comment: SECRET_DRAFT })
  const sent = notes.slice(0, 21).map(({ id }) => id!)
  const records: HandoffRecord[] = [
    record('ho-01m9j8wh4r6m9wcn30', sessionA, sent.slice(0, 10), 'sent'),
    record('ho-01m9j8wh4r6m9wcn31', sessionA, sent.slice(10), 'sent'),
    // Der Entwurf: in einem wartenden Auftrag, nie gesendet.
    record('ho-01m9j8wh4r6m9wcn32', sessionA, [notes[21]!.id!], 'waiting')
  ]
  const versions = createDevVersions(() => now)
  const feedback = createDevFeedback({ journal: { of: () => records }, notes: async () => notes, versions })
  const gateway = createToolGateway({
    now: () => 1_000,
    token: () => `token-${++counter}`,
    platform: pathPlatformFor('linux'),
    pidOf: async () => undefined,
    report: async () => ({ ok: true }),
    dev: (grant, tool, input) => dev.call(grant, tool, input),
    connectionEnded: (grant) => dev.ended(grant)
  })
  const dev = createDevBrowser({
    sources: { sessionTarget: async () => ({ prototypeId: proto, source: { kind: 'file', path: 'docs/a.html' } }) },
    show: async () => ({ ok: true }),
    approvals: gateway,
    feedback,
    versions
  })
  async function connect(session: SessionId) {
    const { token, grant } = gateway.issue({ key: `k-${session}`, environment: env, root: env, session })
    const peer = gateway.connect()
    await peer.receive({ id: 0, op: 'redeem', token, pid: 2, ppid: 1, cwd: env })
    const call = (tool: string, input: unknown = {}) => peer.receive({ id: 1, op: 'call', tool, input })
    return { grant, peer, call }
  }
  return { connect, records, notes, versions, advance: (ms: number) => (now += ms) }
}

type Page = { result: { view: string; feedback: { id: number; note: string; text: string }[]; more: boolean } }
const idsOf = (answer: unknown) => (answer as Page).result.feedback.map(({ id }) => id)

describe('dev_feedback: gesendete Hinweise per Cursor (agent-driven-interactions/63)', () => {
  it('21 gesendete und ein Entwurf: after=0 liefert 20, danach genau einen; dieselbe Seite dieselben IDs', async () => {
    const { connect } = rig()
    const a = await connect(sessionA)
    expect(await a.call('dev_feedback')).toEqual({ id: 1, reason: 'no-view' })
    await a.call('open_dev_browser')
    const first = await a.call('dev_feedback', { after: 0 })
    expect(idsOf(first)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1))
    expect((first as Page).result.more).toBe(true)
    const second = await a.call('dev_feedback', { after: 20 })
    expect(idsOf(second)).toEqual([21])
    expect((second as Page).result.more).toBe(false)
    expect(await a.call('dev_feedback', { after: 0 })).toEqual(first)
    expect(await a.call('dev_feedback', { after: 21 })).toMatchObject({ result: { feedback: [], more: false } })
    // Der Entwurf kommt nie heraus.
    expect(JSON.stringify([first, second])).not.toContain(SECRET_DRAFT)
  })

  it('Fassung, Ansicht, Anker und Breite bleiben dem Hinweis zugeordnet, auch nach einer neuen Fassung', async () => {
    const { connect, notes, versions } = rig()
    const a = await connect(sessionA)
    const opened = (await a.call('open_dev_browser')) as { result: { view: string } }
    const before = await a.call('dev_feedback', { after: 20 })
    expect(before).toMatchObject({
      result: {
        view: opened.result.view,
        feedback: [
          {
            id: 21,
            note: notes[20]!.id,
            view: opened.result.view,
            version: 1,
            route: '/kunden',
            width: 390,
            anchor: { kind: 'elements', targets: [{ role: 'button', name: 'Knopf 21', testId: 'k21' }] },
            text: 'Hinweis 21'
          }
        ]
      }
    })
    // Neue Fassung übernommen, Rückmeldung danach geändert: Der vergebene Hinweis bleibt, wie er war.
    const key = versionKey(a.grant.id, notes[0]!.prototype!)
    versions.advance(key, 'sha-2')
    versions.adopt(key, 2)
    Object.assign(notes[20]!, { comment: 'später geändert', viewport: { width: 1280, height: 800 } })
    expect(await a.call('dev_feedback', { after: 20 })).toEqual(before)
  })

  it('eine fremde Bindung sieht keinen Hinweis', async () => {
    const { connect } = rig()
    const a = await connect(sessionA)
    const b = await connect(sessionB)
    await a.call('open_dev_browser')
    await b.call('open_dev_browser')
    expect(await b.call('dev_feedback', { after: 0 })).toMatchObject({ result: { feedback: [], more: false } })
    // Die Ansicht der anderen Bindung ist nicht abrufbar.
    expect(await b.call('dev_feedback', { view: 'dv-1' })).toEqual({ id: 1, reason: 'no-view' })
  })

  it('ein neu gesendeter Hinweis bekommt die nächste Nummer; ein Hinweis ohne Ziel bleibt ungeklärt', async () => {
    const { connect, records, notes } = rig()
    const a = await connect(sessionA)
    await a.call('open_dev_browser')
    await a.call('dev_feedback')
    notes[21] = note(22, { comment: 'jetzt gesendet', targets: undefined })
    records[2] = { ...records[2]!, state: 'sent' }
    expect(await a.call('dev_feedback', { after: 21 })).toMatchObject({
      result: { feedback: [{ id: 22, text: 'jetzt gesendet', anchor: { kind: 'unclear' } }] }
    })
  })

  it('Ende der Bindung: Cursor und Nummern enden mit ihr', async () => {
    const { connect } = rig()
    const a = await connect(sessionA)
    await a.call('open_dev_browser')
    await a.call('dev_close')
    expect(await a.call('dev_feedback')).toEqual({ id: 1, reason: 'no-view' })
  })
})
