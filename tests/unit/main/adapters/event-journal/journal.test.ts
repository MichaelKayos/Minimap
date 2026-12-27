/**
 * Das Journal der Ereignisse auf der Platte (erweiterungen/15): die Suite des
 * Ports in einem temporären Ordner, dazu, was nur Dateien betrifft: eine Datei
 * mit JSON-Zeilen je Tag, haltbares Anhängen nach einem Absturz, die Grenze von
 * 50 MB (hier verkleinert) und das Lesen ohne App, wie die CLI es tut.
 */
import {
  appendFileSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fileEventJournal, readJournal } from '@src/main/adapters/event-journal'
import { eventIdOf } from '@src/shared/brands'
import { eventJournalConformance, journalEvent, ownJournalEvent } from '@tests/event-journal/conformance'

const folders: string[] = []
afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true })
})

/** Ein neuer Ordner `events` in einem temporären Ordner; das Journal legt ihn selbst an. */
function eventsFolder(): string {
  const parent = mkdtempSync(join(tmpdir(), 'minimap-event-journal-'))
  folders.push(parent)
  return join(parent, 'events')
}

const DAY = 24 * 60 * 60 * 1000
const START = Date.UTC(2026, 11, 17, 10)

eventJournalConformance('fileEventJournal', () => fileEventJournal({ folder: eventsFolder() }))

describe('fileEventJournal auf der Platte', () => {
  it('schreibt je Tag (UTC) eine Datei <tag>.jsonl, eine Hülle je Zeile', () => {
    const folder = eventsFolder()
    const journal = fileEventJournal({ folder })
    const first = journalEvent('a1', 1, START)
    const second = journalEvent('a1', 2, START + DAY)

    journal.deliver(first)
    journal.deliver(second)
    journal.dispose()

    expect(readdirSync(folder).sort()).toEqual(['2026-12-17.jsonl', '2026-12-18.jsonl'])
    expect(readFileSync(join(folder, '2026-12-17.jsonl'), 'utf8')).toBe(JSON.stringify(first) + '\n')
    expect(readFileSync(join(folder, '2026-12-18.jsonl'), 'utf8')).toBe(JSON.stringify(second) + '\n')
  })

  it('eine halb geschriebene Zeile nach einem Absturz verdirbt das Journal nicht', async () => {
    const folder = eventsFolder()
    mkdirSync(folder, { recursive: true })
    const before = journalEvent('a1', 1, START)
    const file = join(folder, '2026-12-17.jsonl')
    writeFileSync(file, JSON.stringify(before) + '\n' + JSON.stringify(journalEvent('a1', 2, START)).slice(0, 30))

    const journal = fileEventJournal({ folder })
    const after = journalEvent('b2', 1, START + 1)
    journal.deliver(after)

    expect(await journal.since(before.id)).toEqual({ events: [after], more: false })
    expect(readFileSync(file, 'utf8')).toBe(JSON.stringify(before) + '\n' + JSON.stringify(after) + '\n')
    journal.dispose()
  })

  it('überspringt kaputte und fremde Zeilen beim Lesen', async () => {
    const folder = eventsFolder()
    const journal = fileEventJournal({ folder })
    const first = journalEvent('a1', 1, START)
    const last = journalEvent('a1', 3, START)
    journal.deliver(first)
    appendFileSync(join(folder, '2026-12-17.jsonl'), 'kein json\n{"name":"session.ended","id":"a1:2"}\n')
    journal.deliver(last)

    expect(await journal.since(first.id)).toEqual({ events: [last], more: false })
    journal.dispose()
  })

  it('hält höchstens die Grenze in Bytes: Älteste Teile fallen zuerst weg, ihr Cursor liefert expired', async () => {
    const folder = eventsFolder()
    const line = Buffer.byteLength(JSON.stringify(journalEvent('a1', 100, START)) + '\n')
    const journal = fileEventJournal({ folder, limits: { bytes: 10 * line, partBytes: 3 * line } })
    const events = Array.from({ length: 30 }, (_, index) => journalEvent('a1', 100 + index, START))
    for (const event of events) journal.deliver(event)

    const total = readdirSync(folder).reduce((sum, name) => sum + statSync(join(folder, name)).size, 0)
    expect(total).toBeLessThanOrEqual(10 * line)
    expect(readdirSync(folder).sort()).toEqual(['2026-12-17.10.jsonl', '2026-12-17.8.jsonl', '2026-12-17.9.jsonl'])
    expect(await journal.since(events[0]!.id)).toEqual({ reason: 'expired' })
    expect(await journal.since(events[27]!.id)).toEqual({ events: events.slice(28), more: false })
    journal.dispose()
  })

  it('räumt beim Öffnen Tage weg, die älter als 7 Tage sind, und lässt fremde Dateien liegen', () => {
    const folder = eventsFolder()
    mkdirSync(folder, { recursive: true })
    writeFileSync(join(folder, '2026-12-01.jsonl'), JSON.stringify(journalEvent('a1', 1, Date.UTC(2026, 11, 1))) + '\n')
    writeFileSync(join(folder, 'notizen.txt'), 'bleibt')

    const journal = fileEventJournal({ folder })
    journal.deliver(journalEvent('b2', 1, START))
    journal.dispose()

    expect(readdirSync(folder).sort()).toEqual(['2026-12-17.jsonl', 'notizen.txt'])
  })

  it('läuft die Uhr zurück, schreibt es weiter in die neueste Datei, damit die Reihenfolge hält', async () => {
    const folder = eventsFolder()
    const journal = fileEventJournal({ folder })
    const later = journalEvent('a1', 1, START + DAY)
    const earlier = journalEvent('a1', 2, START)
    journal.deliver(later)
    journal.deliver(earlier)

    expect(readdirSync(folder)).toEqual(['2026-12-18.jsonl'])
    expect(await journal.since(later.id)).toEqual({ events: [earlier], more: false })
    journal.dispose()
  })

  it('kann der Ordner nicht angelegt werden, meldet es das einmal und wirft nicht', async () => {
    const parent = mkdtempSync(join(tmpdir(), 'minimap-event-journal-'))
    folders.push(parent)
    const blocked = join(parent, 'events')
    writeFileSync(blocked, 'eine Datei, kein Ordner')
    const log = vi.fn()
    const journal = fileEventJournal({ folder: blocked, log })

    expect(() => journal.deliver(journalEvent('a1', 1))).not.toThrow()
    expect(() => journal.deliver(journalEvent('a1', 2))).not.toThrow()

    expect(log).toHaveBeenCalledTimes(1)
    expect(await journal.since(eventIdOf('a1', 1))).toEqual({ reason: 'expired' })
    journal.dispose()
  })
})

