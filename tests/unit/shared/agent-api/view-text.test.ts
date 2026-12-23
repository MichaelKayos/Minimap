import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { sessionIdSchema } from '@src/shared/brands'
import { de } from '@src/shared/i18n/de'
import { en } from '@src/shared/i18n/en'
import type { ViewSubject } from '@src/shared/agent-api/view'
import { pageKindOf, subjectLabel, viewText } from '@src/shared/agent-api/view-text'

const words = { page: de.sidebar.pageContext, status: de.status }
const lines = (subject: ViewSubject, panes: ViewSubject[] = []): string[] =>
  viewText(subject, panes, words).split('\n').slice(1)

/** [Fall, Ansicht, Zeilen unter dem Kopf] */
const table: [string, ViewSubject, string[]][] = [
  ['Raster ohne Sessions', { kind: 'grid', counts: {} }, ['Alle Sessions']],
  [
    'Raster mit unbekanntem Status',
    { kind: 'grid', counts: { free: 1, unknown: 2 } },
    ['Alle Sessions', '1 frei · 2 unbekannt']
  ],
  [
    'Datei mit Auswahl in einer Zeile',
    { kind: 'file', entry: 'a.ts', selection: { from: 4, to: 4 } },
    ['Datei · a.ts', 'Auswahl in Zeile 4']
  ],
  ['Diff im Index', { kind: 'diff', entry: 'a.ts', base: 'index' }, ['Änderungen · a.ts', 'im Index']],
  ['Diff gegen den Branch', { kind: 'diff', entry: 'a.ts', base: 'branch' }, ['Änderungen · a.ts', 'gegen den Branch']],
  [
    'Session ohne bekannten Status',
    { kind: 'session', sessionId: v.parse(sessionIdSchema, 's'), title: 'Suche', status: 'unknown' },
    ['Session · Suche', 'Status: unbekannt']
  ],
  ['Terminal', { kind: 'shell', terminalId: 't', title: 'Shell 1' }, ['Terminal · Shell 1']],
  ['Workflow-Lauf', { kind: 'run', title: 'Review' }, ['Workflow-Lauf · Review']],
  ['Board ohne Ticket', { kind: 'board', feature: 'suche' }, ['Board · suche']],
  ['Feature Backlog mit Epic', { kind: 'features', epic: 'Epic A' }, ['Feature Backlog · Epic A']],
  ['Feature Backlog ohne Epic', { kind: 'features' }, ['Feature Backlog']],
  ['Prüfung', { kind: 'review', path: 'feature/x' }, ['Prüfung · feature/x']],
  ['Hauptordner als Worktree', { kind: 'worktree', path: null }, ['Worktree']],
  ['einfache Seite', { kind: 'page', page: 'archive' }, ['Seite · archive']],
  ['Workflows', { kind: 'page', page: 'workflows' }, ['Workflows']]
]

describe('viewText', () => {
  it.each(table)('%s', (_case, subject, expected) => {
    expect(lines(subject)).toEqual(expected)
  })

  it('beginnt mit dem Kopf und nennt weitere Felder', () => {
    expect(viewText({ kind: 'grid', counts: {} }, [{ kind: 'run', title: 'R' }], words)).toBe(
      'Was ich gerade sehe:\nAlle Sessions\nDaneben: Workflow-Lauf · R'
    )
  })

  it('spricht die Sprache der Wörter', () => {
    const english = { page: en.sidebar.pageContext, status: en.status }
    expect(viewText({ kind: 'file', entry: 'a.ts', line: 2 }, [], english)).toBe(
      'What I am looking at:\nFile · a.ts\nLine 2'
    )
  })
})

describe('pageKindOf und subjectLabel', () => {
  it('gibt Workflows ihr Wort und lässt einen leeren Namen weg', () => {
    expect(pageKindOf({ kind: 'page', page: 'workflows' })).toBe('workflows')
    expect(pageKindOf({ kind: 'page', page: 'costs' })).toBe('page')
    expect(subjectLabel({ kind: 'page', page: '' }, de.sidebar.pageContext)).toBe('Seite')
    expect(
      subjectLabel(
        { kind: 'session', sessionId: v.parse(sessionIdSchema, 's'), title: '', status: 'free' },
        de.sidebar.pageContext
      )
    ).toBe('Session')
  })
})
