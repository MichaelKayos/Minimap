import { describe, expect, it } from 'vitest'
import { entryPath, sessionIdFrom, type SessionId } from '@src/shared/brands'
import type { FilePreview } from '@src/shared/explorer'
import { parseCanvas } from '@src/shared/canvas/parse'
import { sourceRefOf } from '@src/shared/canvas/source-ref'
import type { Session } from '@src/shared/session'
import type { Ticket, WorkflowSnapshot } from '@src/shared/workflow/model'
import {
  fileState,
  sessionState,
  sourceStateWord,
  ticketState,
  type SessionAvailability
} from '@src/renderer/src/canvas/source-state'

// Über Vite eingelesen; die Oberfläche kennt keine Node-Module.
const example = Object.values(
  import.meta.glob<string>('../../../../../fixtures/whiteboards/quellen.canvas', {
    query: '?raw',
    import: 'default',
    eager: true
  })
)[0]

/** Die Zieldateien, die dem Beispiel beiliegen, je Pfad im Knoten; Markdown als Text, das Bild als Adresse. */
const targets: Record<string, string> = Object.fromEntries(
  Object.entries({
    ...import.meta.glob<string>(
      [
        '../../../../../fixtures/whiteboards/docs/*.md',
        '../../../../../fixtures/whiteboards/.scratch/demo/issues/04-quellen.md'
      ],
      { query: '?raw', import: 'default', eager: true }
    ),
    ...import.meta.glob<string>('../../../../../fixtures/whiteboards/bilder/*', {
      query: '?url',
      import: 'default',
      eager: true
    })
  }).map(([path, content]) => [path.replace('../../../../../fixtures/whiteboards/', ''), content])
)

const ticket = (path: string, extra: Partial<Ticket> = {}): Ticket =>
  ({
    path: entryPath(path),
    feature: 'demo',
    number: '04',
    title: 'Quellen',
    status: 'ready-for-agent',
    ...extra
  }) as Ticket
const backlog = (tickets: Ticket[], rest: Partial<WorkflowSnapshot> = {}) => ({ tickets, unreadable: [], ...rest })
const session = (id: string, extra: Partial<Session> = {}): Session => ({
  id: sessionIdFrom(id) as SessionId,
  cwd: '/p',
  lastActivity: 0,
  archived: false,
  ...extra
})
const gone: FilePreview = { kind: 'unavailable', reason: 'missing' }
const outside: FilePreview = { kind: 'unavailable', reason: 'outside' }
const unreadable: FilePreview = { kind: 'unavailable', reason: 'unreadable' }
const always = (value: SessionAvailability) => () => value

/** Was die App zu einer Datei des Beispiels meldet; ohne beiliegende Datei fehlt sie. */
function previewOf(file: string): FilePreview {
  const content = targets[file]
  if (content === undefined) return gone
  if (file.endsWith('.png')) return { kind: 'image', url: content } as unknown as FilePreview
  return { kind: 'text', text: content, truncated: false, hash: 'h' }
}

describe('ticketState', () => {
  const path = '.scratch/demo/issues/04-quellen.md'
  it('wartet auf den Backlog und findet das Ticket am Pfad', () => {
    expect(ticketState(path, undefined, undefined).kind).toBe('loading')
    expect(ticketState(path, backlog([ticket(path)]), undefined)).toMatchObject({ kind: 'found', value: { path } })
  })

  it('erkennt ein umbenanntes oder in ein anderes Feature verschobenes Ticket nur eindeutig', () => {
    const renamed = ticket('.scratch/demo/issues/04-quellen-und-vorschau.md')
    expect(ticketState(path, backlog([renamed]), gone)).toEqual({ kind: 'moved', value: renamed })
    const elsewhere = ticket('.scratch/anderes/issues/04-quellen.md', { feature: 'anderes' })
    expect(ticketState(path, backlog([elsewhere]), gone)).toEqual({ kind: 'moved', value: elsewhere })
    const twin = ticket('.scratch/drittes/issues/04-quellen.md', { feature: 'drittes' })
    expect(ticketState(path, backlog([elsewhere, twin]), gone).kind).toBe('missing')
    // Nur der gleiche Name in einem anderen Feature ist ein anderes Ticket.
    const namesake = ticket('.scratch/anderes/issues/12-quellen.md', { feature: 'anderes', number: '12' })
    expect(ticketState(path, backlog([namesake]), gone).kind).toBe('missing')
  })

  it('wartet, bis das Ziel des Knotens gemeldet ist', () => {
    expect(ticketState(undefined, backlog([ticket(path)]), undefined).kind).toBe('loading')
  })

  it('kein Zugriff bei unlesbarer Datei, Datei außerhalb oder unlesbarem Backlog', () => {
    expect(ticketState(path, backlog([], { unreadable: [path] }), undefined).kind).toBe('denied')
    expect(ticketState(path, backlog([]), outside).kind).toBe('denied')
    expect(ticketState(path, backlog([], { problem: 'unreadable' }), undefined).kind).toBe('denied')
    expect(ticketState(path, backlog([], { problem: 'missing' }), undefined).kind).toBe('missing')
  })
})

