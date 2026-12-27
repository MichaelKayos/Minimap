// Ticket 30: Was die Ansicht eines Berichts ableitet. Der Zustand jedes Belegs folgt aus den Angaben des Berichts und
// der Antwort des Hauptprozesses, ob die Datei in der Umgebung liegt: belegt, veraltet, fehlend, nicht prüfbar oder
// ungeprüft; Filter, Zählung und Diagramm lesen dieselben Zeilen mit denselben IDs und derselben Revision. Ein
// fehlender Test erscheint nie als bestanden; eine Anforderung ist nur mit bestandenem Test geprüft.
import report from '@fixtures/agent-driven-interactions/quick/report.json'
import { describe, expect, it } from 'vitest'
import {
  askedPaths,
  checkState,
  findingRows,
  matchesFilter,
  neighbour,
  openable,
  sourceSpot,
  stateCounts,
  type FoundFiles
} from '@src/renderer/src/interactions/report-view'
import { openDecisions, sectionOf } from '@src/renderer/src/interactions/decision-list'
import { entryPath, type EntryPath } from '@src/shared/brands'
import { frameItemOf } from '@src/shared/interactions/frame'
import { openInteraction, readCreateRequest } from '@src/shared/interactions/interaction'
import { quickFrameOf } from '@src/shared/interactions/quick/read'
import { iid, ok, owner } from '@tests/unit/shared/interactions/interactions.testutil'

const frame = quickFrameOf(report.example.content)!.report!
const SERVER = 'src/main/adapters/claude-native/request.ts'
const INIT = 'src/main/adapters/claude-native/activities.ts'
const GONE = 'src/main/adapters/claude-native/old-start.ts'
const present = (path: string): EntryPath => entryPath(path)
/** Die Antwort des Hauptprozesses: request.ts und activities.ts liegen in der Umgebung, old-start.ts nicht. */
const found: FoundFiles = new Map<string, EntryPath | null>([
  [SERVER, present(SERVER)],
  [INIT, present(INIT)],
  [GONE, null]
])
const states = (rows = findingRows(frame, found)) => Object.fromEntries(rows.map((row) => [row.finding.id, row.state]))

describe('Belege eines Berichts', () => {
  it('unterscheidet belegt, veraltet, fehlend, nicht prüfbar und ungeprüft', () => {
    expect(states()).toEqual({
      server: 'evidenced',
      init: 'stale',
      gone: 'missing',
      web: 'unverifiable',
      return: 'unchecked'
    })
  })

  it('zeigt eine Quelle erst als belegt, wenn der Hauptprozess die Datei bestätigt hat', () => {
    expect(states(findingRows(frame, new Map()))).toMatchObject({ server: 'checking', gone: 'checking' })
  })

  it('fragt nur nach Pfaden im Projekt, jeden einmal, und nie nach einer Adresse', () => {
    expect(askedPaths(frame)).toEqual([SERVER, INIT, GONE])
  })

  // Review B19: „Veraltet“ verdeckt nicht, dass die Quelle heute fehlt.
  it('ein veralteter Beleg, dessen Datei fehlt, heißt „Quelle fehlt“', () => {
    const gone: FoundFiles = new Map([...found, [INIT, null]])
    expect(states(findingRows(frame, gone))).toMatchObject({ init: 'missing' })
  })

  it('trägt je Zeile die Revision des Belegs: die eigene oder die des Berichts', () => {
    const rows = findingRows(frame, found)
    expect(rows.map((row) => row.revision)).toEqual(['97a83bd4b', '5f231bc4e', '97a83bd4b', '97a83bd4b', '97a83bd4b'])
  })

  it.each([
    ['src/a.ts:54', { path: 'src/a.ts', target: { line: 54 } }],
    ['src/a.ts:54:7', { path: 'src/a.ts', target: { line: 54 } }],
    ['docs/README.md', { path: 'docs/README.md' }],
    ['src/a.ts:0', { path: 'src/a.ts' }],
    ['https://example.invalid/a.ts:3', undefined],
    ['C:/Users/a.ts', undefined],
    ['/etc/passwd', undefined],
    ['../secret.ts:1', undefined],
    ['src\\a.ts', undefined]
  ])('liest die Stelle aus %s', (source, spot) => {
    expect(sourceSpot(source)).toEqual(spot)
  })

  it('öffnet nur eine bestätigte Datei, auch eine veraltete, nie eine fehlende oder unbelegte', () => {
    const rows = findingRows(frame, found)
    expect(rows.filter(openable).map((row) => row.finding.id)).toEqual(['server', 'init'])
  })
})

