// Ticket 31: Prüfstände vergleichen und den Folgeauftrag über den Schreibweg aus 38 vorbereiten. Über echten Controller
// und Übernahme mit Dateien im Speicher: Der Vergleich liest zwei gemerkte Fassungen; die Vorschau schreibt nichts und
// legt kein Ereignis an; Abbruch, veralteter Stand und doppelter Versand erzeugen keine ungewollte Datei; die
// bestätigte Fassung steht als Ereignis `request` (`report_ticket`) im Verlauf.
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { createDocumentAdoption } from '@src/main/interaction-frame/document-adoption'
import { createReportFollowUp } from '@src/main/interaction-frame'
import { createStoredController } from '@src/main/interaction-mcp'
import type { AbsolutePath, EntryPath } from '@src/shared/brands'
import { de } from '@src/shared/i18n/de'
import { eventIdFrom, interactionIdFrom, type InteractionEventId } from '@src/shared/interactions/ids'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import { refuse } from '@src/shared/interactions/reasons'
import { memoryFiles } from '../../../fakes/memory-files'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { sessionA } from '../interaction-mcp/harness'

const T0 = Date.parse('2026-12-20T10:00:00Z')
const ENV = '/projekt'
const TICKET = '.scratch/mcp/issues/62-folgeauftrag.md' as EntryPath
const I1 = interactionIdFrom('i1')!
const eid = (text: string): InteractionEventId => eventIdFrom(text)!
const caller = { environmentId: ENV, principal: 'claude', sessionId: sessionA, runId: 'run-1' }
const decoder = new TextDecoder()

const first = {
  type: 'report',
  title: 'MCP im Code prüfen',
  revision: 'r1',
  ticket: TICKET,
  findings: [
    { id: 'server', text: 'Die Serverliste ist leer', source: 'src/request.ts:54', next: 'Server übergeben' },
    { id: 'init', text: 'Die Initialisierung prüft nichts', source: 'src/init.ts' },
    { id: 'live', text: 'Kein Live-Test', unverified: true }
  ],
  checks: [{ id: 'start', requirement: 'Der Start übergibt den Server', test: 'request.test.ts', result: 'failed' }]
}

const second = {
  ...first,
  revision: 'r2',
  findings: [first.findings[1], { id: 'docs', text: 'Die Doku fehlt', unverified: true }],
  checks: [{ ...first.checks[0], result: 'passed' }],
  rechecked: [{ id: 'server', check: 'start' }]
}

async function started(before?: string) {
  let events = 0
  const controller = createStoredController(
    { now: () => T0, newId: () => I1, newEventId: () => eid(`c${++events}`) },
    memoryInteractionStore(() => T0).store
  )
  const tool = (raw: unknown) =>
    controller.call(caller, v.parse(interactionRequestSchema, raw), new AbortController().signal)
  await tool({ tool: 'create_interaction', input: { requestKey: 'k1', content: first } })
  const files = memoryFiles(before === undefined ? { '.scratch/mcp/issues/01-alt.md': '' } : { [TICKET]: before })
  const writes: string[] = []
  // Zählt jeden Schreibversuch, auch einen, den der Port ablehnt.
  const update = ((environment: AbsolutePath, entry: EntryPath, change: never, options: never) => {
    writes.push(entry)
    return files.update(environment, entry, change, options)
  }) as typeof files.update
  const adoption = createDocumentAdoption({
    files: { readText: files.readText, update },
    words: () => de.interactions.adoption.record,
    reportWords: () => de.interactions.report.record
  })
  const followUp = createReportFollowUp({ adoption, controller, now: () => T0 })
  const interaction = () => controller.book().interactions[I1]!
  const text = () => {
    const bytes = files.contents().get(TICKET)
    return bytes && decoder.decode(bytes)
  }
  const tickets = () =>
    interaction().events.filter((event) => event.kind === 'request' && event.payload.action === 'report_ticket')
  return { controller, tool, files, writes, followUp, interaction, text, tickets }
}

const picks = [{ id: 'live' }, { id: 'server', note: 'Vor dem Release' }]
const request = (version = 1, eventId = 'e1') => ({ version, eventId: eid(eventId), picks })

describe('Vergleich zweier Stände', () => {
  it('trennt die Zustände und benennt den Prüfumfang aus zwei gemerkten Fassungen', async () => {
    const app = await started()
    await app.tool({
      tool: 'update_interaction',
      input: { requestKey: 'u1', interactionId: 'i1', baseVersion: 1, content: second }
    })
    const result = app.followUp.compare(app.interaction(), 1)
    if ('reason' in result) throw new Error(result.reason)
    expect(result.comparison.earlier).toEqual({ version: 1, revision: 'r1' })
    expect(result.comparison.later).toEqual({ version: 2, revision: 'r2' })
    expect(result.comparison.findings.map(({ id, state }) => [id, state])).toEqual([
      ['init', 'unchanged'],
      ['docs', 'new'],
      ['server', 'fixed'],
      ['live', 'not_rechecked']
    ])
    expect(result.comparison.scope.ranLaterOnly).toEqual([])
  })

  it('weist die gezeigte und eine unbekannte Fassung ab', async () => {
    const app = await started()
    expect(app.followUp.compare(app.interaction(), 1)).toEqual({ reason: 'invalid_input', path: '/version' })
    expect(app.followUp.compare(app.interaction(), 7)).toEqual({ reason: 'invalid_input', path: '/version' })
  })
})