describe('fileState', () => {
  const path = 'docs/notiz.md'
  const files = (...paths: string[]) => paths

  it('wartet auf die Vorschau und nennt eine lesbare Datei bei ihrem Pfad', () => {
    expect(fileState(path, undefined, undefined).kind).toBe('loading')
    expect(fileState(path, previewOf(path), undefined)).toEqual({ kind: 'found', value: path })
  })

  it('erkennt eine Markdown- oder Bilddatei als verschoben, wenn genau eine so heißt', () => {
    expect(fileState(path, gone, files('README.md', 'archiv/notiz.md'))).toEqual({
      kind: 'moved',
      value: 'archiv/notiz.md'
    })
    expect(fileState('bilder/skizze.PNG', gone, files('neu/skizze.PNG'))).toEqual({
      kind: 'moved',
      value: 'neu/skizze.PNG'
    })
  })

  it('bei mehreren gleichen Namen, ohne Liste oder nur mit ähnlichem Namen fehlt sie', () => {
    expect(fileState(path, gone, files('a/notiz.md', 'b/notiz.md')).kind).toBe('missing')
    expect(fileState(path, gone, undefined).kind).toBe('missing')
    expect(fileState(path, gone, files('a/meine-notiz.md', 'a/notiz.markdown')).kind).toBe('missing')
    // Ein Pfad aus dem Projekt hinaus fehlt hier nur, umgezogen ist nichts.
    expect(fileState('../anderswo/notiz.md', gone, files('a/notiz.md')).kind).toBe('missing')
    // Der alte Pfad aus einer Liste von vorhin ist kein neuer Ort.
    expect(fileState(path, gone, files(path)).kind).toBe('missing')
  })

  it('andere Dateiarten werden nicht gesucht, und ohne Zugriff ist nichts verschoben', () => {
    expect(fileState('src/index.ts', gone, files('neu/index.ts')).kind).toBe('missing')
    for (const preview of [outside, unreadable])
      expect(fileState(path, preview, files('archiv/notiz.md')).kind).toBe('denied')
  })
})

describe('sessionState', () => {
  it('findet die Session, auch unter ihrer früheren ID', () => {
    const now = session('neu', { replaces: [sessionIdFrom('alt') as SessionId] })
    expect(sessionState('neu', [now], always('available'))).toEqual({ kind: 'found', value: now })
    expect(sessionState('alt', [now], always('available'))).toEqual({ kind: 'found', value: now })
  })

  it('wartet, solange die Liste geprüft wird, und trennt fehlend von unzugänglich', () => {
    expect(sessionState('x', undefined, always('checking')).kind).toBe('loading')
    expect(sessionState('x', [], always('missing')).kind).toBe('missing')
    expect(sessionState('x', [], always('deleted')).kind).toBe('missing')
    expect(sessionState('x', undefined, always('unavailable')).kind).toBe('denied')
  })
})

describe('lokales Beispiel: Ticket, Session, Markdown und Bild (whiteboard-canvas/04)', () => {
  const read = parseCanvas(example ?? '')
  if (!read.ok) throw new Error('Beispiel nicht lesbar')
  const nodes = Object.fromEntries(read.file.doc.nodes.map((one) => [one.id, one]))
  const ticketPath = nodes['ticket']?.file ?? ''
  const id = (() => {
    const ref = nodes['session'] && sourceRefOf(nodes['session'])
    return ref?.kind === 'session' ? ref.id : ''
  })()

  const markdownPath = nodes['markdown']?.file ?? ''
  const imagePath = nodes['bild']?.file ?? ''

  /** Je Quelle der Zustand bei fehlender Quelle, erlaubtem und verweigertem Zugriff. */
  const cases = {
    missing: {
      ticket: ticketState(ticketPath, backlog([]), gone),
      session: sessionState(id, [], always('missing')),
      markdown: fileState(markdownPath, gone, []),
      bild: fileState(imagePath, gone, [])
    },
    allowed: {
      ticket: ticketState(ticketPath, backlog([ticket(ticketPath)]), previewOf(ticketPath)),
      session: sessionState(id, [session(id, { status: 'running' })], always('available')),
      markdown: fileState(markdownPath, previewOf(markdownPath), undefined),
      bild: fileState(imagePath, previewOf(imagePath), undefined)
    },
    denied: {
      ticket: ticketState(ticketPath, backlog([], { unreadable: [ticketPath] }), unreadable),
      session: sessionState(id, undefined, always('unavailable')),
      markdown: fileState(markdownPath, outside, undefined),
      bild: fileState(imagePath, unreadable, undefined)
    }
  }

  it('jede Datei des Beispiels liegt bei', () => {
    expect(Object.keys(targets).sort()).toEqual([ticketPath, imagePath, markdownPath].sort())
  })

  it.each(Object.entries(cases))('%s', (name, states) => {
    const expected = { missing: 'missing', allowed: 'found', denied: 'denied' }[name]
    for (const state of Object.values(states)) expect(state.kind).toBe(expected)
  })

  it('nennt jeden Zustand ohne Quelle als Wort', () => {
    const words = { loading: 'lädt', moved: 'verschoben', missing: 'fehlt', denied: 'kein Zugriff' }
    expect(sourceStateWord(cases.missing.ticket, words)).toBe('fehlt')
    expect(sourceStateWord(cases.denied.session, words)).toBe('kein Zugriff')
    expect(sourceStateWord(cases.allowed.session, words)).toBeUndefined()
    expect(sourceStateWord({ kind: 'moved', value: 1 }, words)).toBe('verschoben')
  })
})