describe('readJournal: Lesen ohne App (wie the-minimap-cli)', () => {
  it('liest die Fixture-Dateien nach Tag und Teil, überspringt kaputte Zeilen und fremde Dateien', async () => {
    const events = await readJournal(join('fixtures', 'erweiterungen', 'event-journal'))

    expect(events.map((event) => event.id)).toEqual(['l5f0a1:1', 'l5f0a1:2', 'l5f0a1:3', 'l5g2b7:1', 'l5g2b7:2'])
    expect(events[3]).toEqual({
      name: 'ticket.moved',
      id: 'l5g2b7:1',
      at: Date.UTC(2026, 11, 16, 9, 30),
      payload: {
        environment: '/home/nutzer/projekt',
        ticket: '.scratch/board/issues/03-start.md',
        from: 'todo',
        to: 'review'
      }
    })
  })

  it('ein fehlender Ordner ist ein leeres Journal', async () => {
    expect(await readJournal(join(eventsFolder(), 'fehlt'))).toEqual([])
  })
})

describe('readJournal: eigene Ereignisse der Erweiterungen (erweiterungen/16)', () => {
  it('liest Zeilen ext.<id>.* mit ihrer Nutzlast aus Wörtern roh mit; andere Formen überspringt es', async () => {
    const folder = eventsFolder()
    const journal = fileEventJournal({ folder })
    journal.deliver(journalEvent('a1', 1, START))
    journal.deliver(ownJournalEvent('a1', 2))
    journal.dispose()
    const day = readdirSync(folder)[0]!
    const foreign = [
      { name: 'ext.Gross.x', id: 'a1:3', at: START, payload: {} },
      { name: 'ext.zaehler.gezaehlt', id: 'a1:4', at: START, payload: { anzahl: 3 } },
      { name: 'ext.zaehler', id: 'a1:5', at: START, payload: {} }
    ]
    appendFileSync(join(folder, day), foreign.map((line) => JSON.stringify(line) + '\n').join(''))

    const events = await readJournal(folder)

    expect(events.map((event) => [event.name, event.id])).toEqual([
      ['session.ended', 'a1:1'],
      ['ext.zaehler.gezaehlt', 'a1:2']
    ])
    expect(events[1]?.payload).toEqual({ art: 'offen' })
  })
})

describe('Zeilen von session.* vor session-ereignisse/01', () => {
  it('liest Zeilen vom 17. Dezember 2026 ohne kind als kind cli, über events.since', async () => {
    const folder = eventsFolder()
    cpSync(join('fixtures', 'session-ereignisse', 'journal-ohne-kind'), folder, { recursive: true })
    const journal = fileEventJournal({ folder })

    const read = await journal.since(eventIdOf('l5h1c2', 1))
    journal.dispose()

    expect(read).toEqual({
      events: [
        {
          name: 'session.status-changed',
          id: 'l5h1c2:2',
          at: Date.UTC(2026, 11, 17, 8, 1),
          payload: { sessionId: '7c1d2e3f', status: 'running', kind: 'cli' }
        },
        {
          name: 'session.ended',
          id: 'l5h1c2:3',
          at: Date.UTC(2026, 11, 17, 8, 2),
          payload: { sessionId: '7c1d2e3f', kind: 'cli' }
        }
      ],
      more: false
    })
  })

  it('ein kind außerhalb der Liste ergänzt es nicht: Die Zeile fällt weg wie jede fremde', async () => {
    const events = await readJournal(join('fixtures', 'session-ereignisse', 'journal-ohne-kind'))
    expect(events.map((event) => event.id)).toEqual(['l5h1c2:1', 'l5h1c2:2', 'l5h1c2:3'])
  })
})
