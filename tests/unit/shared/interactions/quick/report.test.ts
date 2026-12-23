// Ticket 30: Bericht als Kurztyp report. Die Kurzform aus der Spezifikation (title, revision, findings mit source
// oder unverified) und die ausführliche Form mit Prüfungen laufen durch create_interaction; Zweck report und Modus
// informational sind die Vorgabe, eine Informationsseite ist veröffentlicht statt wartend und hat keine Antwort.
// Fachregeln mit Pfad und Regel: genau eins von Quelle und unverified, ein Ergebnis nur mit Test.
import report from '@fixtures/agent-driven-interactions/quick/report.json'
import { describe, expect, it } from 'vitest'
import { QUICK_ERRORS } from '@src/shared/interactions/docs/errors'
import { frameItemOf } from '@src/shared/interactions/frame'
import { openInteraction, readCreateRequest } from '@src/shared/interactions/interaction'
import { quickTypeOf } from '@src/shared/interactions/quick'
import { quickAnswerProblem, quickFrameOf } from '@src/shared/interactions/quick/read'
import { submitResponse } from '@src/shared/interactions/responses'
import { iid, ok, owner, T0 } from '../interactions.testutil'

const open = (args: unknown = report.example) => openInteraction(iid('i30'), owner, ok(readCreateRequest(args)))

describe('report: Form und Fachregeln', () => {
  it('liest die Kurzform der Spezifikation: Zweck report, informativ, veröffentlicht, Titel aus dem Inhalt', () => {
    expect(open(report.short)).toMatchObject({
      level: 'quick',
      purpose: 'report',
      mode: 'informational',
      state: 'published',
      title: 'MCP im Code prüfen'
    })
  })

  it('liest die ausführliche Form mit Prüfungen', () => {
    expect(open().content).toMatchObject({ type: 'report', summary: expect.any(String) })
    expect(open().content['checks']).toHaveLength(4)
  })

  // Ticket 31: erneut geprüfte Befunde eines früheren Stands und das Ticket des Folgeauftrags.
  it('liest erneut geprüfte Befunde und ein Ticket unter issues/ und zeigt beides im Rahmen', () => {
    const content = {
      ...report.short.content,
      checks: [{ id: 'start', requirement: 'Start', test: 'request.test.ts', result: 'passed' }],
      rechecked: [{ id: 'old', check: 'start' }, { id: 'gone' }],
      ticket: '.scratch/mcp/issues/62-folgeauftrag.md'
    }
    const frame = quickFrameOf(content)!
    expect(frame.report).toMatchObject({ rechecked: content.rechecked, ticket: content.ticket })
  })

  it.each(report.invalid.map((row) => [row.name, row] as const))('weist ab: %s', (_name, row) => {
    const refused = readCreateRequest({ requestKey: 'k1', content: row.content })
    expect(refused).toEqual({ reason: 'invalid_input', path: row.path, rule: row.rule })
  })

  it('hat keine Antwort: jede Nutzlast ist fremd, kein eigenes Nutzschema passt', () => {
    const content = report.example.content
    expect(quickAnswerProblem(content, { findingIds: ['server'] }, '/payload')).toEqual({
      reason: 'invalid_input',
      path: '/payload',
      rule: 'invalid_value'
    })
    expect(quickTypeOf('report')?.fitsSchema?.(content, { type: 'object' })).toBe(false)
    expect(quickTypeOf('report')?.answer(content, { values: {} })).toBeUndefined()
  })
})

describe('report: Fehlerfälle in get_docs', () => {
  // Die Doku sagt nichts anderes als die Prüfung: Jeder Fall zum Inhalt hat einen abgewiesenen Fall der Fixture.
  it('nennt je Fall zum Inhalt Pfad und Regel einer echten Abweisung', () => {
    const documented = QUICK_ERRORS.report ?? []
    const content = documented.filter((error) => error.path.startsWith('/content'))
    expect(content.length).toBeGreaterThan(0)
    for (const error of content) {
      const shape = new RegExp(`^${error.path.replaceAll('<i>', '\\d+')}$`)
      expect(report.invalid.some((row) => shape.test(row.path) && row.rule === error.rule)).toBe(true)
    }
  })

  // Ticket 46: Ein Bericht hat keine Antwort; der Host weist jede schon an der Ereignisart ab, nicht an der Nutzlast.
  it('nennt keine Fehlerfälle einer Antwort, denn der Host nimmt keine an', () => {
    expect(QUICK_ERRORS.report.filter((error) => error.path.startsWith('/payload'))).toEqual([])
    const sent = { eventId: 'e1', version: 1, kind: 'answer', payload: { findingIds: ['server'] } }
    expect(submitResponse(open(), sent, T0)).toEqual({ reason: 'unsupported', path: '/kind' })
  })
})

describe('report im Rahmen', () => {
  it('zeigt den Bericht ohne type, mit allen Befunden, Prüfungen und der Revision', () => {
    const frame = quickFrameOf(report.example.content)!
    expect(frame.question.options).toEqual([])
    expect(frame.report).toMatchObject({ title: report.example.content.title, revision: '97a83bd4b' })
    expect(frame.report).not.toHaveProperty('type')
    expect(frame.report?.findings.map((finding) => finding.id)).toEqual(['server', 'init', 'gone', 'web', 'return'])
  })

  it('ist im Rahmen ein Baustein report mit Zweck, veröffentlicht und ohne gesendete Antwort', () => {
    const item = frameItemOf(open())!
    expect(item).toMatchObject({ block: 'report', purpose: 'report', state: 'published' })
    expect(item.report?.checks).toHaveLength(4)
    expect(item).not.toHaveProperty('sent')
  })
})