describe('Filter und Diagramm', () => {
  it('filtert nach belegt und offen; alles, was nicht belegt ist, ist offen', () => {
    const rows = findingRows(frame, found)
    expect(rows.filter((row) => matchesFilter(row, 'evidenced')).map((row) => row.finding.id)).toEqual(['server'])
    expect(rows.filter((row) => matchesFilter(row, 'open')).map((row) => row.finding.id)).toEqual([
      'init',
      'gone',
      'web',
      'return'
    ])
    expect(rows.filter((row) => matchesFilter(row, 'all'))).toHaveLength(5)
  })

  it('zählt je Zustand mit denselben IDs wie die Tabelle', () => {
    expect(stateCounts(findingRows(frame, found))).toEqual([
      { state: 'evidenced', ids: ['server'] },
      { state: 'stale', ids: ['init'] },
      { state: 'missing', ids: ['gone'] },
      { state: 'unverifiable', ids: ['web'] },
      { state: 'unchecked', ids: ['return'] }
    ])
  })

  it('geht mit den Pfeiltasten zur Nachbarzeile und bleibt am Rand stehen', () => {
    const ids = ['a', 'b', 'c']
    expect(neighbour(ids, 'b', 1)).toBe('c')
    expect(neighbour(ids, 'c', 1)).toBe('c')
    expect(neighbour(ids, 'a', -1)).toBe('a')
    expect(neighbour(ids, undefined, 1)).toBe('a')
    expect(neighbour(ids, 'x', -1)).toBe('a')
  })
})

describe('Prüfungen', () => {
  it('weist Test und Anforderung getrennt aus; ohne Test oder Ergebnis ist nichts bestanden', () => {
    expect(frame.checks?.map((check) => [check.id, checkState(check)])).toEqual([
      ['schema', { state: 'passed', checked: true }],
      ['start', { state: 'failed', checked: false }],
      ['run', { state: 'not_run', checked: false }],
      ['delivery', { state: 'untested', checked: false }]
    ])
  })
})

describe('Zähler', () => {
  const opened = (id: string, args: unknown) =>
    frameItemOf(openInteraction(iid(id), owner, ok(readCreateRequest(args))))!
  const reportItem = opened('r30', report.example)
  /** Die Rückfrage des Agenten zum Befund „return“: eine eigene Entscheidung (vertrag.md, Erweiterung). */
  const followUp = opened('d30', {
    requestKey: 'report-30-return',
    content: {
      type: 'choice',
      question: 'Rückweg zum Agenten jetzt mit zwei Test-Sessions prüfen?',
      options: [
        { id: 'now', label: 'Jetzt' },
        { id: 'later', label: 'Später' }
      ]
    }
  })

  it('eine Informationsseite erhöht keinen Zähler und steht unter „Lernen und prüfen“', () => {
    expect(reportItem).toMatchObject({ state: 'published', purpose: 'report' })
    expect(openDecisions([reportItem])).toBe(0)
    expect(sectionOf(reportItem)).toBe('learn')
  })

  it('eine Auswahlfrage als Informationsseite zählt nicht', () => {
    const info = opened('n30', {
      requestKey: 'info-1',
      mode: 'informational',
      content: {
        type: 'choice',
        question: 'Zur Kenntnis',
        options: [
          { id: 'a', label: 'A' },
          { id: 'b', label: 'B' }
        ]
      }
    })
    expect(info.state).toBe('published')
    expect(openDecisions([info, reportItem])).toBe(0)
  })

  it('eine daraus erzeugte Entscheidung zählt genau einmal, auch in zwei Ansichten', () => {
    expect(openDecisions([reportItem, followUp, { ...followUp, shownHere: false }])).toBe(1)
  })
})
