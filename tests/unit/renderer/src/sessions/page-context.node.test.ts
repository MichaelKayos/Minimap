import { describe, expect, it } from 'vitest'
import { de } from '@src/shared/i18n/de'
import * as v from 'valibot'
import { sessionIdSchema } from '@src/shared/brands'
import { entryOf, pageContext, pageLabel, pageQuote, quickActions } from '@src/renderer/src/sessions/page-context'

const words = de.sidebar.pageContext
const viewWords = { page: words, status: de.status }

describe('pageContext', () => {
  it('nennt Datei und Pfad und bietet Erklären und Prüfen an', () => {
    const context = pageContext({ kind: 'file', entry: 'src/app.ts' }, { file: 'src/app.ts' })
    expect(pageLabel(context, words)).toBe('Datei · src/app.ts')
    expect(quickActions(context)).toEqual(['explainFile', 'reviewFile'])
    expect(context.file).toBe('src/app.ts')
  })

  it('bietet auf dem Board das nächste Ticket und den Stand des Features an', () => {
    const context = pageContext({ kind: 'board', feature: 'suche' })
    expect(quickActions(context)).toEqual(['nextTicket', 'featureStatus'])
  })

  it('nennt im Zitat Datei mit Zeile und Auswahl', () => {
    const context = pageContext({
      kind: 'file',
      entry: 'src/main/app/compose.ts',
      line: 118,
      selection: { from: 118, to: 120 }
    })
    expect(pageQuote(context, viewWords)).toBe(
      'Was ich gerade sehe:\nDatei · src/main/app/compose.ts\nZeile 118\nAuswahl Zeile 118–120'
    )
  })

  it('nennt im Zitat die Session mit ihrem Status als Wort', () => {
    const sessionId = v.parse(sessionIdSchema, 's-1')
    const context = pageContext({ kind: 'session', sessionId, title: 'Suche bauen', status: 'needs-you' })
    expect(pageQuote(context, viewWords)).toBe('Was ich gerade sehe:\nSession · Suche bauen\nStatus: braucht dich')
  })

  it('nennt im Zitat Board mit Feature, Ticket und Filter', () => {
    const context = pageContext({
      kind: 'board',
      feature: 'suche',
      ticket: '.scratch/suche/issues/01.md',
      filter: 'offen'
    })
    expect(pageQuote(context, viewWords)).toBe(
      'Was ich gerade sehe:\nBoard · suche\nTicket: .scratch/suche/issues/01.md\nFilter: offen'
    )
  })

  it('nennt im Zitat das Raster mit der Zahl je Status und weitere Felder', () => {
    const context = pageContext(
      { kind: 'grid', counts: { 'needs-you': 2, running: 1 } },
      { panes: [{ kind: 'shell', terminalId: 't-1', title: 'Shell 1' }] }
    )
    expect(pageQuote(context, viewWords)).toBe(
      'Was ich gerade sehe:\nAlle Sessions\n2 brauchen dich · 1 läuft\nDaneben: Terminal · Shell 1'
    )
    expect(quickActions(context)).toEqual(['sessionsStatus'])
  })

  it('gibt Workflows ihr eigenes Wort und ihre Schnellaktion', () => {
    const context = pageContext({ kind: 'page', page: 'workflows' })
    expect(pageLabel(context, words)).toBe('Workflows')
    expect(quickActions(context)).toEqual(['explainPage'])
  })

  it('kürzt den Kontext auf die Länge eines Zitats', () => {
    const pane = { kind: 'file' as const, entry: 'x'.repeat(1000) }
    const context = pageContext({ kind: 'page', page: 'archive' }, { panes: Array.from({ length: 8 }, () => pane) })
    expect(pageQuote(context, viewWords)).toHaveLength(4096)
  })
})

describe('entryOf', () => {
  it('macht einen Pfad in der Umgebung relativ und lässt einen relativen stehen', () => {
    expect(entryOf('C:\\repo\\src\\a.ts', 'C:\\repo')).toBe('src/a.ts')
    expect(entryOf('/repo/src/a.ts', '/repo/')).toBe('src/a.ts')
    expect(entryOf('src/a.ts', '/repo')).toBe('src/a.ts')
  })

  it('gibt für eine Datei außerhalb der Umgebung keinen Verweis', () => {
    expect(entryOf('/other/a.ts', '/repo')).toBeUndefined()
    expect(entryOf('/repository/a.ts', '/repo')).toBeUndefined()
    expect(entryOf('/repo/a.ts', undefined)).toBeUndefined()
  })
})