describe('Folgeauftrag: Vorschau und Bestätigung', () => {
  it('zeigt Ziel und Fassung, nur die gewählten Befunde mit Revision und Anmerkung, und schreibt nichts', async () => {
    const app = await started()
    const preview = await app.followUp.preview(app.interaction(), request())
    if ('reason' in preview) throw new Error(preview.reason)
    expect(preview).toMatchObject({ kind: 'ticket', path: TICKET, version: 1, fileVersion: null, adopted: false })
    const added = preview.diff.hunks.flatMap((hunk) => hunk.lines.map((line) => line.text)).join('\n')
    expect(added).toContain('Folgeauftrag aus Bericht „MCP im Code prüfen“')
    expect(added).toContain('Aus Version 1, Stand r1')
    expect(added).toContain('**server** Die Serverliste ist leer (Stand r1)')
    expect(added).toContain('Anmerkung: Vor dem Release')
    expect(added).toContain('**live** Kein Live-Test (Stand r1)')
    expect(added).toContain('Ungeprüft, ohne Beleg')
    expect(added).not.toContain('init')
    // Abbrechen heißt: keine weitere Anfrage. Die Vorschau allein hinterlässt weder Datei noch Ereignis.
    expect(app.writes).toEqual([])
    expect(app.text()).toBeUndefined()
    expect(app.tickets()).toEqual([])
  })

  it('schreibt nach Bestätigung genau einen Abschnitt und hält die bestätigte Fassung im Verlauf fest', async () => {
    const app = await started()
    const preview = await app.followUp.preview(app.interaction(), request())
    if ('reason' in preview) throw new Error(preview.reason)
    const done = await app.followUp.confirm(app.interaction(), { ...request(), fileVersion: preview.fileVersion })
    expect(done).toEqual({ written: true, eventId: 'e1' })
    expect(app.text()).toContain('<!-- minimap:interaction:i1 -->')
    expect(app.tickets()).toEqual([
      expect.objectContaining({
        version: 1,
        payload: {
          action: 'report_ticket',
          data: {
            revision: 'r1',
            path: TICKET,
            findings: [
              { id: 'server', revision: 'r1', note: 'Vor dem Release' },
              { id: 'live', revision: 'r1' }
            ]
          }
        }
      })
    ])
    expect(app.interaction().state).toBe('published')
  })

  it('doppelter Versand, auch mit neuer eventId: kein zweiter Abschnitt, kein zweites Ereignis', async () => {
    const app = await started('# 62: Folgeauftrag\n')
    const preview = await app.followUp.preview(app.interaction(), request())
    if ('reason' in preview) throw new Error(preview.reason)
    const confirm = (eventId: string) =>
      app.followUp.confirm(app.interaction(), { ...request(1, eventId), fileVersion: preview.fileVersion })
    expect(await confirm('e1')).toEqual({ written: true, eventId: 'e1' })
    expect(await confirm('e1')).toEqual({ written: false, eventId: 'e1' })
    expect(await confirm('e2')).toEqual({ written: false, eventId: 'e1' })
    expect(app.text()?.match(/<!-- minimap:interaction:i1 -->/g)).toHaveLength(1)
    expect(app.text()).toMatch(/^# 62: Folgeauftrag\n/)
    expect(app.tickets()).toHaveLength(1)
  })

  // Review A13: Scheitert das Ereignis nach dem Schreiben, steht der Abschnitt schon da; die Wiederholung schreibt ihn
  // nicht noch einmal und legt das Ereignis genau einmal an.
  it('Ereignis scheitert nach dem Schreiben: Grund, ein Abschnitt; die Wiederholung legt das Ereignis einmal an', async () => {
    const app = await started('# 62: Folgeauftrag\n')
    const preview = await app.followUp.preview(app.interaction(), request())
    if ('reason' in preview) throw new Error(preview.reason)
    vi.spyOn(app.controller, 'submit').mockReturnValueOnce(refuse('unavailable'))
    const confirm = () => app.followUp.confirm(app.interaction(), { ...request(), fileVersion: preview.fileVersion })
    expect(await confirm()).toEqual({ reason: 'unavailable' })
    expect(app.text()?.match(/<!-- minimap:interaction:i1 -->/g)).toHaveLength(1)
    expect(app.tickets()).toEqual([])
    expect(app.interaction().state).toBe('published')
    expect(await confirm()).toEqual({ written: false, eventId: 'e1' })
    expect(app.text()?.match(/<!-- minimap:interaction:i1 -->/g)).toHaveLength(1)
    expect(app.tickets()).toHaveLength(1)
  })

  it('A, dann A und B, dann wieder A: jeder Wechsel ist ein neuer Auftrag, und der Abschnitt zeigt den letzten', async () => {
    const app = await started('# 62: Folgeauftrag\n')
    const send = async (list: typeof picks, eventId: string) => {
      const input = { version: 1, eventId: eid(eventId), picks: list }
      const shown = await app.followUp.preview(app.interaction(), input)
      if ('reason' in shown) throw new Error(shown.reason)
      expect(shown.adopted).toBe(false)
      return app.followUp.confirm(app.interaction(), { ...input, fileVersion: shown.fileVersion })
    }
    expect(await send([{ id: 'live' }], 'e1')).toEqual({ written: true, eventId: 'e1' })
    expect(await send([{ id: 'live' }, { id: 'init' }], 'e2')).toEqual({ written: true, eventId: 'e2' })
    expect(await send([{ id: 'live' }], 'e3')).toEqual({ written: true, eventId: 'e3' })
    expect(app.text()).not.toContain('**init**')
    expect(app.text()?.match(/<!-- minimap:interaction:i1 -->/g)).toHaveLength(1)
    expect(app.tickets().map((event) => event.eventId)).toEqual(['e1', 'e2', 'e3'])
  })

  it('veralteter Stand der Datei: conflict ohne Schreiben und ohne Ereignis; die neue Vorschau zeigt ihn', async () => {
    const app = await started('# 62: Folgeauftrag\n')
    const preview = await app.followUp.preview(app.interaction(), request())
    if ('reason' in preview) throw new Error(preview.reason)
    await app.files.writeText(ENV as AbsolutePath, TICKET, '# 62: Von außen\n', 'any')
    const done = await app.followUp.confirm(app.interaction(), { ...request(), fileVersion: preview.fileVersion })
    expect(done).toEqual({ reason: 'conflict', path: '/fileVersion' })
    expect(app.text()).toBe('# 62: Von außen\n')
    expect(app.tickets()).toEqual([])
    const again = await app.followUp.preview(app.interaction(), request())
    expect(again).toMatchObject({ adopted: false, fileVersion: expect.any(String) })
  })

  it('veraltete Fassung des Berichts: conflict ohne Datei und ohne Ereignis', async () => {
    const app = await started()
    const preview = await app.followUp.preview(app.interaction(), request())
    if ('reason' in preview) throw new Error(preview.reason)
    await app.tool({
      tool: 'update_interaction',
      input: { requestKey: 'u1', interactionId: 'i1', baseVersion: 1, content: second }
    })
    const done = await app.followUp.confirm(app.interaction(), { ...request(), fileVersion: preview.fileVersion })
    expect(done).toEqual({ reason: 'conflict', path: '/version' })
    expect(app.writes).toEqual([])
    expect(app.tickets()).toEqual([])
  })

  it('weist einen unbekannten Befund und einen doppelten ab, ohne zu lesen oder zu schreiben', async () => {
    const app = await started()
    const unknown = await app.followUp.preview(app.interaction(), { ...request(), picks: [{ id: 'nope' }] })
    expect(unknown).toEqual({ reason: 'invalid_input', path: '/picks/0/id', rule: 'known_option' })
    const twice = await app.followUp.preview(app.interaction(), {
      ...request(),
      picks: [{ id: 'live' }, { id: 'live' }]
    })
    expect(twice).toEqual({ reason: 'invalid_input', path: '/picks/1/id', rule: 'unique_ids' })
    expect(app.writes).toEqual([])
  })

  it('ein Feature ist kein Ziel; ohne Ticket im Inhalt und ohne verknüpftes ist es unsupported', async () => {
    const app = await started()
    const feature = await app.followUp.preview(app.interaction(), {
      ...request(),
      target: { kind: 'feature', feature: 'mcp' } as never
    })
    expect(feature).toMatchObject({ reason: 'unsupported' })
    const { ticket: _ticket, ...without } = first
    await app.tool({
      tool: 'update_interaction',
      input: { requestKey: 'u2', interactionId: 'i1', baseVersion: 1, content: without }
    })
    expect(await app.followUp.preview(app.interaction(), request(2))).toEqual({
      reason: 'unsupported',
      path: '/document/path'
    })
  })

  it('schreibt in ein verknüpftes Ticket statt in das des Inhalts und hält dessen Pfad fest', async () => {
    const app = await started()
    const linked = { kind: 'ticket' as const, path: '.scratch/mcp/issues/07-server.md' as EntryPath }
    const preview = await app.followUp.preview(app.interaction(), { ...request(), target: linked })
    expect(preview).toMatchObject({ kind: 'ticket', path: linked.path })
  })
})
